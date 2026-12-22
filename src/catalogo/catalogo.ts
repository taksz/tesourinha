import { BARBEIROS, type Barbeiro } from '../dados/barbeiros';
import { SERVICOS, type Servico } from '../dados/servicos';
import { ehProprio, novoId } from './proprio';

export { ehProprio };

/**
 * O catálogo editável da demonstração. Fica guardado só no navegador de quem testa:
 * as mudanças valem para essa pessoa e não alteram o site para mais ninguém.
 */

/** A pessoa pediu algo que o cadastro não aceita. A mensagem pode ir para a tela. */
export class ErroDoCadastro extends Error {
  override name = 'ErroDoCadastro';
}

export type Tipo = 'barbeiro' | 'servico';

interface BarbeiroSalvo {
  nome: string;
  especialidade: string;
  /** Id da foto guardada no navegador. */
  foto?: string;
  ativo: boolean;
}

interface ServicoSalvo {
  nome: string;
  texto: string;
  minutos: number;
  preco: number;
  foto?: string;
  ativo: boolean;
}

export interface Trabalho {
  id: string;
  barbeiro: string;
  servico: string;
  legenda: string;
  foto: string;
  criado: string;
}

/** Só o que mudou em relação ao original. Itens próprios ficam inteiros aqui. */
export interface Mudancas {
  barbeiros: Record<string, BarbeiroSalvo>;
  servicos: Record<string, ServicoSalvo>;
  /** Quem faz cada serviço. Serviço sem entrada: originais fazem os originais; próprios, ninguém. */
  quemFaz: Record<string, string[]>;
  trabalhos: Trabalho[];
}

export const VAZIO: Mudancas = Object.freeze({ barbeiros: {}, servicos: {}, quemFaz: {}, trabalhos: [] });

export interface BarbeiroVisto extends Barbeiro {
  ativo: boolean;
  proprio: boolean;
}

export interface ServicoVisto extends Servico {
  ativo: boolean;
  proprio: boolean;
}

export interface TrabalhoVisto extends Trabalho {
  nomeDoBarbeiro: string;
  nomeDoServico: string;
}

export interface Catalogo {
  barbeiros: readonly BarbeiroVisto[];
  servicos: readonly ServicoVisto[];
  ativos: { barbeiros: readonly BarbeiroVisto[]; servicos: readonly [ServicoVisto, ...ServicoVisto[]] };
  trabalhos: readonly TrabalhoVisto[];
  quemFaz: (servico: string) => string[];
  servicosDe: (barbeiro: string) => string[];
  nomeDoBarbeiro: (id: string) => string;
  servicoPorId: (id: string) => ServicoVisto;
}

export const DURACOES = [30, 60, 90, 120, 150, 180] as const;
const LIMITES = { nome: 40, especialidade: 60, texto: 160, legenda: 120, preco: 2000, trabalhos: 60 };
const IDS_ORIGINAIS = BARBEIROS.map((b) => b.id);
const ORIGINAL_BARBEIRO = new Map(BARBEIROS.map((b) => [b.id, b]));
const ORIGINAL_SERVICO = new Map(SERVICOS.map((s) => [s.id, s]));

// ---------- Leitura ----------

