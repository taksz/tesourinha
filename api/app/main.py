"""
API da agenda da Tesourinha, uma barbearia fictícia.

Endpoints:
    GET  /api/agenda         horários ocupados dos próximos 6 dias de atendimento
    POST /api/reservas       marca um horário e devolve o código
    POST /api/cancelamentos  cancela pelo código, até 2 horas antes
    GET  /api/painel         faturamento, ocupação, faltas e rankings de 1, 4 ou 8 semanas
    GET  /api/painel/dia     atendimentos e bloqueios de um dia
    POST /api/bloqueios      tira um trecho da agenda; /api/bloqueios/{id}/liberar devolve
    GET  /healthz            verificação de saúde da hospedagem

O painel é aberto de propósito: é uma demonstração, com dados simulados e sem dado pessoal.

Variáveis de ambiente:
    TESOURINHA_DB       caminho do arquivo SQLite
    TESOURINHA_DEMO     com "1", preenche a agenda com atendimentos simulados
    TESOURINHA_ORIGENS  endereços do site que podem usar a API, separados por vírgula
    TESOURINHA_PROXIES  quantos proxies da hospedagem ficam na frente da API (padrão: 0)
    TESOURINHA_CABECALHO_IP  cabeçalho em que a hospedagem anota o IP do visitante e que ele
                        não consegue falsificar, como true-client-ip; tem prioridade sobre PROXIES

Rodar no computador, dentro da pasta api:
    uvicorn app.main:app --reload --port 8010
"""

from __future__ import annotations

import logging
import os
import sqlite3
from collections.abc import Callable, Iterator
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import Path
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, HTTPException, Path as PathParam, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BeforeValidator

from . import agenda, demo
from .calendario import agora_em_brasilia, dias_abertos, proximos_dias
from .formatos import (BloqueioDoDia, BloqueioFeito, Faixa, Painel, PedidoDeBloqueio, PedidoDeCancelamento,
                       PedidoDeReserva, ReservaDoDia, ReservaFeita)
from .painel import montar_painel
from .protecao import Limite, LimiteDeCorpo, grupo_do_ip, ip_do_visitante

registro = logging.getLogger("tesourinha")

ORIGENS = ("https://taksz.github.io", "http://localhost:5180", "http://localhost:4173")
MAIOR_CORPO = 2048  # bytes; um pedido de reserva tem uns 150

MINUTO, DIA = 60, 24 * 60 * 60
# Máximo de pedidos por visitante e a janela em segundos
LIMITES = {
    "consultar": ((120, MINUTO),),
    "reservar": ((10, 10 * MINUTO), (20, DIA)),
    "cancelar": ((10, 10 * MINUTO),),
    "bloquear": ((20, 10 * MINUTO), (60, DIA)),
}


@dataclass(frozen=True)
class Config:
    banco: Path = Path(__file__).resolve().parent.parent / "tesourinha.db"
    demo: bool = True
    origens: tuple[str, ...] = field(default=ORIGENS)
    proxies: int = 0
    cabecalho_ip: str = ""

    @classmethod
    def do_ambiente(cls) -> Config:
        origens = os.environ.get("TESOURINHA_ORIGENS", "")
        return cls(
            banco=Path(os.environ.get("TESOURINHA_DB") or cls.banco),
            demo=os.environ.get("TESOURINHA_DEMO", "1") == "1",
            origens=tuple(o.strip() for o in origens.split(",") if o.strip()) or ORIGENS,
            proxies=int(os.environ.get("TESOURINHA_PROXIES", "0")),
            cabecalho_ip=os.environ.get("TESOURINHA_CABECALHO_IP", "").strip().lower(),
        )


# --------------------------------------------------------------------------------------
# Dependências
# --------------------------------------------------------------------------------------
def abrir_banco(request: Request) -> Iterator[sqlite3.Connection]:
    conn = agenda.conectar(request.app.state.config.banco)
    try:
        yield conn
    finally:
        conn.close()


def por_em_dia(conn: sqlite3.Connection, config: Config, hora: datetime) -> None:
    """Cria o movimento simulado que faltar e fecha os atendimentos que já terminaram."""
    if config.demo:
        demo.simular(conn, hora)
    agenda.fechar_passados(conn, hora)


def ler_relogio(request: Request) -> datetime:
    return request.app.state.agora()


def limitar(acao: str) -> Callable[[Request], None]:
    def conferir(request: Request) -> None:
        config = request.app.state.config
        visitante = grupo_do_ip(ip_do_visitante(request, config.proxies, config.cabecalho_ip))
        for limite in request.app.state.limites[acao]:
            if not limite.permitir(visitante):
                raise HTTPException(429, {"erro": "muitos_pedidos", "mensagem": "Muitas tentativas. Tente de novo mais tarde."}, {"Retry-After": str(int(limite.janela))})
    return conferir


Banco = Annotated[sqlite3.Connection, Depends(abrir_banco)]
Agora = Annotated[datetime, Depends(ler_relogio)]
Semanas = Annotated[Literal[1, 4, 8], BeforeValidator(int), Query(description="Tamanho do período")]

