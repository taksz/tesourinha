import { describe, expect, it } from 'vitest';
import {
  adicionarTrabalho,
  alternarAtivo,
  ehProprio,
  ErroDoCadastro,
  lerMudancas,
  montarCatalogo,
  removerProprio,
  removerTrabalho,
  salvarBarbeiro,
  salvarServico,
  VAZIO,
  type Mudancas,
} from './catalogo';

const semFotos = () => undefined;
const montar = (m: Mudancas) => montarCatalogo(m, semFotos);
const ultimo = <T,>(lista: readonly T[]): T => {
  const item = lista.at(-1);
  if (item === undefined) throw new Error('lista vazia');
  return item;
};

const platinado = { nome: 'Platinado', texto: 'Descoloração e matização.', minutos: 120, preco: 180, barbeiros: ['nando'] };

describe('montarCatalogo', () => {
  it('sem mudanças, traz a equipe e os serviços originais, e todos fazem tudo', () => {
    const c = montar(VAZIO);
    expect(c.ativos.barbeiros.map((b) => b.id)).toEqual(['davi', 'nando', 'rafa']);
    expect(c.ativos.servicos).toHaveLength(6);
    expect(c.quemFaz('degrade')).toEqual(['davi', 'nando', 'rafa']);
    expect(c.servicosDe('rafa')).toHaveLength(6);
  });

  it('troca o id da foto guardada pelo endereço dela', () => {
    const m = salvarBarbeiro(VAZIO, { nome: 'Léo', especialidade: 'Platinado', foto: 'f1', servicos: [] });
    const leo = ultimo(montarCatalogo(m, (id) => (id === 'f1' ? 'blob:f1' : undefined)).barbeiros);
    expect(leo.foto).toBe('blob:f1');
  });

  it('nome que começa com emoji não derruba o catálogo', () => {
    const m = salvarBarbeiro(VAZIO, { nome: '😀Joe', especialidade: '', servicos: [] });
    expect(ultimo(montar(m).barbeiros).foto).toMatch(/^data:image\/svg\+xml/);
  });

  it('sem foto, usa um retrato com a inicial do nome', () => {
    const m = salvarBarbeiro(VAZIO, { nome: 'Léo', especialidade: 'Platinado', servicos: [] });
    expect(ultimo(montar(m).barbeiros).foto).toMatch(/^data:image\/svg\+xml/);
  });
});

describe('salvarServico', () => {
  it('cria um serviço próprio feito só pelos barbeiros marcados', () => {
    const c = montar(salvarServico(VAZIO, platinado));
    const novo = ultimo(c.servicos);
    expect(ehProprio(novo.id)).toBe(true);
    expect(novo).toMatchObject({ nome: 'Platinado', minutos: 120, preco: 180, proprio: true });
    expect(c.quemFaz(novo.id)).toEqual(['nando']);
    expect(c.servicosDe('davi')).not.toContain(novo.id);
  });

  it('não muda preço nem duração de um serviço original', () => {
    const c = montar(salvarServico(VAZIO, { id: 'social', nome: 'Social clássico', texto: 'Outro texto.', minutos: 120, preco: 999, barbeiros: ['davi'] }));
    expect(c.servicoPorId('social')).toMatchObject({ nome: 'Social clássico', texto: 'Outro texto.', minutos: 30, preco: 50 });
    expect(c.quemFaz('social')).toEqual(['davi']);
  });

  it.each([
    [{ ...platinado, nome: '   ' }],
    [{ ...platinado, preco: 0 }],
    [{ ...platinado, preco: 1.5 }],
    [{ ...platinado, minutos: 45 }],
    [{ ...platinado, nome: 'x'.repeat(41) }],
  ])('recusa dados inválidos', (dados) => {
    expect(() => salvarServico(VAZIO, dados)).toThrow(ErroDoCadastro);
  });
});

