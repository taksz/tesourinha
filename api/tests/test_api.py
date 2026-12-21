import re
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

from app.main import Config, criar_app
from tests.conftest import TERCA


def test_saude(cliente):
    assert cliente.get("/healthz").json() == {"status": "ok"}


def test_agenda_traz_os_proximos_seis_dias_e_nada_alem_de_horarios(cliente, pedido):
    cliente.post("/api/reservas", json=pedido)
    agenda = cliente.get("/api/agenda").json()
    assert list(agenda) == ["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-26", "2026-12-28", "2026-12-29"]
    assert agenda[TERCA] == {"davi": [{"inicio": 2, "tamanho": 2}], "nando": [], "rafa": []}


def test_marcar_devolve_codigo(cliente, pedido):
    resposta = cliente.post("/api/reservas", json=pedido)
    assert resposta.status_code == 201
    corpo = resposta.json()
    assert re.fullmatch(r"TES-[A-HJ-NP-Z2-9]{6}", corpo.pop("codigo"))
    assert corpo == {"servico": "degrade", "barbeiro": "davi", "dia": TERCA, "inicio": 2, "tamanho": 2}


def test_horario_ocupado_responde_409(cliente, pedido):
    cliente.post("/api/reservas", json=pedido)
    outra = {**pedido, "chave": "11111111-1111-4111-8111-111111111111"}
    resposta = cliente.post("/api/reservas", json=outra)
    assert resposta.status_code == 409
    assert resposta.json()["detail"]["erro"] == "horario_ocupado"


@pytest.mark.parametrize("mudanca", [
    {"servico": "tatuagem"}, {"barbeiro": "x' OR 1=1 --"}, {"dia": "amanhã"}, {"dia": "2026-12-25"}, {"inicio": -1}, {"inicio": 20}, {"inicio": "2"},
    {"inicio": 19}, {"chave": "curta"}, {"preco": 1}, {"tamanho": 1},
])
def test_recusa_pedido_invalido(cliente, pedido, mudanca):
    assert cliente.post("/api/reservas", json={**pedido, **mudanca}).status_code == 422
    assert cliente.get("/api/agenda").json()[TERCA]["davi"] == []


def test_cancelar(cliente, pedido):
    codigo = cliente.post("/api/reservas", json=pedido).json()["codigo"]
    assert cliente.post("/api/cancelamentos", json={"codigo": codigo}).status_code == 204
    assert cliente.get("/api/agenda").json()[TERCA]["davi"] == []
    assert cliente.post("/api/cancelamentos", json={"codigo": codigo}).status_code == 404


def test_cancelar_fora_do_prazo(cliente, pedido, relogio):
    codigo = cliente.post("/api/reservas", json=pedido).json()["codigo"]
    relogio.agora += timedelta(hours=18)  # terça, 9h; o corte é às 10h
    resposta = cliente.post("/api/cancelamentos", json={"codigo": codigo})
    assert (resposta.status_code, resposta.json()["detail"]["erro"]) == (409, "fora_do_prazo")


def test_limita_tentativas_de_adivinhar_codigo(cliente):
    respostas = [cliente.post("/api/cancelamentos", json={"codigo": "TES-AAAAAA"}).status_code for _ in range(12)]
    assert respostas[:10] == [404] * 10
    assert respostas[10:] == [429, 429]


def test_limita_reservas_por_visitante(cliente, pedido):
    for i in range(10):
        chave = f"{i:08d}-1111-4111-8111-111111111111"
        assert cliente.post("/api/reservas", json={**pedido, "inicio": i * 2 % 20, "chave": chave}).status_code in (201, 409)
    assert cliente.post("/api/reservas", json=pedido).status_code == 429


def test_atras_de_proxy_usa_o_ip_que_o_proxy_anotou(caminho, relogio):
    app = criar_app(Config(banco=caminho, demo=False, proxies=1), agora=relogio)
    with TestClient(app) as cliente:
        def tentar(cabecalho):
            return cliente.post("/api/cancelamentos", json={"codigo": "TES-AAAAAA"}, headers={"X-Forwarded-For": cabecalho}).status_code
        for i in range(10):
            assert tentar(f"6.6.6.{i}, 200.1.1.1") == 404  # o começo é inventado pelo visitante
        assert tentar("6.6.6.99, 200.1.1.1") == 429
        assert tentar("200.1.1.2") == 404


def test_cors_so_para_o_site(cliente):
    def permitido(origem):
        return cliente.get("/api/agenda", headers={"Origin": origem}).headers.get("access-control-allow-origin")
    assert permitido("https://taksz.github.io") == "https://taksz.github.io"
    assert permitido("https://malicioso.example") is None


def test_no_modo_demonstracao_o_dia_novo_tambem_ganha_agenda(caminho, relogio):
    app = criar_app(Config(banco=caminho, demo=True), agora=relogio)
    with TestClient(app) as cliente:
        assert any(cliente.get("/api/agenda").json()[TERCA].values())
        relogio.agora += timedelta(days=1)
        ultimo = list(cliente.get("/api/agenda").json().values())[-1]
        assert any(ultimo.values())
