"""Uso abusivo: corpo grande, pedidos demais e hospedagem mal configurada."""

import logging
import sqlite3

import pytest
from fastapi.testclient import TestClient

from app import agenda
from app.main import Config, criar_app
from app.protecao import grupo_do_ip

CANCELAR = {"codigo": "TES-AAAAAA"}


def test_corpo_grande_e_recusado(cliente):
    assert cliente.post("/api/reservas", content=b"x" * 5000, headers={"Content-Type": "application/json"}).status_code == 413


def test_corpo_grande_sem_tamanho_declarado_para_de_ser_lido(cliente):
    lidos = []

    def pedacos():
        for i in range(1000):
            lidos.append(i)
            yield b"x" * 1000

    resposta = cliente.post("/api/reservas", content=pedacos(), headers={"Origin": "https://taksz.github.io"})
    assert resposta.status_code == 413
    assert resposta.headers["access-control-allow-origin"] == "https://taksz.github.io"


def test_teto_diario_de_reservas(cliente, pedido, monkeypatch):
    agora = [0.0]
    monkeypatch.setattr("app.protecao.monotonic", lambda: agora[0])

    def lote(n):
        agora[0] += 601  # passa a janela de 10 minutos
        respostas = [cliente.post("/api/reservas", json={**pedido, "chave": f"{n}{i}000000-1111-4111-8111-111111111111"}) for i in range(10)]
        return [r.status_code for r in respostas]

    assert 429 not in lote(1) + lote(2)
    assert set(lote(3)) == {429}
    agora[0] += 24 * 60 * 60
    assert 429 not in lote(4)


def test_consulta_tem_limite_folgado(cliente):
    respostas = [cliente.get("/api/agenda").status_code for _ in range(121)]
    assert respostas == [200] * 120 + [429]


@pytest.mark.parametrize(("ip", "grupo"), [
    ("200.1.1.1", "200.1.1.1"),
    ("2804:14c:65a1:4000:a:b:c:d", "2804:14c:65a1:4000::/64"),
    ("::ffff:200.1.1.1", "200.1.1.1"),
    ("testclient", "testclient"),
])
def test_uma_casa_com_ipv6_conta_como_um_visitante(ip, grupo):
    assert grupo_do_ip(ip) == grupo


def test_avisa_se_houver_proxy_e_ninguem_configurou(cliente, caplog):
    with caplog.at_level(logging.WARNING, logger="tesourinha"):
        for _ in range(3):
            cliente.post("/api/cancelamentos", json=CANCELAR, headers={"X-Forwarded-For": "200.1.1.1"})
    assert [r.message for r in caplog.records].count("Pedido veio por proxy, mas TESOURINHA_PROXIES é 0: o limite vale para todos os visitantes juntos.") == 1


def test_banco_travado_responde_503(caminho, relogio, monkeypatch):
    def travado(*_):
        raise sqlite3.OperationalError("database is locked")

    app = criar_app(Config(banco=caminho, demo=False), agora=relogio)
    with TestClient(app) as cliente:
        monkeypatch.setattr(agenda, "ocupacao", travado)
        resposta = cliente.get("/api/agenda")
    assert resposta.status_code == 503
    assert "locked" not in resposta.text


def test_bloqueio_num_dia_ainda_nao_simulado_nao_derruba_a_agenda(caminho):
    from datetime import date

    from app.agenda import bloquear, conectar, criar_tabelas, ocupacao
    from app.demo import popular
    from tests.conftest import SEGUNDA

    conn = conectar(caminho)
    criar_tabelas(conn)
    dia = date(2026, 12, 29)
    bloquear(conn, "davi", dia, 0, 20, SEGUNDA)  # o dia inteiro, antes da simulação chegar
    popular(conn, [dia])
    agenda = ocupacao(conn, [dia])["2026-12-29"]
    assert agenda["davi"] == [{"inicio": 0, "tamanho": 20}]
    assert agenda["nando"] and agenda["rafa"], "os outros barbeiros recebem o movimento simulado normalmente"
    conn.close()


def test_virada_do_dia_com_bloqueio_antes_da_primeira_consulta(caminho, relogio):
    from datetime import timedelta

    app = criar_app(Config(banco=caminho, demo=True), agora=relogio)
    with TestClient(app) as cliente:
        relogio.agora += timedelta(days=1)  # terça: abre a quarta seguinte, ainda não simulada
        novo_dia = "2026-12-30"
        assert cliente.post("/api/bloqueios", json={"barbeiro": "davi", "dia": novo_dia, "inicio": 0, "tamanho": 20}).status_code in (201, 409)
        assert cliente.get("/api/agenda").status_code == 200
        assert cliente.get("/api/painel").status_code == 200


def test_numero_de_bloqueio_absurdo_nao_quebra(cliente):
    assert cliente.post("/api/bloqueios/99999999999999999999/liberar").status_code == 422
    assert cliente.post("/api/bloqueios/0/liberar").status_code == 422


def test_cabecalho_de_ip_configurado_tem_prioridade(caminho, relogio):
    app = criar_app(Config(banco=caminho, demo=False, cabecalho_ip="true-client-ip", proxies=1), agora=relogio)
    with TestClient(app) as cliente:
        def tentar(ip):
            return cliente.post("/api/cancelamentos", json=CANCELAR, headers={"True-Client-IP": ip, "X-Forwarded-For": "9.9.9.9"}).status_code
        assert [tentar("200.1.1.1") for _ in range(10)] == [404] * 10
        assert tentar("200.1.1.1") == 429
        assert tentar("200.1.1.2") == 404, "cada visitante tem o seu limite"


def test_sem_o_cabecalho_configurado_avisa_e_usa_o_proxy(caminho, relogio, caplog):
    app = criar_app(Config(banco=caminho, demo=False, cabecalho_ip="true-client-ip"), agora=relogio)
    with TestClient(app) as cliente, caplog.at_level(logging.WARNING, logger="tesourinha"):
        cliente.post("/api/cancelamentos", json=CANCELAR)
    assert any("true-client-ip" in r.message for r in caplog.records)
