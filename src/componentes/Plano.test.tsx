import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { Plano } from './Plano';

it('diz quando o plano vale e quando não vale', async () => {
  render(<Plano />);
  const visitas = screen.getByRole('slider', { name: 'Visitas por mês' });
  expect(screen.getByText('Vale. Você economiza R$ 20 por mês.')).toBeInTheDocument();
  fireEvent.change(visitas, { target: { value: '1' } });
  expect(screen.getByText('Não vale. Pagando por visita, você gasta R$ 50 a menos.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Corte e barba' }));
  expect(screen.getByText('Não vale. Pagando por visita, você gasta R$ 74 a menos.')).toBeInTheDocument();
});
