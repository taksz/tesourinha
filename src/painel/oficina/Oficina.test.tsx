import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogoProvider } from '../../catalogo/CatalogoProvider';
import { CHAVE_DO_CATALOGO } from '../../catalogo/contexto';
import { Oficina } from './Oficina';

const montar = () => render(<CatalogoProvider><Oficina /></CatalogoProvider>);

beforeEach(() => localStorage.clear());

describe('Oficina', () => {
  it('cadastra um serviço novo, escolhe quem faz e guarda no navegador', async () => {
    const u = userEvent.setup();
    montar();
    await u.click(screen.getByRole('button', { name: 'Serviços' }));
    await u.click(screen.getByRole('button', { name: 'Adicionar serviço' }));
    await u.type(screen.getByLabelText('Nome'), 'Platinado');
    await u.selectOptions(screen.getByLabelText('Duração'), '120');
    await u.type(screen.getByLabelText('Preço (R$)'), '180');
    await u.click(screen.getByRole('checkbox', { name: 'Nando' }));
    await u.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.getByRole('status')).toHaveTextContent('Platinado entrou no cardápio.');
    const linha = screen.getByText('Platinado').closest('li');
    expect(linha && within(linha).getByText('120 min · R$ 180 · Nando')).toBeInTheDocument();
    expect(localStorage.getItem(CHAVE_DO_CATALOGO)).toContain('Platinado');
  });

  it('trava preço e duração de um serviço original', async () => {
    const u = userEvent.setup();
    montar();
    await u.click(screen.getByRole('button', { name: 'Serviços' }));
    await u.click(screen.getByRole('button', { name: 'Editar Degradê' }));
    expect(screen.getByLabelText('Preço (R$)')).toBeDisabled();
    expect(screen.getByLabelText('Duração')).toBeDisabled();
  });

  it('mostra o erro de validação sem fechar o formulário', async () => {
    const u = userEvent.setup();
    montar();
    await u.click(screen.getByRole('button', { name: 'Adicionar barbeiro' }));
    await u.type(screen.getByLabelText('Nome'), '   ');
    await u.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Preencha o nome.');
    expect(screen.getByRole('form', { name: 'Novo barbeiro' })).toBeInTheDocument();
  });

  it('tira um barbeiro do site e põe de volta', async () => {
    const u = userEvent.setup();
    montar();
    await u.click(screen.getByRole('button', { name: 'Tirar do site: Davi' }));
    expect(screen.getByRole('status')).toHaveTextContent('Davi saiu do site.');
    await u.click(screen.getByRole('button', { name: 'Voltar ao site: Davi' }));
    expect(screen.getByRole('status')).toHaveTextContent('Davi voltou ao site.');
  });

  it('volta ao original depois de confirmar', async () => {
    const u = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    montar();
    await u.click(screen.getByRole('button', { name: 'Tirar do site: Davi' }));
    await u.click(screen.getByRole('button', { name: 'Voltar ao original' }));
    expect(await screen.findByText('Tudo voltou ao original.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tirar do site: Davi' })).toBeInTheDocument();
  });
});
