from datetime import date

from app.agenda import ocupacao
from app.calendario import BLOCOS_DO_DIA, proximos_dias
from app.demo import popular

HOJE = date(2026, 12, 21)
DIAS = proximos_dias(HOJE, 6)


def test_cria_agenda_parcialmente_cheia_e_sempre_igual(conn):
    popular(conn, DIAS)
    primeira = ocupacao(conn, DIAS)
    blocos = sum(f["tamanho"] for dia in primeira.values() for faixas in dia.values() for f in faixas)
    assert 0.25 < blocos / (BLOCOS_DO_DIA * 3 * len(DIAS)) < 0.8
    conn.executescript("DELETE FROM reservas; DELETE FROM dias_simulados;")
    popular(conn, DIAS)
    assert ocupacao(conn, DIAS) == primeira


def test_nao_repete_dia_ja_criado(conn):
    popular(conn, DIAS)
    antes = conn.execute("SELECT COUNT(*) FROM reservas").fetchone()[0]
    popular(conn, DIAS)
    assert conn.execute("SELECT COUNT(*) FROM reservas").fetchone()[0] == antes
