import { describe, expect, it } from 'vitest';
import { CodigoDesconhecido, criarFonteSimulada, HorarioOcupado } from './fonte';
import { vagasDoDia } from './horarios';
import type { Pedido } from './tipos';

const DIA = '2026-12-22';
const BARBEIROS = ['davi', 'nando', 'rafa'];
const nova = () => criarFonteSimulada({ barbeiros: BARBEIROS, atraso: 0 });

async function pedidoLivre(fonte: ReturnType<typeof nova>, tamanho = 2): Promise<Pedido> {
  const vaga = vagasDoDia((await fonte.carregar([DIA]))[DIA], null, tamanho)[0];
  if (!vaga) throw new Error('o dia de teste precisa ter vaga');
  return { ...vaga, dia: DIA, tamanho, servico: 'degrade' };
}

describe('fonte simulada', () => {
  it('gera sempre a mesma agenda para o mesmo dia', async () => {
    expect(await nova().carregar([DIA])).toEqual(await nova().carregar([DIA]));
  });

  it('reserva o horário e devolve um código', async () => {
    const fonte = nova(), pedido = await pedidoLivre(fonte);
    const reserva = await fonte.reservar(pedido);
    expect(reserva).toMatchObject(pedido);
    expect(reserva.codigo).toMatch(/^TES-[A-Z2-9]{6}$/);
    const depois = vagasDoDia((await fonte.carregar([DIA]))[DIA], pedido.barbeiro, 1).map((v) => v.inicio);
    expect(depois).not.toContain(pedido.inicio);
    expect(depois).not.toContain(pedido.inicio + 1);
  });

  it('impede marcação dupla, mesmo com pedidos ao mesmo tempo', async () => {
    const fonte = nova(), pedido = await pedidoLivre(fonte);
    const resultados = await Promise.allSettled([fonte.reservar(pedido), fonte.reservar(pedido)]);
    expect(resultados.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
  });

  it('recusa quando só uma parte do horário está ocupada', async () => {
    const fonte = nova(), pedido = await pedidoLivre(fonte);
    await fonte.reservar(pedido);
    await expect(fonte.reservar({ ...pedido, inicio: pedido.inicio + 1, tamanho: 1 })).rejects.toBeInstanceOf(HorarioOcupado);
  });

  it('recusa horário depois do fechamento', async () => {
    await expect(nova().reservar({ servico: 'degrade', barbeiro: 'davi', dia: DIA, inicio: 19, tamanho: 2 })).rejects.toBeInstanceOf(HorarioOcupado);
  });

  it('cancelar devolve o horário à agenda', async () => {
    const fonte = nova(), antes = await fonte.carregar([DIA]);
    const { codigo } = await fonte.reservar(await pedidoLivre(fonte));
    await fonte.cancelar(codigo);
    expect(await fonte.carregar([DIA])).toEqual(antes);
  });

  it('recusa código que não existe', async () => {
    await expect(nova().cancelar('TES-AAAAAA')).rejects.toBeInstanceOf(CodigoDesconhecido);
  });
});
