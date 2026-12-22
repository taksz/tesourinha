import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AgendaProvider } from '../agenda/AgendaProvider';
import { CodigoDesconhecido, criarFonteSimulada, HorarioOcupado, RecusaDaAgenda, type FonteAgenda } from '../agenda/fonte';
import { BLOCOS_DO_DIA } from '../agenda/horarios';
import type { Ocupacao, Reserva } from '../agenda/tipos';
import { salvarServico, VAZIO } from '../catalogo/catalogo';
import { CatalogoProvider } from '../catalogo/CatalogoProvider';
import { CHAVE_DO_CATALOGO } from '../catalogo/contexto';
import { Agenda } from './Agenda';

const TERCA = '2026-12-22';
const CHEIO = [{ inicio: 0, tamanho: BLOCOS_DO_DIA }];

/** Agenda vazia de propósito: cada teste ocupa só o que precisa. */
function fonteFalsa(trocas: Partial<FonteAgenda> = {}, ocupado: Ocupacao = {}): FonteAgenda {
  const agenda: Ocupacao = structuredClone(ocupado);
  const doDia = (dia: string) => (agenda[dia] ??= { davi: [], nando: [], rafa: [] });
  return {
    duravel: true,
    carregar: async (dias) => structuredClone(Object.fromEntries(dias.map((d) => [d, doDia(d)]))),
    reservar: async (p) => {
      doDia(p.dia)[p.barbeiro].push({ inicio: p.inicio, tamanho: p.tamanho });
      return { ...p, codigo: 'TES-ABCD' } satisfies Reserva;
    },
    cancelar: async () => { for (const id of Object.keys(doDia(TERCA))) doDia(TERCA)[id] = []; },
    ...trocas,
  };
}

const montar = (fonte: FonteAgenda) => render(<AgendaProvider fonte={fonte} hoje="2026-12-21"><Agenda /></AgendaProvider>);
const hora = (texto: string) => screen.findByRole('button', { name: texto });