describe('salvarBarbeiro', () => {
  it('cria um barbeiro próprio que faz os serviços marcados', () => {
    const comPlatinado = salvarServico(VAZIO, platinado);
    const idPlatinado = ultimo(montar(comPlatinado).servicos).id;
    const c = montar(salvarBarbeiro(comPlatinado, { nome: 'Léo', especialidade: 'Cor', servicos: ['degrade', idPlatinado] }));
    const leo = ultimo(c.barbeiros);
    expect(leo).toMatchObject({ nome: 'Léo', proprio: true, ativo: true });
    expect(c.quemFaz('degrade')).toContain(leo.id);
    expect(c.quemFaz(idPlatinado)).toEqual(['nando', leo.id]);
    expect(c.quemFaz('barba')).not.toContain(leo.id);
  });

  it('edita a especialidade e os serviços de um barbeiro original', () => {
    const c = montar(salvarBarbeiro(VAZIO, { id: 'rafa', nome: 'Rafa', especialidade: 'Só navalha', servicos: ['barba'] }));
    expect(c.barbeiros.find((b) => b.id === 'rafa')?.especialidade).toBe('Só navalha');
    expect(c.servicosDe('rafa')).toEqual(['barba']);
    expect(c.quemFaz('degrade')).toEqual(['davi', 'nando']);
  });

  it('recusa nome vazio', () => {
    expect(() => salvarBarbeiro(VAZIO, { nome: '', especialidade: '', servicos: [] })).toThrow(ErroDoCadastro);
  });
});

describe('editar com itens desativados', () => {
  it('editar barbeiro desativado não apaga os serviços dele', () => {
    let m = alternarAtivo(VAZIO, 'barbeiro', 'davi');
    m = salvarBarbeiro(m, { id: 'davi', nome: 'Davi', especialidade: 'Outra', servicos: montar(m).servicosDe('davi') });
    expect(montar(alternarAtivo(m, 'barbeiro', 'davi')).servicosDe('davi')).toHaveLength(6);
  });

  it('editar barbeiro não tira ele de um serviço desativado', () => {
    let m = alternarAtivo(VAZIO, 'servico', 'toalha');
    m = salvarBarbeiro(m, { id: 'rafa', nome: 'Rafa', especialidade: '', servicos: montar(m).servicosDe('rafa') });
    expect(montar(alternarAtivo(m, 'servico', 'toalha')).quemFaz('toalha')).toContain('rafa');
  });

  it('editar serviço não tira dele um barbeiro desativado', () => {
    let m = alternarAtivo(VAZIO, 'barbeiro', 'davi');
    m = salvarServico(m, { id: 'social', nome: 'Social', texto: '', minutos: 30, preco: 50, barbeiros: montar(m).quemFaz('social') });
    expect(montar(alternarAtivo(m, 'barbeiro', 'davi')).quemFaz('social')).toContain('davi');
  });
});

describe('alternarAtivo', () => {
  it('tira o barbeiro desativado da equipe e da agenda', () => {
    const c = montar(alternarAtivo(VAZIO, 'barbeiro', 'davi'));
    expect(c.ativos.barbeiros.map((b) => b.id)).toEqual(['nando', 'rafa']);
    expect(c.quemFaz('degrade')).toEqual(['nando', 'rafa']);
    expect(c.nomeDoBarbeiro('davi')).toBe('Davi');
  });

  it('não deixa desativar o último serviço ativo', () => {
    let m = VAZIO;
    for (const id of ['degrade', 'social', 'corte-barba', 'barba', 'raspar']) m = alternarAtivo(m, 'servico', id);
    expect(() => alternarAtivo(m, 'servico', 'toalha')).toThrow(ErroDoCadastro);
  });

  it('não deixa desativar o último barbeiro ativo', () => {
    const m = alternarAtivo(alternarAtivo(VAZIO, 'barbeiro', 'davi'), 'barbeiro', 'nando');
    expect(() => alternarAtivo(m, 'barbeiro', 'rafa')).toThrow(ErroDoCadastro);
  });
});

