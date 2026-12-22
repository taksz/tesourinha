import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HorarioOcupado, type FonteAgenda } from './fonte';
import { criarFonteMista } from './fonteMista';
import type { Pedido } from './tipos';

const DIA = '2026-12-22';

function criarBase(duravel = true) {
  return {
    duravel,
    carregar: vi.fn(async () => ({ [DIA]: { davi: [{ inicio: 0, tamanho: 2 }], nando: [] } })),
    reservar: vi.fn(async (p: Pedido) => ({ ...p, codigo: 'TES-API111' })),
    cancelar: vi.fn(async () => undefined),
  } satisfies FonteAgenda;
}

const pedido = (resto: Partial<Pedido>): Pedido => ({ servico: 'degrade', barbeiro: 'davi', dia: DIA, inicio: 4, tamanho: 2, ...resto });

beforeEach(() => localStorage.clear());

describe('criarFonteMista', () => {
  it('manda para a base o que só usa barbeiro e serviço originais', async () => {
    const base = criarBase();
    const fonte = criarFonteMista({ base, barbeirosProprios: () => [] });
    expect((await fonte.reservar(pedido({}))).codigo).toBe('TES-API111');
    await fonte.cancelar('TES-API111');
    expect(base.cancelar).toHaveBeenCalledWith('TES-API111');
  });

  it('inclui os barbeiros próprios na agenda, sempre com a mesma ocupação', async () => {
    const fonte = criarFonteMista({ base: criarBase(), barbeirosProprios: () => ['p-leo'] });
    const primeira = await fonte.carregar([DIA]);
    expect(Object.keys(primeira[DIA] ?? {})).toEqual(['davi', 'nando', 'p-leo']);
    expect((await fonte.carregar([DIA]))[DIA]?.['p-leo']).toEqual(primeira[DIA]?.['p-leo']);
  });

  it('guarda no navegador a reserva de serviço próprio e ocupa o horário', async () => {
    const base = criarBase();
    const fonte = criarFonteMista({ base, barbeirosProprios: () => [] });
    const reserva = await fonte.reservar(pedido({ servico: 'p-platinado', barbeiro: 'nando' }));
    expect(reserva.codigo).toMatch(/^TES-[A-Z2-9]{6}$/);
    expect(base.reservar).not.toHaveBeenCalled();
    expect((await fonte.carregar([DIA]))[DIA]?.nando).toEqual([{ inicio: 4, tamanho: 2 }]);
    await expect(fonte.reservar(pedido({ servico: 'p-platinado', barbeiro: 'nando', inicio: 5 }))).rejects.toThrow(HorarioOcupado);
  });

  it('confere a ocupação da base antes de aceitar a reserva local', async () => {
    const fonte = criarFonteMista({ base: criarBase(), barbeirosProprios: () => [] });
    await expect(fonte.reservar(pedido({ servico: 'p-platinado', barbeiro: 'davi', inicio: 1 }))).rejects.toThrow(HorarioOcupado);
  });

  it('cancela a reserva local sem chamar a base', async () => {
    const base = criarBase();
    const fonte = criarFonteMista({ base, barbeirosProprios: () => ['p-leo'] });
    const livre = (await fonte.carregar([DIA]))[DIA]?.['p-leo'] ?? [];
    const inicio = [...Array(20).keys()].find((b) => livre.every((f) => b < f.inicio || b >= f.inicio + f.tamanho)) ?? 0;
    const { codigo } = await fonte.reservar(pedido({ barbeiro: 'p-leo', inicio, tamanho: 1 }));
    await fonte.cancelar(codigo);
    expect(base.cancelar).not.toHaveBeenCalled();
  });

  it('com base durável, a reserva local sobrevive a recarregar a página', async () => {
    const primeira = criarFonteMista({ base: criarBase(), barbeirosProprios: () => [] });
    await primeira.reservar(pedido({ servico: 'p-platinado', barbeiro: 'nando' }));
    const depois = criarFonteMista({ base: criarBase(), barbeirosProprios: () => [] });
    expect((await depois.carregar([DIA]))[DIA]?.nando).toEqual([{ inicio: 4, tamanho: 2 }]);
  });

  it('com base simulada, não guarda nada', async () => {
    const primeira = criarFonteMista({ base: criarBase(false), barbeirosProprios: () => [] });
    await primeira.reservar(pedido({ servico: 'p-platinado', barbeiro: 'nando' }));
    expect(localStorage.length).toBe(0);
  });
});
