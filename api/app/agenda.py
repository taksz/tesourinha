"""
Camada de dados da agenda em SQLite.

Cada reserva (ou bloqueio) ocupa um ou mais blocos de 30 minutos na tabela `blocos_ocupados`,
que tem chave única por barbeiro, dia e bloco. Assim, quem impede a marcação dupla é o banco,
mesmo com dois pedidos no mesmo instante.

Cada função recebe a conexão, o que facilita testar com um banco temporário.
"""

from __future__ import annotations

import secrets
import sqlite3
from collections.abc import Iterable, Iterator
from contextlib import contextmanager
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import NamedTuple

from .calendario import BLOCOS_DO_DIA, bloco_da_hora, hora_do_bloco, proximos_dias
from .catalogo import BARBEIROS, SERVICOS

# Sem 0, 1, I e O, que se confundem ao ditar o código
LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
TAMANHO_DO_CODIGO = 6
PRAZO_DE_CANCELAMENTO = timedelta(hours=2)

TABELAS = """
CREATE TABLE IF NOT EXISTS reservas (
    id INTEGER PRIMARY KEY,
    codigo TEXT NOT NULL UNIQUE,
    chave TEXT UNIQUE,
    servico TEXT NOT NULL,
    barbeiro TEXT NOT NULL,
    dia TEXT NOT NULL,
    inicio INTEGER NOT NULL,
    tamanho INTEGER NOT NULL,
    preco INTEGER NOT NULL,
    situacao TEXT NOT NULL DEFAULT 'marcada' CHECK (situacao IN ('marcada', 'atendida', 'faltou', 'cancelada')),
    simulada INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_reservas_dia ON reservas (dia);
CREATE INDEX IF NOT EXISTS idx_reservas_situacao ON reservas (situacao, dia);

CREATE TABLE IF NOT EXISTS bloqueios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    barbeiro TEXT NOT NULL,
    dia TEXT NOT NULL,
    inicio INTEGER NOT NULL,
    tamanho INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS blocos_ocupados (
    barbeiro TEXT NOT NULL,
    dia TEXT NOT NULL,
    bloco INTEGER NOT NULL CHECK (bloco BETWEEN 0 AND 19),
    reserva_id INTEGER REFERENCES reservas (id) ON DELETE CASCADE,
    bloqueio_id INTEGER REFERENCES bloqueios (id) ON DELETE CASCADE,
    PRIMARY KEY (barbeiro, dia, bloco),
    CHECK ((reserva_id IS NULL) <> (bloqueio_id IS NULL))
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS dias_simulados (dia TEXT PRIMARY KEY) WITHOUT ROWID;
"""


class ErroDaAgenda(Exception):
    """Recusa com motivo que pode ser mostrado a quem está marcando."""

    codigo = "erro"
    mensagem = "Não deu para concluir."

    def __init__(self) -> None:
        super().__init__(self.mensagem)


class HorarioOcupado(ErroDaAgenda):
    codigo, mensagem = "horario_ocupado", "Esse horário já foi marcado."


class DiaIndisponivel(ErroDaAgenda):
    codigo, mensagem = "dia_indisponivel", "A barbearia não atende nesse dia."


class ForaDoExpediente(ErroDaAgenda):
    codigo, mensagem = "fora_do_expediente", "O serviço terminaria depois das 19h."


class CodigoDesconhecido(ErroDaAgenda):
    codigo, mensagem = "codigo_desconhecido", "Código não encontrado."


class BloqueioDesconhecido(ErroDaAgenda):
    codigo, mensagem = "bloqueio_desconhecido", "Esse bloqueio não existe mais."


class ForaDoPrazo(ErroDaAgenda):
    codigo, mensagem = "fora_do_prazo", "Só dá para cancelar até 2 horas antes."


class Pedido(NamedTuple):
    servico: str
    barbeiro: str
    dia: date
    inicio: int
    chave: str | None = None  # repetir o pedido com a mesma chave não cria outra reserva


