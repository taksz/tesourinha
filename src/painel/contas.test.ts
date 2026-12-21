import { describe, expect, it } from 'vitest';
import { classeDaOcupacao, fraseDasFaltas, fraseDoPico, marcasDoEixo, porcento, reais, variacao } from './contas';

const pico = (trocas: Record<string, number | null>) =>
  Array.from({ length: 60 }, (_, i) => ({ dia_da_semana: Math.floor(i / 10), hora: 9 + (i % 10), ocupacao: 0.5 as number | null }))
    .map((p) => ({ ...p, ocupacao: `${p.dia_da_semana}-${p.hora}` in trocas ? trocas[`${p.dia_da_semana}-${p.hora}`] : p.ocupacao }));

describe('números em português', () => {
  it('reais, sem centavos quando não ajudam', () => {
    expect(reais(31900)).toBe('R$ 31.900');
    expect(reais(62.795, true)).toBe('R$ 62,80');
  });
  it('porcento', () => {
    expect(porcento(0.609)).toBe('61%');
    expect(porcento(0.0524, 1)).toBe('5,2%');
  });
});

describe('variacao', () => {
  it('compara em porcentagem', () => {
    expect(variacao({ valor: 120, antes: 100 })).toBe('+20%');
    expect(variacao({ valor: 80, antes: 100 })).toBe('−20%');
    expect(variacao({ valor: 100.2, antes: 100 })).toBe('igual');
  });
  it('taxas mudam em pontos, não em porcentagem', () => {
    expect(variacao({ valor: 0.61, antes: 0.54 }, 'pontos')).toBe('+7 pontos');
    expect(variacao({ valor: 0.052, antes: 0.062 }, 'pontos')).toBe('−1 ponto');
    expect(variacao({ valor: 0.052, antes: 0.053 }, 'pontos')).toBe('igual');
  });
  it('sem período anterior não inventa comparação', () => {
    expect(variacao({ valor: 100, antes: 0 })).toBeNull();
  });
});

describe('marcasDoEixo', () => {
  it.each([[1840, [0, 500, 1000, 1500, 2000]], [430, [0, 100, 200, 300, 400, 500]], [0, [0, 1]]])('até %i', (maximo, marcas) => {
    expect(marcasDoEixo(maximo)).toEqual(marcas);
  });
});

describe('frases do painel', () => {
  it('aponta a hora mais cheia e a mais vazia, sem contar dia fechado', () => {
    expect(fraseDoPico(pico({ '5-17': 0.92, '0-9': 0.21, '2-9': null }))).toEqual({
      titulo: 'Sábado às 17h é quando mais enche',
      texto: '92% das cadeiras ocupadas. O horário mais vazio é segunda às 9h, com 21%.',
    });
  });
  it('sem dado nenhum, fica neutra', () => {
    expect(fraseDoPico([]).titulo).toBe('Horários de pico');
  });
  it('só acusa um horário de faltas quando a diferença é clara', () => {
    const horas = (faltas: number[]) => faltas.map((f, i) => ({ hora: 9 + i, marcados: 100, faltas: f }));
    expect(fraseDasFaltas(horas([15, 5, 4, 4])).titulo).toBe('Às 9h, falta-se 2 vezes mais');
    expect(fraseDasFaltas(horas([5, 5, 6, 4])).titulo).toBe('Faltas espalhadas pelo dia');
    expect(fraseDasFaltas([{ hora: 9, marcados: 3, faltas: 2 }, { hora: 10, marcados: 100, faltas: 5 }]).titulo).toBe('Faltas espalhadas pelo dia');
  });
  it('separa a ocupação em cinco faixas', () => {
    expect([0, 0.19, 0.2, 0.5, 0.79, 0.8, 1].map(classeDaOcupacao)).toEqual([0, 0, 1, 2, 3, 4, 4]);
  });
});