/** Retrato provisório com a inicial, para quem foi cadastrado sem foto. */
function retratoComInicial(nome: string): string {
  // Por ponto de código: um emoji no começo não pode virar meio caractere solto
  const inicial = ([...nome.trim()][0] ?? '?').toUpperCase().replace(/[<&>"']/g, '') || '?';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1400"><rect width="1000" height="1400" fill="#16181b"/><text x="500" y="820" font-family="Jost,Century Gothic,sans-serif" font-size="420" fill="#9dbcff" text-anchor="middle">${inicial}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function montarCatalogo(m: Mudancas, enderecoDaFoto: (id: string) => string | undefined): Catalogo {
  const fotoDe = (salvo: { foto?: string } | undefined) => (salvo?.foto ? enderecoDaFoto(salvo.foto) : undefined);

  const barbeiros: BarbeiroVisto[] = [
    ...BARBEIROS.map((o) => {
      const s = m.barbeiros[o.id];
      const foto = fotoDe(s);
      return { ...o, nome: s?.nome ?? o.nome, especialidade: s?.especialidade ?? o.especialidade, foto: foto ?? o.foto, alt: foto ? `Foto de ${s?.nome ?? o.nome}` : o.alt, ativo: s?.ativo ?? true, proprio: false };
    }),
    ...Object.entries(m.barbeiros)
      .filter(([id]) => ehProprio(id))
      .map(([id, s]) => ({ id, nome: s.nome, especialidade: s.especialidade, foto: fotoDe(s) ?? retratoComInicial(s.nome), alt: `Foto de ${s.nome}`, ativo: s.ativo, proprio: true })),
  ];

  const servicos: ServicoVisto[] = [
    ...SERVICOS.map((o) => {
      const s = m.servicos[o.id];
      const foto = fotoDe(s);
      return { ...o, nome: s?.nome ?? o.nome, texto: s?.texto ?? o.texto, foto: foto ?? o.foto, alt: foto ? s?.nome ?? o.nome : o.alt, ativo: s?.ativo ?? true, proprio: false };
    }),
    ...Object.entries(m.servicos)
      .filter(([id]) => ehProprio(id))
      .map(([id, s]) => ({ id, nome: s.nome, texto: s.texto, minutos: s.minutos, preco: s.preco, foto: fotoDe(s) ?? retratoComInicial(s.nome), alt: s.nome, ativo: s.ativo, proprio: true })),
  ];

  const barbeirosAtivos = barbeiros.filter((b) => b.ativo);
  const idsAtivos = new Set(barbeirosAtivos.map((b) => b.id));
  const servicosAtivos = servicos.filter((s) => s.ativo);
  const primeiro = servicosAtivos[0] ?? servicos[0];
  if (!primeiro) throw new Error('O catálogo ficou sem serviços');

  const vinculados = (servico: string) => m.quemFaz[servico] ?? (ehProprio(servico) ? [] : IDS_ORIGINAIS);
  const quemFaz = (servico: string) => vinculados(servico).filter((id) => idsAtivos.has(id));
  const nomeDoBarbeiro = (id: string) => barbeiros.find((b) => b.id === id)?.nome ?? id;
  const servicoPorId = (id: string) => servicos.find((s) => s.id === id) ?? primeiro;

  const trabalhos = m.trabalhos.flatMap((t) => {
    const foto = enderecoDaFoto(t.foto);
    return foto ? [{ ...t, foto, nomeDoBarbeiro: nomeDoBarbeiro(t.barbeiro), nomeDoServico: servicoPorId(t.servico).nome }] : [];
  });

  return {
    barbeiros,
    servicos,
    ativos: { barbeiros: barbeirosAtivos, servicos: servicosAtivos.length ? (servicosAtivos as [ServicoVisto, ...ServicoVisto[]]) : [primeiro] },
    trabalhos,
    quemFaz,
    // Vale também para barbeiro desativado, para o formulário de edição mostrar o que ele faz
    servicosDe: (barbeiro) => servicosAtivos.filter((s) => vinculados(s.id).includes(barbeiro)).map((s) => s.id),
    nomeDoBarbeiro,
    servicoPorId,
  };
}

// ---------- Validação ----------

function texto(valor: string, campo: string, maximo: number, obrigatorio = true): string {
  const limpo = valor.trim().replace(/\s+/g, ' ');
  if (obrigatorio && !limpo) throw new ErroDoCadastro(`Preencha ${campo}.`);
  if (limpo.length > maximo) throw new ErroDoCadastro(`${campo[0]?.toUpperCase()}${campo.slice(1)} pode ter até ${maximo} letras.`);
  return limpo;
}

const existeBarbeiro = (m: Mudancas, id: string) => ORIGINAL_BARBEIRO.has(id) || (ehProprio(id) && id in m.barbeiros);
const existeServico = (m: Mudancas, id: string) => ORIGINAL_SERVICO.has(id) || (ehProprio(id) && id in m.servicos);
const ativosDe = (m: Mudancas, tipo: Tipo) => {
  const c = montarCatalogo(m, () => undefined);
  return tipo === 'barbeiro' ? c.barbeiros.filter((b) => b.ativo).length : c.servicos.filter((s) => s.ativo).length;
};

// ---------- Mudanças ----------

export interface DadosDoBarbeiro {
  id?: string;
  nome: string;
  especialidade: string;
  foto?: string;
  servicos: readonly string[];
}

export function salvarBarbeiro(m: Mudancas, dados: DadosDoBarbeiro): Mudancas {
  const id = dados.id ?? novoId();
  if (dados.id && !existeBarbeiro(m, id)) throw new ErroDoCadastro('Esse barbeiro não existe mais.');
  const original = ORIGINAL_BARBEIRO.get(id);
  const antes = m.barbeiros[id];
  const salvo: BarbeiroSalvo = {
    nome: texto(dados.nome, 'o nome', LIMITES.nome),
    especialidade: texto(dados.especialidade, 'a especialidade', LIMITES.especialidade, false),
    ativo: antes?.ativo ?? true,
  };
  const foto = dados.foto ?? antes?.foto;
  if (foto) salvo.foto = foto;
  if (original && !salvo.especialidade) salvo.especialidade = original.especialidade;

  const escolhidos = new Set(dados.servicos.filter((s) => existeServico(m, s)));
  const quemFaz = { ...m.quemFaz };
  // Só mexe nos serviços que o formulário mostra (os ativos); os desativados guardam o vínculo
  const ativos = montarCatalogo(m, () => undefined).servicos.filter((s) => s.ativo).map((s) => s.id);
  for (const servico of ativos) {
    const atual = m.quemFaz[servico] ?? (ehProprio(servico) ? [] : IDS_ORIGINAIS);
    const tem = atual.includes(id);
    if (escolhidos.has(servico) === tem) continue;
    quemFaz[servico] = tem ? atual.filter((b) => b !== id) : [...atual, id];
  }
  return { ...m, barbeiros: { ...m.barbeiros, [id]: salvo }, quemFaz };
}

export interface DadosDoServico {
  id?: string;
  nome: string;
  texto: string;
  minutos: number;
  preco: number;
  foto?: string;
  barbeiros: readonly string[];
}

export function salvarServico(m: Mudancas, dados: DadosDoServico): Mudancas {
  const id = dados.id ?? novoId();
  if (dados.id && !existeServico(m, id)) throw new ErroDoCadastro('Esse serviço não existe mais.');
  const original = ORIGINAL_SERVICO.get(id);
  // A API calcula horário e preço dos originais com os valores dela, então eles não mudam
  const minutos = original?.minutos ?? dados.minutos;
  const preco = original?.preco ?? dados.preco;
  if (!(DURACOES as readonly number[]).includes(minutos)) throw new ErroDoCadastro('Escolha uma duração da lista.');
  if (!Number.isInteger(preco) || preco < 1 || preco > LIMITES.preco) throw new ErroDoCadastro(`O preço vai de R$ 1 a R$ ${LIMITES.preco}, sem centavos.`);
  const antes = m.servicos[id];
  const salvo: ServicoSalvo = {
    nome: texto(dados.nome, 'o nome', LIMITES.nome),
    texto: texto(dados.texto, 'a descrição', LIMITES.texto, false) || original?.texto || '',
    minutos,
    preco,
    ativo: antes?.ativo ?? true,
  };
  const foto = dados.foto ?? antes?.foto;
  if (foto) salvo.foto = foto;
  // O formulário só mostra barbeiros ativos; os desativados que já faziam o serviço continuam
  const catalogo = montarCatalogo(m, () => undefined);
  const inativos = new Set(catalogo.barbeiros.filter((b) => !b.ativo).map((b) => b.id));
  const antigos = (m.quemFaz[id] ?? (original ? IDS_ORIGINAIS : [])).filter((b) => inativos.has(b));
  const barbeiros = [...new Set([...dados.barbeiros.filter((b) => !inativos.has(b)), ...antigos])].filter((b) => existeBarbeiro(m, b));
  return { ...m, servicos: { ...m.servicos, [id]: salvo }, quemFaz: { ...m.quemFaz, [id]: barbeiros } };
}

export function alternarAtivo(m: Mudancas, tipo: Tipo, id: string): Mudancas {
  const c = montarCatalogo(m, () => undefined);
  const item = tipo === 'barbeiro' ? c.barbeiros.find((b) => b.id === id) : c.servicos.find((s) => s.id === id);
  if (!item) throw new ErroDoCadastro('Esse item não existe mais.');
  if (item.ativo && ativosDe(m, tipo) === 1) throw new ErroDoCadastro(tipo === 'barbeiro' ? 'A barbearia precisa de pelo menos um barbeiro.' : 'A barbearia precisa de pelo menos um serviço.');
  if (tipo === 'barbeiro') {
    const b = item as BarbeiroVisto;
    const salvo = m.barbeiros[id] ?? { nome: b.nome, especialidade: b.especialidade };
    return { ...m, barbeiros: { ...m.barbeiros, [id]: { ...salvo, ativo: !b.ativo } } };
  }
  const s = item as ServicoVisto;
  const salvo = m.servicos[id] ?? { nome: s.nome, texto: s.texto, minutos: s.minutos, preco: s.preco };
  return { ...m, servicos: { ...m.servicos, [id]: { ...salvo, ativo: !s.ativo } } };
}

export function removerProprio(m: Mudancas, tipo: Tipo, id: string): { mudancas: Mudancas; fotos: string[] } {
  if (!ehProprio(id)) throw new ErroDoCadastro('Os itens originais podem ser desativados, mas não apagados.');
  const lista = tipo === 'barbeiro' ? m.barbeiros : m.servicos;
  const item = lista[id];
  if (!item) throw new ErroDoCadastro('Esse item não existe mais.');
  if (item.ativo && ativosDe(m, tipo) === 1) throw new ErroDoCadastro('Cadastre ou ative outro antes de apagar este.');
  const resto = Object.fromEntries(Object.entries(lista).filter(([chave]) => chave !== id));
  const saem = m.trabalhos.filter((t) => t[tipo] === id);
  const fotos = [...(item.foto ? [item.foto] : []), ...saem.map((t) => t.foto)];
  let quemFaz = m.quemFaz;
  if (tipo === 'barbeiro') {
    quemFaz = Object.fromEntries(Object.entries(m.quemFaz).map(([s, ids]) => [s, ids.filter((b) => b !== id)]));
  } else {
    quemFaz = Object.fromEntries(Object.entries(m.quemFaz).filter(([s]) => s !== id));
  }
  return {
    mudancas: { ...m, [tipo === 'barbeiro' ? 'barbeiros' : 'servicos']: resto, quemFaz, trabalhos: m.trabalhos.filter((t) => t[tipo] !== id) },
    fotos,
  };
}

export function adicionarTrabalho(m: Mudancas, dados: { barbeiro: string; servico: string; legenda: string; foto: string }): Mudancas {
  if (!existeBarbeiro(m, dados.barbeiro)) throw new ErroDoCadastro('Escolha um barbeiro da lista.');
  if (!existeServico(m, dados.servico)) throw new ErroDoCadastro('Escolha um serviço da lista.');
  if (m.trabalhos.length >= LIMITES.trabalhos) throw new ErroDoCadastro(`A galeria guarda até ${LIMITES.trabalhos} fotos. Apague alguma antes.`);
  const trabalho: Trabalho = { id: novoId(), barbeiro: dados.barbeiro, servico: dados.servico, legenda: texto(dados.legenda, 'a legenda', LIMITES.legenda, false), foto: dados.foto, criado: new Date().toISOString() };
  return { ...m, trabalhos: [trabalho, ...m.trabalhos] };
}

export function removerTrabalho(m: Mudancas, id: string): { mudancas: Mudancas; fotos: string[] } {
  const sai = m.trabalhos.find((t) => t.id === id);
  return { mudancas: { ...m, trabalhos: m.trabalhos.filter((t) => t.id !== id) }, fotos: sai ? [sai.foto] : [] };
}

// ---------- Guardar e ler ----------

const ehTexto = (v: unknown): v is string => typeof v === 'string';
const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const fotoOpcional = (v: unknown) => (ehTexto(v) ? { foto: v } : {});

function lerBarbeiro(v: unknown): BarbeiroSalvo | null {
  if (!ehObjeto(v) || !ehTexto(v.nome) || !ehTexto(v.especialidade) || typeof v.ativo !== 'boolean') return null;
  return { nome: v.nome, especialidade: v.especialidade, ...fotoOpcional(v.foto), ativo: v.ativo };
}

function lerServico(v: unknown): ServicoSalvo | null {
  if (!ehObjeto(v) || !ehTexto(v.nome) || !ehTexto(v.texto) || typeof v.minutos !== 'number' || typeof v.preco !== 'number' || typeof v.ativo !== 'boolean') return null;
  return { nome: v.nome, texto: v.texto, minutos: v.minutos, preco: v.preco, ...fotoOpcional(v.foto), ativo: v.ativo };
}

function lerTrabalho(v: unknown): Trabalho | null {
  if (!ehObjeto(v)) return null;
  const { id, barbeiro, servico, legenda, foto, criado } = v;
  return ehTexto(id) && ehTexto(barbeiro) && ehTexto(servico) && ehTexto(legenda) && ehTexto(foto) && ehTexto(criado) ? { id, barbeiro, servico, legenda, foto, criado } : null;
}

function lerRegistro<T>(v: unknown, ler: (item: unknown) => T | null): Record<string, T> {
  if (!ehObjeto(v)) return {};
  return Object.fromEntries(Object.entries(v).flatMap(([id, item]) => {
    const lido = ler(item);
    return lido ? [[id, lido]] : [];
  }));
}

/** Lê o que está guardado no navegador, descartando o que não tiver o formato esperado. */
export function lerMudancas(texto: string | null): Mudancas {
  if (!texto) return VAZIO;
  try {
    const bruto: unknown = JSON.parse(texto);
    if (!ehObjeto(bruto)) return VAZIO;
    return {
      barbeiros: lerRegistro(bruto.barbeiros, lerBarbeiro),
      servicos: lerRegistro(bruto.servicos, lerServico),
      quemFaz: lerRegistro(bruto.quemFaz, (v) => (Array.isArray(v) && v.every(ehTexto) ? v : null)),
      trabalhos: Array.isArray(bruto.trabalhos) ? bruto.trabalhos.flatMap((t) => lerTrabalho(t) ?? []) : [],
    };
  } catch {
    return VAZIO;
  }
}

/** Ids de todas as fotos que o catálogo usa, para limpar as que sobraram. */
export function fotosEmUso(m: Mudancas): Set<string> {
  return new Set([
    ...Object.values(m.barbeiros).flatMap((b) => (b.foto ? [b.foto] : [])),
    ...Object.values(m.servicos).flatMap((s) => (s.foto ? [s.foto] : [])),
    ...m.trabalhos.map((t) => t.foto),
  ]);
}
