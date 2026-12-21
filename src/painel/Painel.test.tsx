import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { HorarioOcupado } from '../agenda/fonte';
import type { DadosDoPainel, FonteDoPainel, ItemDoDia } from './dados';
import { Painel } from './Painel';

const par = (valor: number, antes: number) => ({ valor, antes });
const DADOS: DadosDoPainel = {
  periodo: { de: '2026-11-23', ate: '2026-12-20', dias_abertos: 24 },
  resumo: { faturamento: par(31900, 25960), atendimentos: par(508, 425), ticket: par(62.795, 61.08), ocupacao: par(0.609, 0.542), faltas: par(0.052, 0.053), perdido_com_faltas: 1845 },
  por_dia: [{ dia: '2026-12-18', atendimentos: 25, faturamento: 1790, media: 1410 }, { dia: '2026-12-19', atendimentos: 28, faturamento: 1840, media: 1476 }],
  pico: Array.from({ length: 60 }, (_, i) => ({ dia_da_semana: Math.floor(i / 10), hora: 9 + (i % 10), ocupacao: i === 58 ? 0.92 : 0.5 })),
  servicos: [{ servico: 'corte-barba', atendimentos: 110, faturamento: 11550 }, { servico: 'social', atendimentos: 120, faturamento: 6000 }],
  barbeiros: [{ barbeiro: 'davi', atendimentos: 170, faturamento: 10700, ocupacao: 0.62, faltas: 0.045 }],
  faltas_por_hora: Array.from({ length: 10 }, (_, i) => ({ hora: 9 + i, marcados: 50, faltas: i === 0 ? 8 : 2 })),
  dias_da_agenda: ['2026-12-21', '2026-12-22'],
};

function fonteFalsa(trocas: Partial<FonteDoPainel> = {}): FonteDoPainel {
  const agenda: Record<string, ItemDoDia[]> = { davi: [{ tipo: 'reserva', inicio: 0, tamanho: 2, servico: 'degrade', situacao: 'marcada' }], nando: [], rafa: [] };
  return {
    painel: vi.fn(async () => DADOS),
    dia: async () => structuredClone(agenda),
    bloquear: async ({ barbeiro, inicio, tamanho }) => { agenda[barbeiro].push({ tipo: 'bloqueio', id: 7, inicio, tamanho }); },
    liberar: async (id) => { for (const b of Object.keys(agenda)) agenda[b] = agenda[b].filter((i) => i.tipo !== 'bloqueio' || i.id !== id); },
    ...trocas,
  };
}
const abrir = async (fonte = fonteFalsa()) => {
  render(<Painel fonte={fonte} />);
  await screen.findByText('R$ 31.900');
  return fonte;
};

describe('Painel', () => {
  it('mostra o faturamento, a comparação e o aviso de dados simulados', async () => {
    await abrir();
    expect(screen.getByText('+23%')).toBeInTheDocument();
    expect(screen.getByText('+7 pontos')).toBeInTheDocument();
    expect(screen.getByText(/dados simulados/i)).toBeInTheDocument();
  });

  it('trocar o período busca de novo e mantém a tela enquanto carrega', async () => {
    const fonte = await abrir();
    await userEvent.click(screen.getByRole('button', { name: '8 semanas' }));
    expect(fonte.painel).toHaveBeenLastCalledWith(8);
    expect(screen.getByText('R$ 31.900')).toBeInTheDocument();
  });

  it('o gráfico pode ser lido pelo teclado e também em tabela', async () => {
    await abrir();
    const grafico = screen.getByRole('slider', { name: /Faturamento por dia/ });
    expect(grafico).toHaveAttribute('aria-valuetext', expect.stringContaining('19 de dezembro'));
    fireEvent.keyDown(grafico, { key: 'ArrowLeft' });
    expect(grafico).toHaveAttribute('aria-valuetext', expect.stringMatching(/18 de dezembro.*R\$ 1\.790/));
    expect(within(screen.getByRole('table', { name: 'Faturamento por dia' })).getByText('R$ 1.840')).toBeInTheDocument();
  });

  it('bloqueia e libera um horário', async () => {
    await abrir();
    await userEvent.click(screen.getByRole('button', { name: /22 de dezembro/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Bloquear Davi das 10h às 10h30' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Liberar Davi das 10h às 10h30' }));
    expect(await screen.findByRole('button', { name: 'Bloquear Davi das 10h às 10h30' })).toBeInTheDocument();
  });

  it('hoje não aceita bloqueio, e horário reservado também não', async () => {
    await abrir();
    expect(await screen.findByText('Degradê')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Bloquear/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /22 de dezembro/ }));
    await screen.findByRole('button', { name: 'Bloquear Davi das 10h às 10h30' });
    expect(screen.queryByRole('button', { name: /Bloquear Davi das 9h/ })).not.toBeInTheDocument();
  });

  it('avisa se o horário foi ocupado antes do bloqueio', async () => {
    await abrir(fonteFalsa({ bloquear: async () => { throw new HorarioOcupado(); } }));
    await userEvent.click(screen.getByRole('button', { name: /22 de dezembro/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Bloquear Rafa das 9h às 9h30' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Alguém marcou esse horário');
  });

  it('se a API não responder, explica e deixa tentar de novo', async () => {
    const painel = vi.fn(async () => DADOS).mockRejectedValueOnce(new Error('sem rede'));
    render(<Painel fonte={fonteFalsa({ painel })} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(screen.getByText('R$ 31.900')).toBeInTheDocument());
  });
});
