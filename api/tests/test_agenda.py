from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from uuid import uuid4

import pytest

from app.agenda import (CodigoDesconhecido, DiaIndisponivel, ForaDoExpediente, ForaDoPrazo, HorarioOcupado, Pedido,
                        cancelar, conectar, ocupacao, reservar)
from tests.conftest import SEGUNDA

DIA = date(2026, 12, 22)


def fazer(servico="degrade", barbeiro="davi", dia=DIA, inicio=2, chave=None):
    return Pedido(servico=servico, barbeiro=barbeiro, dia=dia, inicio=inicio, chave=chave or str(uuid4()))


def test_reserva_ocupa_o_tempo_do_servico(conn):
    reserva = reservar(conn, fazer("corte-barba"), SEGUNDA)
    assert (reserva["tamanho"], reserva["preco"]) == (3, 105)
    assert ocupacao(conn, [DIA])["2026-12-22"]["davi"] == [{"inicio": 2, "tamanho": 3}]


def test_todo_barbeiro_aparece_mesmo_sem_reserva(conn):
    assert ocupacao(conn, [DIA]) == {"2026-12-22": {"davi": [], "nando": [], "rafa": []}}


@pytest.mark.parametrize("inicio", [1, 2, 3])
def test_nao_deixa_encostar_em_cima_de_outro(conn, inicio):
    reservar(conn, fazer(inicio=2), SEGUNDA)  # ocupa os blocos 2 e 3
    with pytest.raises(HorarioOcupado):
        reservar(conn, fazer(inicio=inicio), SEGUNDA)
    assert conn.execute("SELECT COUNT(*) FROM reservas").fetchone()[0] == 1, "a tentativa recusada não pode deixar rastro"


def test_um_termina_quando_o_outro_comeca(conn):
    for inicio in (0, 2, 4):
        reservar(conn, fazer(inicio=inicio), SEGUNDA)
    assert [f["inicio"] for f in ocupacao(conn, [DIA])["2026-12-22"]["davi"]] == [0, 2, 4]


def test_barbeiros_diferentes_no_mesmo_horario(conn):
    reservar(conn, fazer(barbeiro="davi"), SEGUNDA)
    reservar(conn, fazer(barbeiro="nando"), SEGUNDA)


def test_oito_pessoas_no_mesmo_horario_so_uma_consegue(conn, caminho):
    def tentar(_):
        propria = conectar(caminho)
        try:
            reservar(propria, fazer(), SEGUNDA)
            return "marcou"
        except HorarioOcupado:
            return "ocupado"
        finally:
            propria.close()

    with ThreadPoolExecutor(8) as grupo:
        assert sorted(grupo.map(tentar, range(8))) == ["marcou"] + ["ocupado"] * 7


def test_repetir_o_mesmo_pedido_devolve_a_mesma_reserva(conn):
    pedido = fazer()
    assert reservar(conn, pedido, SEGUNDA)["codigo"] == reservar(conn, pedido, SEGUNDA)["codigo"]
    assert conn.execute("SELECT COUNT(*) FROM reservas").fetchone()[0] == 1


def test_a_mesma_chave_nao_serve_para_outro_pedido(conn):
    chave = str(uuid4())
    reservar(conn, fazer(chave=chave), SEGUNDA)
    with pytest.raises(HorarioOcupado):
        reservar(conn, fazer(inicio=8, chave=chave), SEGUNDA)


def test_nao_passa_do_fechamento(conn):
    reservar(conn, fazer(inicio=18), SEGUNDA)
    with pytest.raises(ForaDoExpediente):
        reservar(conn, fazer("corte-barba", inicio=18, barbeiro="rafa"), SEGUNDA)


@pytest.mark.parametrize("dia", [date(2026, 12, 21), date(2026, 12, 20), date(2026, 12, 25), date(2026, 12, 27), date(2027, 3, 1)])
def test_so_aceita_os_proximos_dias_de_atendimento(conn, dia):
    with pytest.raises(DiaIndisponivel):
        reservar(conn, fazer(dia=dia), SEGUNDA)


def test_cancelar_libera_o_horario_e_guarda_o_historico(conn):
    codigo = reservar(conn, fazer(), SEGUNDA)["codigo"]
    cancelar(conn, codigo, SEGUNDA)
    assert ocupacao(conn, [DIA])["2026-12-22"]["davi"] == []
    assert conn.execute("SELECT situacao FROM reservas").fetchone()[0] == "cancelada"
    reservar(conn, fazer(), SEGUNDA)


def test_cancelar_duas_vezes_ou_codigo_errado(conn):
    codigo = reservar(conn, fazer(), SEGUNDA)["codigo"]
    cancelar(conn, codigo, SEGUNDA)
    for errado in (codigo, "TES-AAAAAA"):
        with pytest.raises(CodigoDesconhecido):
            cancelar(conn, errado, SEGUNDA)


def test_prazo_de_cancelamento_e_de_duas_horas(conn):
    codigo = reservar(conn, fazer(inicio=8), SEGUNDA)["codigo"]  # terça, 13h
    onze_horas = SEGUNDA.replace(day=22, hour=11)
    with pytest.raises(ForaDoPrazo):
        cancelar(conn, codigo, onze_horas + timedelta(minutes=1))
    cancelar(conn, codigo, onze_horas)


def test_chave_de_reserva_cancelada_nao_marca_de_novo(conn):
    pedido = fazer()
    cancelar(conn, reservar(conn, pedido, SEGUNDA)["codigo"], SEGUNDA)
    with pytest.raises(HorarioOcupado):
        reservar(conn, pedido, SEGUNDA)
    assert ocupacao(conn, [DIA])["2026-12-22"]["davi"] == []
