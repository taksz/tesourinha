"""Serviços e barbeiros. Preço e duração valem os daqui: o navegador só manda o nome do serviço."""

from __future__ import annotations

from typing import NamedTuple

from .calendario import MINUTOS_DO_BLOCO


class Servico(NamedTuple):
    minutos: int
    preco: int

    @property
    def blocos(self) -> int:
        return -(-self.minutos // MINUTOS_DO_BLOCO)


SERVICOS = {
    "degrade": Servico(60, 70),
    "social": Servico(30, 50),
    "corte-barba": Servico(90, 105),
    "barba": Servico(30, 45),
    "raspar": Servico(30, 35),
    "toalha": Servico(30, 40),
}

BARBEIROS = ("davi", "nando", "rafa")
