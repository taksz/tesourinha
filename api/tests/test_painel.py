from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from app.agenda import (DiaIndisponivel, ForaDoExpediente, HorarioOcupado, Pedido, agenda_do_dia, bloquear, fechar_passados,
                        inserir, liberar, ocupacao, reservar, transacao)
from app.calendario import dias_abertos
from app.main import Config, criar_app
from app.painel import montar_painel
from tests.conftest import SEGUNDA

HOJE = SEGUNDA.date()  # segunda, 21/12/2026
DIA = date(2026, 12, 22)


def gravar(conn, dia, inicio, servico="social", barbeiro="davi", situacao="atendida"):
    with transacao(conn):
        inserir(conn, Pedido(servico, barbeiro, dia, inicio), simulada=True, situacao=situacao)


# ---------------------------------------------------------------- contas

def test_faturamento_conta_so_atendidos_e_compara_com_o_periodo_anterior(conn):
    gravar(conn, date(2026, 12, 14), 0, "degrade")                       # semana: 70
    gravar(conn, date(2026, 12, 19), 4, "corte-barba")                   # semana: 105
    gravar(conn, date(2026, 12, 15), 0, "degrade", situacao="faltou")    # não entra no caixa
    gravar(conn, date(2026, 12, 16), 0, "degrade", situacao="cancelada")
    gravar(conn, HOJE, 0, "degrade")                                     # hoje ainda não fechou
    gravar(conn, date(2026, 12, 7), 0, "social")                         # semana anterior: 50
    painel = montar_painel(conn, HOJE, semanas=1)
    assert painel["periodo"] == {"de": "2026-12-14", "ate": "2026-12-20", "dias_abertos": 6}
    assert painel["resumo"]["faturamento"] == {"valor": 175, "antes": 50}
    assert painel["resumo"]["atendimentos"] == {"valor": 2, "antes": 1}
    assert painel["resumo"]["ticket"] == {"valor": 87.5, "antes": 50}
    assert painel["resumo"]["faltas"] == {"valor": pytest.approx(1 / 3), "antes": 0}
    assert painel["resumo"]["perdido_com_faltas"] == 70


def test_ocupacao_divide_pelos_blocos_dos_dias_abertos(conn):
    gravar(conn, date(2026, 12, 14), 0, "corte-barba")                     # 3 blocos
    gravar(conn, date(2026, 12, 14), 0, "degrade", "nando", "faltou")      # 2 blocos: a cadeira ficou reservada
    gravar(conn, date(2026, 12, 14), 0, "degrade", "rafa", "cancelada")    # liberou a cadeira
    assert montar_painel(conn, HOJE, semanas=1)["resumo"]["ocupacao"]["valor"] == pytest.approx(5 / (6 * 3 * 20))


def test_por_dia_traz_todo_dia_aberto_e_media_dos_ultimos_seis(conn):
    for dia, servico in ((date(2026, 12, 12), "toalha"), (date(2026, 12, 14), "degrade")):
        gravar(conn, dia, 0, servico)
    por_dia = montar_painel(conn, HOJE, semanas=1)["por_dia"]
    assert [d["dia"] for d in por_dia] == [d.isoformat() for d in dias_abertos(date(2026, 12, 14), date(2026, 12, 20))]
    assert [d["faturamento"] for d in por_dia] == [70, 0, 0, 0, 0, 0]
    # a média do primeiro dia enxerga os dias de antes do período: (40 + 70) / 6
    assert por_dia[0]["media"] == pytest.approx(110 / 6)
    assert por_dia[-1]["media"] == pytest.approx(70 / 6)


def test_pico_por_dia_da_semana_e_hora(conn):
    gravar(conn, date(2026, 12, 14), 2)  # segunda, 10h, um dos 2 blocos da hora, 1 de 3 cadeiras
    pico = {(p["dia_da_semana"], p["hora"]): p["ocupacao"] for p in montar_painel(conn, HOJE, semanas=1)["pico"]}
    assert len(pico) == 6 * 10
    assert pico[(0, 10)] == pytest.approx(1 / 6)
    assert pico[(0, 11)] == 0


def test_rankings(conn):
    gravar(conn, date(2026, 12, 14), 0, "social", "nando")
    gravar(conn, date(2026, 12, 14), 4, "social", "nando")
    gravar(conn, date(2026, 12, 15), 0, "corte-barba", "rafa")
    gravar(conn, date(2026, 12, 15), 4, "barba", "rafa", "faltou")
    painel = montar_painel(conn, HOJE, semanas=1)
    assert [(s["servico"], s["atendimentos"], s["faturamento"]) for s in painel["servicos"]][:2] == [("corte-barba", 1, 105), ("social", 2, 100)]
    assert len(painel["servicos"]) == 6
    barbeiros = {b["barbeiro"]: b for b in painel["barbeiros"]}
    assert barbeiros["rafa"]["faltas"] == 0.5
    assert barbeiros["davi"] == {"barbeiro": "davi", "atendimentos": 0, "faturamento": 0, "ocupacao": 0, "faltas": 0}
    assert {"hora": 11, "marcados": 2, "faltas": 1} in painel["faltas_por_hora"]