def conectar(caminho: str | Path) -> sqlite3.Connection:
    # Autocommit: as transações são abertas de forma explícita em `transacao`.
    # A conexão nasce e morre em um pedido, mas o FastAPI pode trocar a thread no caminho.
    conn = sqlite3.connect(caminho, timeout=5, isolation_level=None, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def criar_tabelas(conn: sqlite3.Connection) -> None:
    conn.execute("PRAGMA journal_mode = WAL")
    conn.executescript(TABELAS)


@contextmanager
def transacao(conn: sqlite3.Connection) -> Iterator[None]:
    """Tudo ou nada. IMMEDIATE já reserva a escrita, então a leitura feita aqui dentro não envelhece."""
    conn.execute("BEGIN IMMEDIATE")
    try:
        yield
    except BaseException:
        conn.execute("ROLLBACK")
        raise
    conn.execute("COMMIT")


def _gerar_codigo() -> str:
    return "TES-" + "".join(secrets.choice(LETRAS) for _ in range(TAMANHO_DO_CODIGO))


def _ocupar(conn: sqlite3.Connection, barbeiro: str, dia: date, inicio: int, tamanho: int, *, reserva_id: int | None = None, bloqueio_id: int | None = None) -> None:
    try:
        conn.executemany(
            "INSERT INTO blocos_ocupados (barbeiro, dia, bloco, reserva_id, bloqueio_id) VALUES (?, ?, ?, ?, ?)",
            [(barbeiro, dia.isoformat(), inicio + i, reserva_id, bloqueio_id) for i in range(tamanho)],
        )
    except sqlite3.IntegrityError as erro:
        raise HorarioOcupado from erro


def _conferir_expediente(dia: date, inicio: int, tamanho: int, agora: datetime) -> None:
    if dia not in proximos_dias(agora.date()):
        raise DiaIndisponivel
    if inicio < 0 or inicio + tamanho > BLOCOS_DO_DIA:
        raise ForaDoExpediente


def inserir(conn: sqlite3.Connection, pedido: Pedido, *, simulada: bool = False, situacao: str = "marcada") -> int:
    """Grava a reserva e ocupa os blocos. Precisa estar dentro de uma transação."""
    servico = SERVICOS[pedido.servico]
    reserva_id = conn.execute(
        "INSERT INTO reservas (codigo, chave, servico, barbeiro, dia, inicio, tamanho, preco, simulada, situacao) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (_gerar_codigo(), pedido.chave, pedido.servico, pedido.barbeiro, pedido.dia.isoformat(), pedido.inicio, servico.blocos, servico.preco, simulada, situacao),
    ).lastrowid
    assert reserva_id is not None
    if situacao != "cancelada":
        _ocupar(conn, pedido.barbeiro, pedido.dia, pedido.inicio, servico.blocos, reserva_id=reserva_id)
    return reserva_id


def reservar(conn: sqlite3.Connection, pedido: Pedido, agora: datetime) -> sqlite3.Row:
    _conferir_expediente(pedido.dia, pedido.inicio, SERVICOS[pedido.servico].blocos, agora)
    with transacao(conn):
        anterior = conn.execute("SELECT * FROM reservas WHERE chave = ?", (pedido.chave,)).fetchone() if pedido.chave else None
        if anterior is not None:
            igual = tuple(anterior[campo] for campo in ("servico", "barbeiro", "dia", "inicio")) == (pedido.servico, pedido.barbeiro, pedido.dia.isoformat(), pedido.inicio)
            if igual and anterior["situacao"] == "marcada":
                return anterior
            raise HorarioOcupado
        return conn.execute("SELECT * FROM reservas WHERE id = ?", (inserir(conn, pedido),)).fetchone()


def cancelar(conn: sqlite3.Connection, codigo: str, agora: datetime) -> None:
    """Libera o horário. A reserva continua no histórico, como cancelada."""
    with transacao(conn):
        reserva = conn.execute("SELECT * FROM reservas WHERE codigo = ? AND situacao = 'marcada'", (codigo,)).fetchone()
        if reserva is None:
            raise CodigoDesconhecido
        if agora > hora_do_bloco(date.fromisoformat(reserva["dia"]), reserva["inicio"]) - PRAZO_DE_CANCELAMENTO:
            raise ForaDoPrazo
        conn.execute("UPDATE reservas SET situacao = 'cancelada' WHERE id = ?", (reserva["id"],))
        conn.execute("DELETE FROM blocos_ocupados WHERE reserva_id = ?", (reserva["id"],))


def bloquear(conn: sqlite3.Connection, barbeiro: str, dia: date, inicio: int, tamanho: int, agora: datetime) -> int:
    """Tira um trecho da agenda, para almoço ou folga."""
    _conferir_expediente(dia, inicio, tamanho, agora)
    with transacao(conn):
        bloqueio_id = conn.execute("INSERT INTO bloqueios (barbeiro, dia, inicio, tamanho) VALUES (?, ?, ?, ?)", (barbeiro, dia.isoformat(), inicio, tamanho)).lastrowid
        assert bloqueio_id is not None
        _ocupar(conn, barbeiro, dia, inicio, tamanho, bloqueio_id=bloqueio_id)
        return bloqueio_id


def liberar(conn: sqlite3.Connection, bloqueio_id: int) -> None:
    with transacao(conn):
        if conn.execute("DELETE FROM bloqueios WHERE id = ?", (bloqueio_id,)).rowcount == 0:
            raise BloqueioDesconhecido


def fechar_passados(conn: sqlite3.Connection, agora: datetime) -> None:
    """O que já terminou e continua marcado conta como atendido."""
    terminou = "situacao = 'marcada' AND (dia < :hoje OR (dia = :hoje AND inicio + tamanho <= :bloco))"
    quando = {"hoje": agora.date().isoformat(), "bloco": bloco_da_hora(agora)}
    if conn.execute(f"SELECT 1 FROM reservas WHERE {terminou} LIMIT 1", quando).fetchone():
        with transacao(conn):
            conn.execute(f"UPDATE reservas SET situacao = 'atendida' WHERE {terminou}", quando)


def ocupacao(conn: sqlite3.Connection, dias: Iterable[date]) -> dict[str, dict[str, list[dict[str, int]]]]:
    """Trechos ocupados por dia e barbeiro. Só horários: nada sobre quem marcou."""
    agenda: dict[str, dict[str, list[dict[str, int]]]] = {dia.isoformat(): {b: [] for b in BARBEIROS} for dia in dias}
    marcas = ", ".join("?" * len(agenda))
    consulta = f"""
        SELECT dia, barbeiro, inicio, tamanho FROM reservas WHERE dia IN ({marcas}) AND situacao <> 'cancelada'
        UNION ALL
        SELECT dia, barbeiro, inicio, tamanho FROM bloqueios WHERE dia IN ({marcas})
        ORDER BY dia, inicio
    """
    for linha in conn.execute(consulta, [*agenda, *agenda]):
        agenda[linha["dia"]][linha["barbeiro"]].append({"inicio": linha["inicio"], "tamanho": linha["tamanho"]})
    return agenda


def agenda_do_dia(conn: sqlite3.Connection, dia: date) -> dict[str, list[dict[str, int | str]]]:
    """Atendimentos e bloqueios de um dia, para o painel. O código da reserva fica de fora."""
    por_barbeiro: dict[str, list[dict[str, int | str]]] = {b: [] for b in BARBEIROS}
    consulta = """
        SELECT 'reserva' AS tipo, barbeiro, inicio, tamanho, servico, situacao, NULL AS id FROM reservas WHERE dia = :dia AND situacao <> 'cancelada'
        UNION ALL
        SELECT 'bloqueio', barbeiro, inicio, tamanho, NULL, NULL, id FROM bloqueios WHERE dia = :dia
        ORDER BY inicio
    """
    for linha in conn.execute(consulta, {"dia": dia.isoformat()}):
        por_barbeiro[linha["barbeiro"]].append({campo: linha[campo] for campo in linha.keys() if campo != "barbeiro" and linha[campo] is not None})
    return por_barbeiro
