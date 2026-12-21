"""Contas do painel, feitas em SQL. O período termina ontem: o dia de hoje ainda não fechou."""

from __future__ import annotations

import sqlite3
from datetime import date, timedelta
from typing import Any

from .calendario import ABERTURA, BLOCOS_DO_DIA, MINUTOS_DO_BLOCO, dias_abertos, proximos_dias
from .catalogo import BARBEIROS, SERVICOS

DIAS_DA_MEDIA = 6  # uma semana de atendimento
BLOCOS_DA_HORA = 60 // MINUTOS_DO_BLOCO
HORAS = range(ABERTURA.hour, ABERTURA.hour + BLOCOS_DO_DIA // BLOCOS_DA_HORA)

# Falta também ocupou a cadeira, por isso conta na ocupação e não no faturamento
TOTAIS = """
    COUNT(*) FILTER (WHERE situacao = 'atendida') AS atendimentos,
    COALESCE(SUM(preco) FILTER (WHERE situacao = 'atendida'), 0) AS faturamento,
    COUNT(*) FILTER (WHERE situacao = 'faltou') AS faltas,
    COALESCE(SUM(preco) FILTER (WHERE situacao = 'faltou'), 0) AS perdido,
    COALESCE(SUM(tamanho) FILTER (WHERE situacao IN ('atendida', 'faltou')), 0) AS blocos
"""


def _dividir(parte: float, todo: float) -> float:
    return parte / todo if todo else 0


def montar_painel(conn: sqlite3.Connection, hoje: date, semanas: int) -> dict[str, Any]:
    tamanho = timedelta(weeks=semanas)
    de, ate = hoje - tamanho, hoje - timedelta(days=1)
    abertos = dias_abertos(de, ate)
    agora, antes = _resumir(conn, de, ate), _resumir(conn, de - tamanho, ate - tamanho)
    return {
        "periodo": {"de": de.isoformat(), "ate": ate.isoformat(), "dias_abertos": len(abertos)},
        "resumo": {
            **{campo: {"valor": agora[campo], "antes": antes[campo]} for campo in ("faturamento", "atendimentos", "ticket", "ocupacao", "faltas")},
            "perdido_com_faltas": agora["perdido"],
        },
        "por_dia": _por_dia(conn, abertos),
        "pico": _pico(conn, abertos),
        "servicos": _por_servico(conn, de, ate),
        "barbeiros": _por_barbeiro(conn, de, ate, len(abertos)),
        "faltas_por_hora": _faltas_por_hora(conn, de, ate),
        "dias_da_agenda": [dia.isoformat() for dia in [*dias_abertos(hoje, hoje), *proximos_dias(hoje)]],
    }


def _resumir(conn: sqlite3.Connection, de: date, ate: date) -> dict[str, float]:
    total = conn.execute(f"SELECT {TOTAIS} FROM reservas WHERE dia BETWEEN ? AND ?", (de.isoformat(), ate.isoformat())).fetchone()
    return {
        "faturamento": total["faturamento"],
        "atendimentos": total["atendimentos"],
        "ticket": _dividir(total["faturamento"], total["atendimentos"]),
        "ocupacao": _dividir(total["blocos"], len(dias_abertos(de, ate)) * len(BARBEIROS) * BLOCOS_DO_DIA),
        "faltas": _dividir(total["faltas"], total["faltas"] + total["atendimentos"]),
        "perdido": total["perdido"],
    }


def _por_dia(conn: sqlite3.Connection, abertos: list[date]) -> list[dict[str, Any]]:
    """Faturamento de cada dia aberto, mesmo sem movimento, e a média móvel."""
    if not abertos:
        return []
    # A média dos primeiros dias precisa dos dias de antes do período
    folga = dias_abertos(abertos[0] - timedelta(days=2 * DIAS_DA_MEDIA), abertos[0] - timedelta(days=1))[-(DIAS_DA_MEDIA - 1):]
    dias = [dia.isoformat() for dia in [*folga, *abertos]]
    consulta = f"""
        WITH dias (dia) AS (VALUES {", ".join(["(?)"] * len(dias))}),
        diario AS (
            SELECT dias.dia,
                   COUNT(r.id) AS atendimentos,
                   COALESCE(SUM(r.preco), 0) AS faturamento
            FROM dias
            LEFT JOIN reservas AS r ON r.dia = dias.dia AND r.situacao = 'atendida'
            GROUP BY dias.dia
        )
        SELECT dia, atendimentos, faturamento,
               SUM(faturamento) OVER (ORDER BY dia ROWS BETWEEN {DIAS_DA_MEDIA - 1} PRECEDING AND CURRENT ROW) / {DIAS_DA_MEDIA}.0 AS media
        FROM diario
        ORDER BY dia
    """
    return [dict(linha) for linha in conn.execute(consulta, dias)][len(folga):]


def _pico(conn: sqlite3.Connection, abertos: list[date]) -> list[dict[str, Any]]:
    """Ocupação de cada hora em cada dia da semana (0 = segunda). Nulo quando o dia não abriu."""
    if not abertos:
        return []
    consulta = """
        SELECT (CAST(strftime('%w', dia) AS INTEGER) + 6) % 7 AS dia_da_semana, ? + bloco / ? AS hora, COUNT(*) AS blocos
        FROM blocos_ocupados
        WHERE reserva_id IS NOT NULL AND dia BETWEEN ? AND ?
        GROUP BY 1, 2
    """
    limites = (HORAS.start, BLOCOS_DA_HORA, abertos[0].isoformat(), abertos[-1].isoformat())
    ocupados = {(linha["dia_da_semana"], linha["hora"]): linha["blocos"] for linha in conn.execute(consulta, limites)}
    vezes = [sum(dia.weekday() == semana for dia in abertos) for semana in range(6)]
    return [
        {"dia_da_semana": semana, "hora": hora, "ocupacao": ocupados.get((semana, hora), 0) / (vezes[semana] * len(BARBEIROS) * BLOCOS_DA_HORA) if vezes[semana] else None}
        for semana in range(6)
        for hora in HORAS
    ]


def _por_servico(conn: sqlite3.Connection, de: date, ate: date) -> list[dict[str, Any]]:
    consulta = f"SELECT servico, {TOTAIS} FROM reservas WHERE dia BETWEEN ? AND ? GROUP BY servico"
    totais = {linha["servico"]: linha for linha in conn.execute(consulta, (de.isoformat(), ate.isoformat()))}
    servicos = [
        {"servico": nome, "atendimentos": totais[nome]["atendimentos"] if nome in totais else 0, "faturamento": totais[nome]["faturamento"] if nome in totais else 0}
        for nome in SERVICOS
    ]
    return sorted(servicos, key=lambda s: (-s["faturamento"], -s["atendimentos"]))


def _por_barbeiro(conn: sqlite3.Connection, de: date, ate: date, abertos: int) -> list[dict[str, Any]]:
    consulta = f"SELECT barbeiro, {TOTAIS} FROM reservas WHERE dia BETWEEN ? AND ? GROUP BY barbeiro"
    totais = {linha["barbeiro"]: dict(linha) for linha in conn.execute(consulta, (de.isoformat(), ate.isoformat()))}
    vazio = {"atendimentos": 0, "faturamento": 0, "faltas": 0, "blocos": 0}
    return [
        {
            "barbeiro": nome,
            "atendimentos": total["atendimentos"],
            "faturamento": total["faturamento"],
            "ocupacao": _dividir(total["blocos"], abertos * BLOCOS_DO_DIA),
            "faltas": _dividir(total["faltas"], total["faltas"] + total["atendimentos"]),
        }
        for nome, total in ((b, totais.get(b, vazio)) for b in BARBEIROS)
    ]


def _faltas_por_hora(conn: sqlite3.Connection, de: date, ate: date) -> list[dict[str, int]]:
    consulta = """
        SELECT ? + inicio / ? AS hora, COUNT(*) AS marcados, COUNT(*) FILTER (WHERE situacao = 'faltou') AS faltas
        FROM reservas
        WHERE situacao IN ('atendida', 'faltou') AND dia BETWEEN ? AND ?
        GROUP BY 1
    """
    totais = {linha["hora"]: linha for linha in conn.execute(consulta, (HORAS.start, BLOCOS_DA_HORA, de.isoformat(), ate.isoformat()))}
    return [{"hora": hora, "marcados": totais[hora]["marcados"] if hora in totais else 0, "faltas": totais[hora]["faltas"] if hora in totais else 0} for hora in HORAS]