def test_sem_movimento_nao_divide_por_zero(conn):
    assert montar_painel(conn, HOJE, semanas=4)["resumo"]["ticket"] == {"valor": 0, "antes": 0}


# ---------------------------------------------------------------- dia que passa

def test_atendimento_que_terminou_deixa_de_ser_marcado(conn):
    for inicio in (8, 12):  # 13h às 13h30 e 15h às 15h30; agora são 15h
        gravar(conn, HOJE, inicio, situacao="marcada")
    fechar_passados(conn, SEGUNDA)
    situacoes = [linha[0] for linha in conn.execute("SELECT situacao FROM reservas ORDER BY inicio")]
    assert situacoes[0] in ("atendida", "faltou")
    assert situacoes[1] == "marcada"


def test_reserva_de_visitante_conta_como_atendida(conn):
    reservar(conn, Pedido("degrade", "davi", DIA, 0), SEGUNDA)
    fechar_passados(conn, SEGUNDA + timedelta(days=2))
    assert conn.execute("SELECT situacao FROM reservas").fetchone()[0] == "atendida"


# ---------------------------------------------------------------- bloqueio

def test_bloqueio_tira_o_horario_da_agenda_publica_e_volta_ao_liberar(conn):
    bloqueio = bloquear(conn, "davi", DIA, 4, 3, SEGUNDA)
    assert ocupacao(conn, [DIA])["2026-12-22"]["davi"] == [{"inicio": 4, "tamanho": 3}]
    with pytest.raises(HorarioOcupado):
        reservar(conn, Pedido("degrade", "davi", DIA, 5), SEGUNDA)
    liberar(conn, bloqueio)
    reservar(conn, Pedido("degrade", "davi", DIA, 5), SEGUNDA)


def test_nao_bloqueia_por_cima_de_reserva_nem_fora_da_agenda(conn):
    reservar(conn, Pedido("degrade", "davi", DIA, 4), SEGUNDA)
    with pytest.raises(HorarioOcupado):
        bloquear(conn, "davi", DIA, 2, 3, SEGUNDA)
    assert conn.execute("SELECT COUNT(*) FROM bloqueios").fetchone()[0] == 0
    with pytest.raises(DiaIndisponivel):
        bloquear(conn, "davi", HOJE, 2, 1, SEGUNDA)
    with pytest.raises(ForaDoExpediente):
        bloquear(conn, "davi", DIA, 18, 3, SEGUNDA)


def test_agenda_do_dia_nao_mostra_codigo(conn):
    reservar(conn, Pedido("degrade", "davi", DIA, 4), SEGUNDA)
    bloqueio = bloquear(conn, "davi", DIA, 0, 2, SEGUNDA)
    assert agenda_do_dia(conn, DIA)["davi"] == [
        {"tipo": "bloqueio", "id": bloqueio, "inicio": 0, "tamanho": 2},
        {"tipo": "reserva", "inicio": 4, "tamanho": 2, "servico": "degrade", "situacao": "marcada"},
    ]


# ---------------------------------------------------------------- pela API

@pytest.fixture(scope="module")
def cliente_demo(tmp_path_factory):
    app = criar_app(Config(banco=tmp_path_factory.mktemp("demo") / "demo.db", demo=True), agora=lambda: SEGUNDA)
    with TestClient(app) as cliente:
        yield cliente


def test_demo_tem_historico_para_o_maior_periodo_e_o_anterior(cliente_demo):
    painel = cliente_demo.get("/api/painel", params={"semanas": 8}).json()
    resumo = painel["resumo"]
    assert resumo["faturamento"]["valor"] > 10_000 and resumo["faturamento"]["antes"] > 10_000
    assert 0.3 < resumo["ocupacao"]["valor"] < 0.85
    assert 0.02 < resumo["faltas"]["valor"] < 0.15
    assert all(d["faturamento"] > 0 for d in painel["por_dia"])
    assert painel["dias_da_agenda"][:2] == ["2026-12-21", "2026-12-22"]


def test_periodos_aceitos(cliente_demo):
    assert [cliente_demo.get("/api/painel", params={"semanas": s}).status_code for s in (1, 4, 8, 3, "x")] == [200, 200, 200, 422, 422]


def test_dia_pela_api(cliente_demo):
    dia = cliente_demo.get("/api/painel/dia", params={"dia": "2026-12-21"}).json()
    assert set(dia) == {"davi", "nando", "rafa"}
    assert "codigo" not in str(dia)
    assert cliente_demo.get("/api/painel/dia", params={"dia": "2026-12-25"}).status_code == 422


def test_bloquear_e_liberar_pela_api(cliente):
    pedido = {"barbeiro": "davi", "dia": "2026-12-22", "inicio": 0, "tamanho": 2}
    resposta = cliente.post("/api/bloqueios", json=pedido)
    assert resposta.status_code == 201
    assert cliente.post("/api/bloqueios", json=pedido).status_code == 409
    numero = resposta.json()["id"]
    assert cliente.post(f"/api/bloqueios/{numero}/liberar").status_code == 204
    assert cliente.post(f"/api/bloqueios/{numero}/liberar").status_code == 404
    assert cliente.post("/api/bloqueios", json={**pedido, "tamanho": 0}).status_code == 422
