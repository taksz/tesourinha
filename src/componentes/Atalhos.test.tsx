import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';
import { AgendaProvider } from '../agenda/AgendaProvider';
import { criarFonteSimulada } from '../agenda/fonte';
import { Agenda } from './Agenda';
import { Equipe } from './Equipe';
import { Servicos } from './Servicos';

const fonte = criarFonteSimulada({ barbeiros: ['davi', 'nando', 'rafa'], atraso: 0 });
const comanda = () => screen.getByRole('region', { name: 'Seu horário' });

beforeEach(async () => {
  render(<AgendaProvider fonte={fonte} hoje="2026-12-21"><Servicos /><Equipe /><Agenda /></AgendaProvider>);
  await screen.findByRole('button', { name: /^Marcar com Rafa, terça-feira/ });
});

it('o botão do barbeiro leva à agenda com barbeiro, dia e horário escolhidos', async () => {
  const botao = screen.getByRole('button', { name: /^Marcar com Rafa, terça-feira/ });
  const horario = botao.textContent?.split(' às ')[1];
  await userEvent.click(botao);
  expect(comanda()).toHaveTextContent(`Degradê às ${horario}`);
  expect(comanda()).toHaveTextContent('BarbeiroRafa');
  expect(screen.getByRole('button', { name: 'Marcar' })).toBeEnabled();
});

it('escolher um serviço na lista muda a agenda', async () => {
  await userEvent.click(screen.getByRole('button', { name: /^Barba na navalha, 30 minutos/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Marcar barba na navalha' }));
  expect(comanda()).toHaveTextContent('Barba na navalha');
  expect(comanda()).toHaveTextContent('R$ 45');
});
