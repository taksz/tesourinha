"""Proteção contra abuso: limite de pedidos por visitante e de tamanho do corpo."""

from __future__ import annotations

import logging
from collections import OrderedDict, deque
from ipaddress import IPv6Address, IPv6Network, ip_address
from threading import Lock
from time import monotonic

from fastapi import Request
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

registro = logging.getLogger("tesourinha")


class Limite:
    """Janela deslizante em memória. Serve para uma instância só, como a do plano grátis."""

    def __init__(self, maximo: int, janela: float, maximo_de_chaves: int = 10_000) -> None:
        self.maximo = maximo
        self.janela = janela
        self.maximo_de_chaves = maximo_de_chaves
        self._usos: OrderedDict[str, deque[float]] = OrderedDict()
        self._trava = Lock()

    def __len__(self) -> int:
        return len(self._usos)

    def permitir(self, chave: str, agora: float | None = None) -> bool:
        agora = monotonic() if agora is None else agora
        with self._trava:
            usos = self._usos.setdefault(chave, deque())
            self._usos.move_to_end(chave)
            while usos and usos[0] <= agora - self.janela:
                usos.popleft()
            # Quem não aparece há mais tempo sai primeiro, para a memória não crescer sem fim
            while len(self._usos) > self.maximo_de_chaves:
                self._usos.popitem(last=False)
            if len(usos) >= self.maximo:
                return False
            usos.append(agora)
            return True


def grupo_do_ip(ip: str) -> str:
    """Uma conexão IPv6 recebe uma faixa /64 inteira; contar por endereço deixaria o limite inútil."""
    try:
        endereco = ip_address(ip)
    except ValueError:
        return ip
    if isinstance(endereco, IPv6Address):
        if endereco.ipv4_mapped:
            return str(endereco.ipv4_mapped)
        return str(IPv6Network((endereco, 64), strict=False))
    return str(endereco)


def _avisar_uma_vez(request: Request, motivo: str, mensagem: str) -> None:
    avisos = request.app.state.__dict__.setdefault("_avisos", set())
    if motivo not in avisos:
        avisos.add(motivo)
        registro.warning(mensagem)


def ip_do_visitante(request: Request, proxies: int, cabecalho: str = "") -> str:
    """IP de quem fez o pedido. Atrás de proxy, só vale o que a hospedagem anotou: o resto o visitante pode inventar."""
    if cabecalho:
        anotado = request.headers.get(cabecalho, "").split(",")[0].strip()
        if anotado:
            return anotado
        _avisar_uma_vez(request, "cabecalho", f"Pedido sem o cabeçalho {cabecalho}: usando o endereço da conexão para o limite de pedidos.")
    encaminhado = request.headers.get("x-forwarded-for")
    if encaminhado and proxies == 0 and not cabecalho:
        _avisar_uma_vez(request, "proxy", "Pedido veio por proxy, mas TESOURINHA_PROXIES é 0: o limite vale para todos os visitantes juntos.")
    if encaminhado and proxies > 0:
        partes = [parte.strip() for parte in encaminhado.split(",")]
        if len(partes) >= proxies and partes[-proxies]:
            return partes[-proxies]
    return request.client.host if request.client else "desconhecido"


class LimiteDeCorpo:
    """Recusa corpo grande antes de a aplicação ler, mesmo quando o tamanho não vem declarado."""

    def __init__(self, app: ASGIApp, maximo: int) -> None:
        self.app = app
        self.maximo = maximo

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["method"] in ("GET", "HEAD", "OPTIONS"):
            await self.app(scope, receive, send)
            return

        corpo = bytearray()
        while True:
            mensagem = await receive()
            if mensagem["type"] != "http.request":
                return  # o visitante desistiu no meio do envio
            corpo += mensagem.get("body", b"")
            if len(corpo) > self.maximo:
                recusa = JSONResponse({"detail": {"erro": "corpo_grande", "mensagem": "Pedido grande demais."}}, 413)
                await recusa(scope, receive, send)
                return
            if not mensagem.get("more_body", False):
                break

        entregue = False

        async def reler() -> Message:
            nonlocal entregue
            if entregue:
                return await receive()
            entregue = True
            return {"type": "http.request", "body": bytes(corpo), "more_body": False}

        await self.app(scope, reler, send)
