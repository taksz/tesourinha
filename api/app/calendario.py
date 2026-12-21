"""Dias e horas de atendimento: segunda a sábado, das 9h às 19h, em blocos de 30 minutos."""

from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone

# Brasília não tem horário de verão desde 2019. Fuso fixo dispensa a base de fusos do sistema.
BRASILIA = timezone(timedelta(hours=-3))

ABERTURA = time(9, tzinfo=BRASILIA)
MINUTOS_DO_BLOCO = 30
BLOCOS_DO_DIA = 20
DIAS_ABERTOS = 6  # quantos dias à frente aceitam reserva

# Feriados nacionais de data fixa (mês, dia). Os móveis, como o Carnaval, ficam de fora.
FERIADOS = {(1, 1), (4, 21), (5, 1), (9, 7), (10, 12), (11, 2), (11, 15), (11, 20), (12, 25)}
DOMINGO = 6


def agora_em_brasilia(agora: datetime | None = None) -> datetime:
    return (agora or datetime.now(timezone.utc)).astimezone(BRASILIA)


def abre(dia: date) -> bool:
    return dia.weekday() != DOMINGO and (dia.month, dia.day) not in FERIADOS


def dias_abertos(de: date, ate: date) -> list[date]:
    """Dias de atendimento entre as duas datas, contando as duas."""
    return [dia for i in range((ate - de).days + 1) if abre(dia := de + timedelta(days=i))]


def proximos_dias(hoje: date, quantos: int = DIAS_ABERTOS) -> list[date]:
    """Próximos dias de atendimento a partir de amanhã."""
    dias: list[date] = []
    dia = hoje
    while len(dias) < quantos:
        dia += timedelta(days=1)
        if abre(dia):
            dias.append(dia)
    return dias


def hora_do_bloco(dia: date, bloco: int) -> datetime:
    return datetime.combine(dia, ABERTURA) + timedelta(minutes=bloco * MINUTOS_DO_BLOCO)


def bloco_da_hora(agora: datetime) -> int:
    """Bloco em andamento. Antes de abrir é negativo; depois de fechar passa de BLOCOS_DO_DIA."""
    return (agora - hora_do_bloco(agora.date(), 0)) // timedelta(minutes=MINUTOS_DO_BLOCO)