describe('Agenda', () => {
  beforeEach(() => localStorage.clear());

  it('com serviço cadastrado no painel, só oferece quem faz e volta a "qualquer um" ao trocar', async () => {
    const u = userEvent.setup();
    const m = salvarServico(VAZIO, { nome: 'Platinado', texto: '', minutos: 120, preco: 180, barbeiros: ['nando'] });
    localStorage.setItem(CHAVE_DO_CATALOGO, JSON.stringify(m));
    render(<CatalogoProvider><AgendaProvider fonte={fonteFalsa()} hoje="2026-12-21"><Agenda /></AgendaProvider></CatalogoProvider>);
    await hora('9h');
    await u.click(screen.getByRole('button', { name: 'Davi' }));
    await u.click(screen.getByRole('button', { name: 'Platinado' }));
    const barbeiros = within(screen.getByRole('group', { name: 'Barbeiro' }));
    expect(barbeiros.queryByRole('button', { name: 'Davi' })).not.toBeInTheDocument();
    expect(barbeiros.getByRole('button', { name: 'Nando' })).toBeInTheDocument();
    expect(barbeiros.getByRole('button', { name: 'Qualquer um' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('avisa que está carregando e depois mostra os horários', async () => {
    montar(fonteFalsa());
    expect(screen.getByText('Abrindo a agenda')).toBeInTheDocument();
    expect(await hora('9h')).toBeInTheDocument();
    expect(screen.queryByText('Abrindo a agenda')).not.toBeInTheDocument();
  });

  it('se a agenda não abrir, deixa tentar de novo', async () => {
    const boa = fonteFalsa();
    const carregar = vi.fn(boa.carregar).mockRejectedValueOnce(new Error('sem rede'));
    montar(fonteFalsa({ carregar }));
    await userEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    expect(await hora('9h')).toBeInTheDocument();
  });

  it('só deixa marcar depois de escolher o horário', async () => {
    montar(fonteFalsa());
    await hora('9h');
    expect(screen.getByRole('button', { name: 'Marcar' })).toBeDisabled();
  });

  it('marca, mostra o código e tira o horário da lista', async () => {
    montar(fonteFalsa({}, { [TERCA]: { davi: [], nando: CHEIO, rafa: CHEIO } }));
    await userEvent.click(await hora('10h'));
    await userEvent.click(screen.getByRole('button', { name: 'Marcar' }));
    expect(await screen.findByText('TES-ABCD')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Seu horário' })).toHaveTextContent('Degradê às 10h');
    await waitFor(() => expect(screen.queryByRole('button', { name: '10h' })).not.toBeInTheDocument());
  });

  it('manda para a agenda o barbeiro, o dia e a duração certos', async () => {
    const reservar = vi.fn(fonteFalsa().reservar);
    montar(fonteFalsa({ reservar }));
    await hora('9h');
    await userEvent.click(screen.getByRole('button', { name: 'Corte e barba' }));
    await userEvent.click(screen.getByRole('button', { name: 'Rafa' }));
    await userEvent.click(screen.getByRole('button', { name: /23 de dezembro/ }));
    await userEvent.click(await hora('14h30'));
    await userEvent.click(screen.getByRole('button', { name: 'Marcar' }));
    await screen.findByText('TES-ABCD');
    expect(reservar).toHaveBeenCalledWith({ servico: 'corte-barba', barbeiro: 'rafa', dia: '2026-12-23', inicio: 11, tamanho: 3 });
  });

  it('se alguém marcar antes, avisa e pede outro horário', async () => {
    montar(fonteFalsa({ reservar: async () => { throw new HorarioOcupado(); } }));
    await userEvent.click(await hora('9h'));
    await userEvent.click(screen.getByRole('button', { name: 'Marcar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Alguém marcou esse horário agora há pouco');
    expect(screen.getByRole('button', { name: 'Marcar' })).toBeDisabled();
  });

  it('se a rede falhar ao marcar, mantém a escolha', async () => {
    montar(fonteFalsa({ reservar: async () => { throw new Error('sem rede'); } }));
    await userEvent.click(await hora('9h'));
    await userEvent.click(screen.getByRole('button', { name: 'Marcar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu para marcar');
    expect(screen.getByRole('button', { name: '9h' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Marcar' })).toBeEnabled();
  });

  it('desmarcar devolve o horário', async () => {
    montar(fonteFalsa({}, { [TERCA]: { davi: [], nando: CHEIO, rafa: CHEIO } }));
    await userEvent.click(await hora('9h'));
    await userEvent.click(screen.getByRole('button', { name: 'Marcar' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Desmarcar' }));
    expect(await hora('9h')).toBeInTheDocument();
    expect(screen.queryByText('TES-ABCD')).not.toBeInTheDocument();
  });

  it('não perde o código quando a pessoa começa outra marcação', async () => {
    montar(fonteFalsa());
    await userEvent.click(await hora('9h'));
    await userEvent.click(screen.getByRole('button', { name: 'Marcar' }));
    await screen.findByText('TES-ABCD');
    await userEvent.click(screen.getByRole('button', { name: 'Corte social' }));
    expect(within(screen.getByRole('list', { name: 'Já marcados' })).getByText(/TES-ABCD/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Marcar' })).toBeInTheDocument();
  });

  it('o código continua lá depois de recarregar a página', async () => {
    const fonte = fonteFalsa(), { unmount } = montar(fonte);
    await userEvent.click(await hora('9h'));
    await userEvent.click(screen.getByRole('button', { name: 'Marcar' }));
    await screen.findByText('TES-ABCD');
    unmount();
    montar(fonte);
    expect(within(screen.getByRole('list', { name: 'Já marcados' })).getByText(/TES-ABCD/)).toBeInTheDocument();
  });

  it('explica quando o prazo para desmarcar passou e mantém a reserva', async () => {
    montar(fonteFalsa({ cancelar: async () => { throw new RecusaDaAgenda('Só dá para cancelar até 2 horas antes.'); } }));
    await userEvent.click(await hora('9h'));
    await userEvent.click(screen.getByRole('button', { name: 'Marcar' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Desmarcar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Só dá para cancelar até 2 horas antes.');
    expect(screen.getByText('TES-ABCD')).toBeInTheDocument();
  });

  it('tira da lista um código que a agenda não conhece mais', async () => {
    montar(fonteFalsa({ cancelar: async () => { throw new CodigoDesconhecido(); } }));
    await userEvent.click(await hora('9h'));
    await userEvent.click(screen.getByRole('button', { name: 'Marcar' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Desmarcar' }));
    await waitFor(() => expect(screen.queryByText('TES-ABCD')).not.toBeInTheDocument());
  });

  it('no dia cheio, oferece o próximo dia com vaga', async () => {
    montar(fonteFalsa({}, { [TERCA]: { davi: CHEIO, nando: CHEIO, rafa: CHEIO } }));
    expect(await screen.findByText('Ninguém tem 60 minutos livres neste dia')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ver qua, a partir das 9h' }));
    expect(await hora('9h')).toBeInTheDocument();
  });

  it('funciona com a fonte simulada de verdade', async () => {
    montar(criarFonteSimulada({ barbeiros: ['davi', 'nando', 'rafa'], atraso: 0 }));
    await userEvent.click((await screen.findAllByRole('button', { name: /^\d+h(30)?$/ }))[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Marcar' }));
    expect(await screen.findByText(/^TES-/)).toBeInTheDocument();
  });
});