describe('removerProprio', () => {
  it('apaga o barbeiro próprio, os trabalhos dele e devolve as fotos soltas', () => {
    let m = salvarBarbeiro(VAZIO, { nome: 'Léo', especialidade: 'Cor', foto: 'perfil', servicos: ['degrade'] });
    const leo = ultimo(montar(m).barbeiros).id;
    m = adicionarTrabalho(m, { barbeiro: leo, servico: 'degrade', legenda: 'Degradê navalhado', foto: 'corte' });
    const { mudancas, fotos } = removerProprio(m, 'barbeiro', leo);
    const c = montar(mudancas);
    expect(c.barbeiros.some((b) => b.id === leo)).toBe(false);
    expect(c.quemFaz('degrade')).not.toContain(leo);
    expect(c.trabalhos).toHaveLength(0);
    expect(fotos.sort()).toEqual(['corte', 'perfil']);
  });

  it('não apaga um original', () => {
    expect(() => removerProprio(VAZIO, 'servico', 'degrade')).toThrow(ErroDoCadastro);
  });
});

describe('trabalhos', () => {
  it('guarda a foto do corte com barbeiro, serviço e legenda, o mais novo primeiro', () => {
    let m = adicionarTrabalho(VAZIO, { barbeiro: 'davi', servico: 'degrade', legenda: 'Primeiro', foto: 'a' });
    m = adicionarTrabalho(m, { barbeiro: 'nando', servico: 'social', legenda: '  Segundo  ', foto: 'b' });
    const c = montarCatalogo(m, (id) => `blob:${id}`);
    expect(c.trabalhos.map((t) => [t.legenda, t.foto])).toEqual([['Segundo', 'blob:b'], ['Primeiro', 'blob:a']]);
    const removido = removerTrabalho(m, ultimo(m.trabalhos).id);
    expect(removido.fotos).toEqual(['a']);
    expect(removido.mudancas.trabalhos).toHaveLength(1);
  });

  it('recusa barbeiro que não existe e legenda longa', () => {
    expect(() => adicionarTrabalho(VAZIO, { barbeiro: 'zé', servico: 'degrade', legenda: '', foto: 'a' })).toThrow(ErroDoCadastro);
    expect(() => adicionarTrabalho(VAZIO, { barbeiro: 'davi', servico: 'degrade', legenda: 'x'.repeat(121), foto: 'a' })).toThrow(ErroDoCadastro);
  });

  it('esconde trabalhos cuja foto não carregou', () => {
    const m = adicionarTrabalho(VAZIO, { barbeiro: 'davi', servico: 'degrade', legenda: '', foto: 'sumiu' });
    expect(montar(m).trabalhos).toHaveLength(0);
  });
});

describe('lerMudancas', () => {
  it('volta ao vazio com texto que não é JSON', () => {
    expect(lerMudancas('{quebrado')).toEqual(VAZIO);
    expect(lerMudancas(null)).toEqual(VAZIO);
  });

  it('descarta campos com tipo errado e mantém o que presta', () => {
    const salvo = salvarServico(VAZIO, platinado);
    const bagunca = { ...salvo, barbeiros: { davi: { nome: 5 } }, trabalhos: [{ id: 1 }], quemFaz: { ...salvo.quemFaz, degrade: 'todos' } };
    const lido = lerMudancas(JSON.stringify(bagunca));
    expect(Object.keys(lido.servicos)).toHaveLength(1);
    expect(lido.barbeiros).toEqual({});
    expect(lido.trabalhos).toEqual([]);
    expect(lido.quemFaz).toEqual(salvo.quemFaz);
  });

  it('ida e volta preserva tudo', () => {
    const m = adicionarTrabalho(salvarServico(VAZIO, platinado), { barbeiro: 'davi', servico: 'degrade', legenda: 'Oi', foto: 'a' });
    expect(lerMudancas(JSON.stringify(m))).toEqual(m);
  });
});
