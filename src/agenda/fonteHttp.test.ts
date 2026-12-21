import { describe, expect, it, vi } from 'vitest';
import { CodigoDesconhecido, HorarioOcupado, RecusaDaAgenda } from './fonte';
import { criarFonteHttp } from './fonteHttp';

const PEDIDO = { servico: 'degrade', barbeiro: 'davi', dia: '2026-12-22', inicio: 2, tamanho: 2 };
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
const recusa = (status: number, erro: string, mensagem = 'motivo') => json({ detail: { erro, mensagem } }, status);

function montar(...respostas: (Response | Error)[]) {
  const buscar = vi.fn<typeof fetch>();
  for (const r of respostas) {
    if (r instanceof Error) buscar.mockRejectedValueOnce(r);
    else buscar.mockResolvedValueOnce(r);
  }
  const corpo = (chamada: number) => JSON.parse(String(buscar.mock.calls[chamada][1]?.body));
  return { fonte: criarFonteHttp('https://api.teste', buscar), buscar, corpo };
}

describe('fonte HTTP', () => {
  it('carrega a agenda', async () => {
    const agenda = { '2026-12-22': { davi: [{ inicio: 2, tamanho: 2 }] } };
    const { fonte, buscar } = montar(json(agenda));
    expect(await fonte.carregar([])).toEqual(agenda);
    expect(buscar.mock.calls[0][0]).toBe('https://api.teste/api/agenda');
  });

  it('manda só o que a API precisa, sem preço nem duração', async () => {
    const { fonte, corpo } = montar(json({ ...PEDIDO, codigo: 'TES-ABCDEF' }, 201));
    expect((await fonte.reservar(PEDIDO)).codigo).toBe('TES-ABCDEF');
    expect(corpo(0)).toEqual({ servico: 'degrade', barbeiro: 'davi', dia: '2026-12-22', inicio: 2, chave: expect.stringMatching(/^[0-9a-f-]{36}$/) });
  });

  it('se a rede cair, repete com a mesma chave; depois de confirmar, usa outra', async () => {
    const { fonte, corpo } = montar(new TypeError('sem rede'), json({ ...PEDIDO, codigo: 'TES-ABCDEF' }, 201), json({ ...PEDIDO, codigo: 'TES-GHJKLM' }, 201));
    await expect(fonte.reservar(PEDIDO)).rejects.toThrow('sem rede');
    await fonte.reservar(PEDIDO);
    await fonte.reservar(PEDIDO);
    expect(corpo(1).chave).toBe(corpo(0).chave);
    expect(corpo(2).chave).not.toBe(corpo(1).chave);
  });

  it('traduz as recusas da API', async () => {
    const { fonte } = montar(recusa(409, 'horario_ocupado'), recusa(404, 'codigo_desconhecido'), recusa(409, 'fora_do_prazo', 'Só dá para cancelar até 2 horas antes.'));
    await expect(fonte.reservar(PEDIDO)).rejects.toBeInstanceOf(HorarioOcupado);
    await expect(fonte.cancelar('TES-ABCDEF')).rejects.toBeInstanceOf(CodigoDesconhecido);
    const prazo = await fonte.cancelar('TES-ABCDEF').catch((e: unknown) => e);
    expect(prazo).toBeInstanceOf(RecusaDaAgenda);
    expect((prazo as Error).message).toBe('Só dá para cancelar até 2 horas antes.');
  });

  it('erro sem explicação vira falha comum', async () => {
    const { fonte } = montar(new Response('<html>502</html>', { status: 502 }), json({ detail: [{ msg: 'campo' }] }, 422));
    for (let i = 0; i < 2; i++) expect(await fonte.carregar([]).catch((e: unknown) => e)).not.toBeInstanceOf(RecusaDaAgenda);
  });

  it('cancela mandando o código no corpo, não no endereço', async () => {
    const { fonte, buscar, corpo } = montar(new Response(null, { status: 204 }));
    await fonte.cancelar('TES-ABCDEF');
    expect(buscar.mock.calls[0][0]).toBe('https://api.teste/api/cancelamentos');
    expect(corpo(0)).toEqual({ codigo: 'TES-ABCDEF' });
  });
});