STATUS_DO_ERRO: dict[type[agenda.ErroDaAgenda], int] = {
    agenda.HorarioOcupado: 409,
    agenda.ForaDoPrazo: 409,
    agenda.CodigoDesconhecido: 404,
    agenda.BloqueioDesconhecido: 404,
    agenda.DiaIndisponivel: 422,
    agenda.ForaDoExpediente: 422,
}


async def responder_recusa(_: Request, erro: Exception) -> JSONResponse:
    assert isinstance(erro, agenda.ErroDaAgenda)
    return JSONResponse({"detail": {"erro": erro.codigo, "mensagem": erro.mensagem}}, STATUS_DO_ERRO[type(erro)])


async def responder_banco_ocupado(_: Request, erro: Exception) -> JSONResponse:
    registro.error("Falha no banco: %s", erro)
    return JSONResponse({"detail": {"erro": "indisponivel", "mensagem": "A agenda está ocupada. Tente de novo."}}, 503)


# --------------------------------------------------------------------------------------
# Aplicação
# --------------------------------------------------------------------------------------
def criar_app(config: Config, agora: Callable[[], datetime] = agora_em_brasilia) -> FastAPI:
    @asynccontextmanager
    async def ciclo_de_vida(_: FastAPI):
        conn = agenda.conectar(config.banco)
        try:
            agenda.criar_tabelas(conn)
            por_em_dia(conn, config, agora())
        finally:
            conn.close()
        yield

    app = FastAPI(title="Agenda da Tesourinha", description="Barbearia fictícia, projeto de portfólio.", lifespan=ciclo_de_vida)
    app.state.config = config
    app.state.agora = agora
    app.state.limites = {acao: [Limite(maximo, janela) for maximo, janela in regras] for acao, regras in LIMITES.items()}
    # O último adicionado fica por fora: até a recusa por tamanho sai com os cabeçalhos de CORS
    app.add_middleware(LimiteDeCorpo, maximo=MAIOR_CORPO)
    app.add_middleware(CORSMiddleware, allow_origins=config.origens, allow_methods=["GET", "POST"], allow_headers=["Content-Type"])
    app.add_exception_handler(agenda.ErroDaAgenda, responder_recusa)
    app.add_exception_handler(sqlite3.OperationalError, responder_banco_ocupado)

    @app.get("/healthz", include_in_schema=False)
    def saude() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/api/agenda", dependencies=[Depends(limitar("consultar"))])
    def ver_agenda(conn: Banco, hora: Agora) -> dict[str, dict[str, list[Faixa]]]:
        por_em_dia(conn, config, hora)
        return agenda.ocupacao(conn, proximos_dias(hora.date()))

    @app.post("/api/reservas", status_code=201, response_model=ReservaFeita, dependencies=[Depends(limitar("reservar"))])
    def marcar(pedido: PedidoDeReserva, conn: Banco, hora: Agora):
        # O dia recém-aberto precisa existir na simulação antes de alguém ocupar um horário nele
        por_em_dia(conn, config, hora)
        reserva = agenda.reservar(conn, agenda.Pedido(pedido.servico, pedido.barbeiro, pedido.dia, pedido.inicio, str(pedido.chave)), hora)
        return dict(reserva)

    @app.post("/api/cancelamentos", status_code=204, dependencies=[Depends(limitar("cancelar"))])
    def cancelar(pedido: PedidoDeCancelamento, conn: Banco, hora: Agora) -> Response:
        agenda.cancelar(conn, pedido.codigo, hora)
        return Response(status_code=204)

    @app.get("/api/painel", response_model=Painel, dependencies=[Depends(limitar("consultar"))])
    def ver_painel(conn: Banco, hora: Agora, semanas: Semanas = 4):
        por_em_dia(conn, config, hora)
        return montar_painel(conn, hora.date(), semanas)

    @app.get("/api/painel/dia", response_model=dict[str, list[ReservaDoDia | BloqueioDoDia]], dependencies=[Depends(limitar("consultar"))])
    def ver_dia(dia: date, conn: Banco, hora: Agora):
        if dia not in [*dias_abertos(hora.date(), hora.date()), *proximos_dias(hora.date())]:
            raise agenda.DiaIndisponivel
        por_em_dia(conn, config, hora)
        return agenda.agenda_do_dia(conn, dia)

    @app.post("/api/bloqueios", status_code=201, response_model=BloqueioFeito, dependencies=[Depends(limitar("bloquear"))])
    def bloquear(pedido: PedidoDeBloqueio, conn: Banco, hora: Agora):
        por_em_dia(conn, config, hora)
        return {"id": agenda.bloquear(conn, pedido.barbeiro, pedido.dia, pedido.inicio, pedido.tamanho, hora)}

    @app.post("/api/bloqueios/{bloqueio_id}/liberar", status_code=204, dependencies=[Depends(limitar("bloquear"))])
    def liberar(bloqueio_id: Annotated[int, PathParam(ge=1, le=2**63 - 1)], conn: Banco) -> Response:
        agenda.liberar(conn, bloqueio_id)
        return Response(status_code=204)

    return app


app = criar_app(Config.do_ambiente())
