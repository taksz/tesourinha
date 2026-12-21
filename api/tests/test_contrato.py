"""O site e a API têm cada um a sua cópia do catálogo e do calendário: as duas precisam bater."""

import re
from pathlib import Path

from app.calendario import DIAS_ABERTOS, FERIADOS
from app.catalogo import BARBEIROS, SERVICOS

SITE = Path(__file__).resolve().parents[2] / "src"
DADOS = SITE / "dados"


def test_servicos_iguais_aos_do_site():
    texto = (DADOS / "servicos.ts").read_text(encoding="utf-8")
    do_site = {i: (int(minutos), int(preco)) for i, minutos, preco in re.findall(r"id: '([\w-]+)'.*?minutos: (\d+), preco: (\d+)", texto)}
    assert do_site == {i: (s.minutos, s.preco) for i, s in SERVICOS.items()}


def test_barbeiros_iguais_aos_do_site():
    texto = (DADOS / "barbeiros.ts").read_text(encoding="utf-8")
    assert tuple(re.findall(r"id: '([\w-]+)'", texto)) == BARBEIROS


def test_calendario_igual_ao_do_site():
    feriados = re.findall(r"'(\d\d)-(\d\d)'", (SITE / "agenda" / "calendario.ts").read_text(encoding="utf-8"))
    assert {(int(mes), int(dia)) for mes, dia in feriados} == FERIADOS
    provedor = (SITE / "agenda" / "AgendaProvider.tsx").read_text(encoding="utf-8")
    assert f"DIAS_A_MOSTRAR = {DIAS_ABERTOS};" in provedor
