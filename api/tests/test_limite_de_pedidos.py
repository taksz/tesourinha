from app.protecao import Limite


def test_bloqueia_depois_do_maximo_e_libera_com_o_tempo():
    limite = Limite(maximo=3, janela=60)
    assert [limite.permitir("a", agora=t) for t in (0, 1, 2, 3)] == [True, True, True, False]
    assert limite.permitir("b", agora=3), "um visitante não gasta o limite do outro"
    assert limite.permitir("a", agora=61)


def test_nao_guarda_visitantes_para_sempre():
    limite = Limite(maximo=3, janela=60, maximo_de_chaves=100)
    for i in range(1000):
        limite.permitir(str(i), agora=i)
    assert len(limite) <= 100
