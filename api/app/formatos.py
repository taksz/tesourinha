"""O que entra e sai da API."""

from __future__ import annotations

from datetime import date
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from .calendario import BLOCOS_DO_DIA
from .catalogo import BARBEIROS, SERVICOS

IdBarbeiro = Literal[BARBEIROS]
IdServico = Literal[tuple(SERVICOS)]


class Entrada(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PedidoDeReserva(Entrada):
    servico: IdServico
    barbeiro: IdBarbeiro
    dia: date
    inicio: int = Field(ge=0, lt=BLOCOS_DO_DIA, strict=True, description="Bloco de 30 minutos, contado a partir das 9h")
    chave: UUID = Field(description="Gerada pelo site. Repetir o pedido com a mesma chave não cria outra reserva")


class PedidoDeCancelamento(Entrada):
    codigo: str = Field(pattern=r"^TES-[A-Z2-9]{6}$")


class PedidoDeBloqueio(Entrada):
    barbeiro: IdBarbeiro
    dia: date
    inicio: int = Field(ge=0, lt=BLOCOS_DO_DIA, strict=True)
    tamanho: int = Field(ge=1, le=BLOCOS_DO_DIA, strict=True)


class ReservaFeita(BaseModel):
    codigo: str
    servico: str
    barbeiro: str
    dia: date
    inicio: int
    tamanho: int


class BloqueioFeito(BaseModel):
    id: int


class Faixa(BaseModel):
    inicio: int
    tamanho: int


class ReservaDoDia(Faixa):
    tipo: Literal["reserva"]
    servico: str
    situacao: Literal["marcada", "atendida", "faltou"]


class BloqueioDoDia(Faixa):
    tipo: Literal["bloqueio"]
    id: int


class Periodo(BaseModel):
    de: date
    ate: date
    dias_abertos: int


class Comparado(BaseModel):
    valor: float
    antes: float = Field(description="O mesmo número no período anterior, de igual tamanho")


class Resumo(BaseModel):
    faturamento: Comparado
    atendimentos: Comparado
    ticket: Comparado
    ocupacao: Comparado
    faltas: Comparado
    perdido_com_faltas: float


class DiaDeMovimento(BaseModel):
    dia: date
    atendimentos: int
    faturamento: float
    media: float = Field(description="Média dos últimos 6 dias de atendimento")


class HoraDePico(BaseModel):
    dia_da_semana: int = Field(description="0 é segunda, 5 é sábado")
    hora: int
    ocupacao: float | None = Field(description="De 0 a 1. Nulo se esse dia da semana não abriu no período")


class TotalDoServico(BaseModel):
    servico: str
    atendimentos: int
    faturamento: float


class TotalDoBarbeiro(BaseModel):
    barbeiro: str
    atendimentos: int
    faturamento: float
    ocupacao: float
    faltas: float


class FaltasDaHora(BaseModel):
    hora: int
    marcados: int
    faltas: int


class Painel(BaseModel):
    periodo: Periodo
    resumo: Resumo
    por_dia: list[DiaDeMovimento]
    pico: list[HoraDePico]
    servicos: list[TotalDoServico]
    barbeiros: list[TotalDoBarbeiro]
    faltas_por_hora: list[FaltasDaHora]
    dias_da_agenda: list[date]
