import { describe, expect, it } from 'vitest';
import { compararPlano } from './plano';

const CORTE = { avulso: 70, mensal: 120 };

describe('compararPlano', () => {
  it('uma visita: pagar por visita sai mais barato', () => {
    expect(compararPlano(1, CORTE)).toEqual({ avulso: 70, mensal: 120, melhor: 'avulso', diferenca: 50 });
  });
  it('duas visitas: o plano sai mais barato', () => {
    expect(compararPlano(2, CORTE)).toEqual({ avulso: 140, mensal: 120, melhor: 'mensal', diferenca: 20 });
  });
  it('valores iguais: não há vantagem', () => {
    expect(compararPlano(2, { avulso: 60, mensal: 120 }).melhor).toBe('igual');
  });
});
