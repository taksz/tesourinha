"""Movimento simulado, para a demonstração não abrir vazia. O mesmo dia sai sempre igual."""

from __future__ import annotations

import random
import sqlite3
from collections.abc import Iterable
from datetime import date, datetime, timedelta

from .agenda import Pedido, inserir, transacao
from .calendario import BLOCOS_DO_DIA, bloco_da_hora, dias_abertos, proximos_dias
from .catalogo import BARBEIROS, SERVICOS

# O painel compara até 8 semanas com as 8 anteriores
SEMANAS_DE_HISTORICO = 17

# O que cada barbeiro mais faz: pesos na ordem de SERVICOS
PREFERENCIAS = {
    "davi": (6, 2, 3, 1, 3, 1),
    "nando": (2, 6, 3, 1, 1, 1),
    "rafa": (1, 1, 4, 6, 1, 3),
}
SEGUNDA, SEXTA, SABADO = 0, 4, 5
PROCURA_DO_DIA = {SEGUNDA: -0.08, SEXTA: 0.08, SABADO: 0.18}
PROCURA_DO_MES = {1: -0.05, 2: -0.02, 11: 0.03, 12: 0.09}
CHANCE_DE_CANCELAR = 0.05


def _procura(dia: date, bloco: int) -> float:
    """Chance de o bloco estar tomado: sábado, fim de tarde e dezembro enchem primeiro."""
    chance = 0.36 + PROCURA_DO_DIA.get(dia.weekday(), 0) + PROCURA_DO_MES.get(dia.month, 0)
    if bloco < 2:
        chance -= 0.1
    elif 6 <= bloco < 10:
        chance += 0.08
    elif bloco >= 15:
        chance += 0.22
    return chance


def _chance_de_falta(dia: date, inicio: int) -> float:
    """Falta-se mais no primeiro horário e na segunda-feira."""
    return 0.045 + (0.1 if inicio < 2 else 0) + (0.03 if dia.weekday() == SEGUNDA else 0)


def simular(conn: sqlite3.Connection, agora: datetime) -> None:
    """Garante o histórico, a agenda dos próximos dias e as faltas de quem não apareceu."""
    hoje = agora.date()
    popular(conn, [*dias_abertos(hoje - timedelta(weeks=SEMANAS_DE_HISTORICO), hoje), *proximos_dias(hoje)])
    _marcar_faltas(conn, agora)


def popular(conn: sqlite3.Connection, dias: Iterable[date]) -> None:
    """Preenche os dias que ainda não foram simulados."""
    prontos = {linha["dia"] for linha in conn.execute("SELECT dia FROM dias_simulados")}
    dias = [dia for dia in dias if dia.isoformat() not in prontos]
    if not dias:
        return
    with transacao(conn):
        # Outro pedido pode ter criado o dia entre a consulta e a trava; por isso o OR IGNORE
        for dia in dias:
            if conn.execute("INSERT OR IGNORE INTO dias_simulados (dia) VALUES (?)", (dia.isoformat(),)).rowcount:
                for barbeiro in BARBEIROS:
                    _preencher(conn, dia, barbeiro)


def _preencher(conn: sqlite3.Connection, dia: date, barbeiro: str) -> None:
    sorteio = random.Random(f"{dia.isoformat()}/{barbeiro}")
    # Um visitante pode ter marcado ou bloqueado antes de o dia ser simulado: a simulação desvia
    tomados = {linha["bloco"] for linha in conn.execute("SELECT bloco FROM blocos_ocupados WHERE barbeiro = ? AND dia = ?", (barbeiro, dia.isoformat()))}
    bloco = 0
    while bloco < BLOCOS_DO_DIA:
        servico = sorteio.choices(list(SERVICOS), PREFERENCIAS[barbeiro])[0]
        blocos = SERVICOS[servico].blocos
        livre = bloco + blocos <= BLOCOS_DO_DIA and tomados.isdisjoint(range(bloco, bloco + blocos))
        if sorteio.random() < _procura(dia, bloco) and livre:
            if sorteio.random() < CHANCE_DE_CANCELAR:
                inserir(conn, Pedido(servico, barbeiro, dia, bloco), simulada=True, situacao="cancelada")
            inserir(conn, Pedido(servico, barbeiro, dia, bloco), simulada=True)
            bloco += blocos
        else:
            bloco += 1


def _marcar_faltas(conn: sqlite3.Connection, agora: datetime) -> None:
    consulta = """
        SELECT id, dia, barbeiro, inicio FROM reservas
        WHERE simulada = 1 AND situacao = 'marcada' AND (dia < :hoje OR (dia = :hoje AND inicio + tamanho <= :bloco))
    """
    passadas = conn.execute(consulta, {"hoje": agora.date().isoformat(), "bloco": bloco_da_hora(agora)}).fetchall()
    faltas = [
        (linha["id"],)
        for linha in passadas
        if random.Random(f"falta/{linha['dia']}/{linha['barbeiro']}/{linha['inicio']}").random() < _chance_de_falta(date.fromisoformat(linha["dia"]), linha["inicio"])
    ]
    if faltas:
        with transacao(conn):
            conn.executemany("UPDATE reservas SET situacao = 'faltou' WHERE id = ? AND situacao = 'marcada'", faltas)
