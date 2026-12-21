import { describe, expect, it } from 'vitest';
import { diaCurto, diaLongo, hojeEmBrasilia, numeroDoDia, proximosDias } from './calendario';

describe('hojeEmBrasilia', () => {
  it('usa o fuso de Brasília, não o do visitante', () => {
    expect(hojeEmBrasilia(new Date('2026-12-22T02:30:00Z'))).toBe('2026-12-21');
    expect(hojeEmBrasilia(new Date('2026-12-22T03:30:00Z'))).toBe('2026-12-22');
  });
});

describe('proximosDias', () => {
  it('começa amanhã e pula domingo, Natal e Ano-Novo', () => {
    expect(proximosDias('2026-12-23', 7)).toEqual(['2026-12-24', '2026-12-26', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-02']);
  });
});

describe('textos do dia', () => {
  it('escreve em português', () => {
    expect(diaCurto('2026-12-22')).toBe('ter');
    expect(diaLongo('2026-12-22')).toBe('terça-feira, 22 de dezembro');
    expect(numeroDoDia('2026-12-02')).toBe('2');
  });
});
