from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from app.agenda import conectar, criar_tabelas
from app.calendario import BRASILIA
from app.main import Config, criar_app

SEGUNDA = datetime(2026, 12, 21, 15, 0, tzinfo=BRASILIA)
TERCA = "2026-12-22"


class Relogio:
    """Relógio que o teste pode adiantar."""

    def __init__(self) -> None:
        self.agora = SEGUNDA

    def __call__(self) -> datetime:
        return self.agora


@pytest.fixture
def relogio():
    return Relogio()


@pytest.fixture
def caminho(tmp_path):
    return tmp_path / "teste.db"


@pytest.fixture
def conn(caminho):
    conexao = conectar(caminho)
    criar_tabelas(conexao)
    yield conexao
    conexao.close()


@pytest.fixture
def cliente(caminho, relogio):
    app = criar_app(Config(banco=caminho, demo=False), agora=relogio)
    with TestClient(app) as c:
        yield c


@pytest.fixture
def pedido():
    return {"servico": "degrade", "barbeiro": "davi", "dia": TERCA, "inicio": 2, "chave": "7a0f3c52-5a0e-4f6e-9b1c-0d8f2f1f6a01"}
