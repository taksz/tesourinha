import { describe, expect, it } from 'vitest';
import { BLOCOS_DO_DIA, blocos, formatarHora, porTurno, primeiraVaga, vagasDoDia } from './horarios';
import type { Ocupacao } from './tipos';

const DIA = '2026-12-22';
const livre = { davi: [], nando: [], rafa: [] };
const cheio = [{ inicio: 0, tamanho: BLOCOS_DO_DIA }];

describe('formatarHora', () => {
  it.each([[0, '9h'], [1, '9h30'], [6, '12h'], [19, '18h30'], [20, '19h']])('bloco %i vira %s', (bloco, texto) => {
    expect(formatarHora(bloco)).toBe(texto);
  });
});

describe('vagasDoDia com permitidos', () => {
  it('só oferece barbeiros que fazem o serviço', () => {
    const vagas = vagasDoDia(livre, null, 1, ['nando']);
    expect(new Set(vagas.map((v) => v.barbeiro))).toEqual(new Set(['nando']));
  });

  it('sem ninguém permitido, não há vaga', () => {
    expect(vagasDoDia(livre, null, 1, [])).toEqual([]);
    expect(primeiraVaga({ [DIA]: livre }, [DIA], 'davi', 1, ['nando'])).toBeNull();
  });
});

describe('blocos', () => {
  it('arredonda a duração para cima, em blocos de 30 minutos', () => {
    expect([30, 45, 60, 90].map(blocos)).toEqual([1, 2, 2, 3]);
  });
});

describe('vagasDoDia', () => {
  it('não oferece um intervalo menor que o serviço', () => {
    const dia = { davi: [{ inicio: 0, tamanho: 4 }, { inicio: 5, tamanho: 15 }] };
    expect(vagasDoDia(dia, 'davi', 1)).toEqual([{ inicio: 4, barbeiro: 'davi' }]);
    expect(vagasDoDia(dia, 'davi', 2)).toEqual([]);
  });

  it('aceita começar quando outro termina e terminar quando outro começa', () => {
    const dia = { davi: [{ inicio: 0, tamanho: 2 }, { inicio: 4, tamanho: 16 }] };
    expect(vagasDoDia(dia, 'davi', 2).map((v) => v.inicio)).toEqual([2]);
  });

  it('não passa do fechamento', () => {
    expect(vagasDoDia(livre, 'davi', 3).at(-1)?.inicio).toBe(BLOCOS_DO_DIA - 3);
  });

  it('com qualquer barbeiro, cada horário aparece uma vez, com o primeiro que pode', () => {
    const dia = { davi: [{ inicio: 0, tamanho: 2 }], nando: [], rafa: [] };
    const vagas = vagasDoDia(dia, null, 1);
    expect(vagas).toHaveLength(BLOCOS_DO_DIA);
    expect(vagas.slice(0, 3).map((v) => v.barbeiro)).toEqual(['nando', 'nando', 'davi']);
  });

  it('devolve lista vazia para dia ou barbeiro desconhecido', () => {
    expect(vagasDoDia(undefined, null, 1)).toEqual([]);
    expect(vagasDoDia(livre, 'outro', 1)).toEqual([]);
  });
});

describe('primeiraVaga', () => {
  it('pula os dias cheios', () => {
    const ocupacao: Ocupacao = { [DIA]: { davi: cheio }, '2026-12-23': { davi: [{ inicio: 0, tamanho: 3 }] } };
    expect(primeiraVaga(ocupacao, [DIA, '2026-12-23'], 'davi', 2)).toEqual({ dia: '2026-12-23', inicio: 3, barbeiro: 'davi' });
  });

  it('devolve null quando não há vaga em nenhum dia', () => {
    expect(primeiraVaga({ [DIA]: { davi: cheio } }, [DIA], null, 1)).toBeNull();
  });
});

describe('porTurno', () => {
  it('separa manhã, tarde e noite e omite turno vazio', () => {
    const vagas = [0, 5, 6, 17].map((inicio) => ({ inicio, barbeiro: 'davi' }));
    expect(porTurno(vagas).map((t) => [t.nome, t.vagas.map((v) => v.inicio)])).toEqual([['Manhã', [0, 5]], ['Tarde', [6, 17]]]);
    expect(porTurno([{ inicio: 18, barbeiro: 'davi' }]).map((t) => t.nome)).toEqual(['Noite']);
  });
});
