from datetime import date, datetime, timezone

from app.calendario import agora_em_brasilia, hora_do_bloco, proximos_dias


def test_pula_domingo_natal_e_ano_novo():
    dias = proximos_dias(date(2026, 12, 23), 7)
    assert [d.isoformat() for d in dias] == ["2026-12-24", "2026-12-26", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-02"]


def test_o_dia_vira_no_fuso_de_brasilia():
    assert agora_em_brasilia(datetime(2026, 12, 22, 2, 30, tzinfo=timezone.utc)).date() == date(2026, 12, 21)
    assert agora_em_brasilia(datetime(2026, 12, 22, 3, 30, tzinfo=timezone.utc)).date() == date(2026, 12, 22)


def test_hora_do_bloco():
    assert hora_do_bloco(date(2026, 12, 22), 3).strftime("%d/%m %H:%M") == "22/12 10:30"
