import { beforeEach, describe, expect, it, vi } from 'vitest';
import { guardarReservas, lerReservas } from './guardadas';

const reserva = (dia: string, codigo = 'TES-ABCDEF') => ({ servico: 'degrade', barbeiro: 'davi', dia, inicio: 2, tamanho: 2, codigo });

describe('reservas guardadas no navegador', () => {
  beforeEach(() => localStorage.clear());

  it('voltam depois de recarregar, sem as que já passaram', () => {
    guardarReservas([reserva('2026-12-20', 'TES-VELHAA'), reserva('2026-12-22')]);
    expect(lerReservas('2026-12-21')).toEqual([reserva('2026-12-22')]);
  });

  it('ignora conteúdo estragado', () => {
    for (const ruim of ['{', '"texto"', '[1, null, {"codigo": 5}]']) {
      localStorage.setItem('tesourinha:reservas', ruim);
      expect(lerReservas('2026-12-21')).toEqual([]);
    }
  });

  it('não quebra se o armazenamento estiver bloqueado', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado'); });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado'); });
    expect(() => guardarReservas([reserva('2026-12-22')])).not.toThrow();
    expect(lerReservas('2026-12-21')).toEqual([]);
  });
});
