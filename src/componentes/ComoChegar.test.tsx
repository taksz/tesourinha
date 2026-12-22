import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ContextoDoMovimento } from '../ganchos/movimento';
import { ComoChegar } from './ComoChegar';

const comMovimento = (ligado: boolean) => render(<ContextoDoMovimento value={{ ligado, alternar: () => undefined }}><ComoChegar /></ContextoDoMovimento>);

it('pedindo menos animação, o caminho só anima quando a pessoa pede', () => {
  comMovimento(false);
  expect(screen.getByRole('button', { name: 'Ver o caminho' })).toBeInTheDocument();
});

it('com animação, oferece ver de novo', () => {
  comMovimento(true);
  expect(screen.getByRole('button', { name: 'Ver o caminho de novo' })).toBeInTheDocument();
});
