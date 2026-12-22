import { useState, type FormEvent } from 'react';
import { alternarAtivo, DURACOES, removerProprio, salvarBarbeiro, salvarServico, type BarbeiroVisto, type ServicoVisto, type Tipo } from '../../catalogo/catalogo';
import { useCatalogo } from '../../catalogo/contexto';
import { Ficha } from '../../componentes/Ficha';
import { Campo, CampoFoto, Marcas } from './campos';
import { Galeria } from './Galeria';
import './Oficina.css';

type Aba = 'barbeiros' | 'servicos' | 'fotos';
const ABAS: readonly [Aba, string][] = [['barbeiros', 'Barbeiros'], ['servicos', 'Serviços'], ['fotos', 'Fotos dos cortes']];

const mensagem = (erro: unknown) => (erro instanceof Error ? erro.message : 'Algo deu errado. Tente de novo.');

/** Área de edição da demonstração: tudo fica só neste navegador. */
export function Oficina() {
  const { restaurar } = useCatalogo();
  const [aba, setAba] = useState<Aba>('barbeiros');
  const [recado, setRecado] = useState<string | null>(null);

  async function voltarAoOriginal() {
    if (!window.confirm('Apagar todos os seus cadastros e fotos e voltar ao original?')) return;
    try {
      await restaurar();
      setRecado('Tudo voltou ao original.');
    } catch (erro) {
      setRecado(mensagem(erro));
    }
  }

  return (
    <section className="bloco largo oficina" aria-labelledby="titulo-oficina">
      <div className="oficina-topo">
        <div>
          <h2 id="titulo-oficina">Monte a sua barbearia</h2>
          <p className="nota">Cadastre barbeiros, serviços e fotos de cortes e veja tudo aparecer no site. As mudanças ficam salvas só neste navegador: ninguém mais vê o que você fizer aqui.</p>
        </div>
        <button type="button" className="link" onClick={() => void voltarAoOriginal()}>Voltar ao original</button>
      </div>
      <div className="fichas" role="group" aria-label="O que editar">
        {ABAS.map(([id, nome]) => <Ficha key={id} ativa={aba === id} onClick={() => { setAba(id); setRecado(null); }}>{nome}</Ficha>)}
      </div>
      <p className="leitura" role="status">{recado ?? '\u00a0'}</p>
      {aba === 'barbeiros' && <Barbeiros avisar={setRecado} />}
      {aba === 'servicos' && <Servicos avisar={setRecado} />}
      {aba === 'fotos' && <Galeria avisar={setRecado} />}
    </section>
  );
}

// ---------- Lista com ações ----------

function useAcoesDaLista(tipo: Tipo, avisar: (texto: string) => void) {
  const { mudar, descartarFotos } = useCatalogo();
  return {
    alternar(item: { id: string; nome: string; ativo: boolean }) {
      try {
        mudar((m) => alternarAtivo(m, tipo, item.id));
        avisar(`${item.nome} ${item.ativo ? 'saiu do site' : 'voltou ao site'}.`);
      } catch (erro) {
        avisar(mensagem(erro));
      }
    },
    apagar(item: { id: string; nome: string }) {
      if (!window.confirm(`Apagar ${item.nome}? As fotos ligadas a esse cadastro também saem.`)) return;
      try {
        let soltas: string[] = [];
        mudar((m) => {
          const { mudancas, fotos } = removerProprio(m, tipo, item.id);
          soltas = fotos;
          return mudancas;
        });
        descartarFotos(soltas);
        avisar(`${item.nome} foi apagado.`);
      } catch (erro) {
        avisar(mensagem(erro));
      }
    },
  };
}

function Linha({ foto, nome, detalhe, item, aoEditar, acoes }: { foto: string; nome: string; detalhe: string; item: { id: string; nome: string; ativo: boolean; proprio: boolean }; aoEditar: () => void; acoes: ReturnType<typeof useAcoesDaLista> }) {
  return (
    <li className={item.ativo ? undefined : 'desligado'}>
      <img src={foto} alt="" width={56} height={56} loading="lazy" />
      <div className="dados">
        <strong>{nome}</strong>
        <span>{detalhe}</span>
        <span className="etiquetas">
          {item.proprio && <em>Seu cadastro</em>}
          {!item.ativo && <em>Fora do site</em>}
        </span>
      </div>
      <div className="acoes">
        <button type="button" className="link" onClick={aoEditar} aria-label={`Editar ${nome}`}>Editar</button>
        <button type="button" className="link" onClick={() => acoes.alternar(item)} aria-label={`${item.ativo ? 'Tirar do site' : 'Voltar ao site'}: ${nome}`}>{item.ativo ? 'Tirar do site' : 'Voltar ao site'}</button>
        {item.proprio && <button type="button" className="link perigo" onClick={() => acoes.apagar(item)} aria-label={`Apagar ${nome}`}>Apagar</button>}
      </div>
    </li>
  );
}

// ---------- Barbeiros ----------

function Barbeiros({ avisar }: { avisar: (texto: string) => void }) {
  const { catalogo } = useCatalogo();
  const [editando, setEditando] = useState<BarbeiroVisto | 'novo' | null>(null);
  const acoes = useAcoesDaLista('barbeiro', avisar);

  if (editando) return <FormBarbeiro barbeiro={editando === 'novo' ? null : editando} fechar={(texto) => { setEditando(null); if (texto) avisar(texto); }} />;
  return (
    <>
      <ul className="cadastros">
        {catalogo.barbeiros.map((b) => {
          const faz = catalogo.servicosDe(b.id).length;
          return <Linha key={b.id} foto={b.foto} nome={b.nome} detalhe={`${b.especialidade || 'Sem especialidade'} · ${faz === 1 ? 'faz 1 serviço' : `faz ${faz} serviços`}`} item={b} aoEditar={() => setEditando(b)} acoes={acoes} />;
        })}
      </ul>
      <button type="button" className="botao" onClick={() => setEditando('novo')}>Adicionar barbeiro</button>
    </>
  );
}

function useSalvarComFoto() {
  const { guardarFoto, descartarFotos } = useCatalogo();
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  /** Guarda a foto nova (se houver), aplica a mudança e só então descarta a foto antiga. */
  async function salvar(arquivo: File | null, fotoAntiga: string | undefined, aplicar: (foto: string | undefined) => void): Promise<boolean> {
    setSalvando(true);
    setErro(null);
    let nova: string | undefined;
    try {
      if (arquivo) nova = await guardarFoto(arquivo);
      aplicar(nova);
      if (nova && fotoAntiga) descartarFotos([fotoAntiga]);
      return true;
    } catch (e) {
      if (nova) descartarFotos([nova]);
      setErro(mensagem(e));
      return false;
    } finally {
      setSalvando(false);
    }
  }
  return { salvar, salvando, erro, setErro };
}

function Rodape({ salvando, erro, fechar }: { salvando: boolean; erro: string | null; fechar: () => void }) {
  return (
    <>
      {erro && <p className="aviso" role="alert">{erro}</p>}
      <div className="botoes">
        <button type="submit" className="botao" disabled={salvando}>{salvando ? 'Salvando' : 'Salvar'}</button>
        <button type="button" className="link" onClick={fechar}>Cancelar</button>
      </div>
    </>
  );
}

function FormBarbeiro({ barbeiro, fechar }: { barbeiro: BarbeiroVisto | null; fechar: (texto?: string) => void }) {
  const { catalogo, mudancas, mudar } = useCatalogo();
  const [nome, setNome] = useState(barbeiro?.nome ?? '');
  const [especialidade, setEspecialidade] = useState(barbeiro?.especialidade ?? '');
  const [servicos, setServicos] = useState<string[]>(() => (barbeiro ? catalogo.servicosDe(barbeiro.id) : []));
  const [arquivo, setArquivo] = useState<File | null>(null);
  const { salvar, salvando, erro, setErro } = useSalvarComFoto();

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    const antiga = barbeiro ? mudancas.barbeiros[barbeiro.id]?.foto : undefined;
    const ok = await salvar(arquivo, antiga, (foto) => mudar((m) => salvarBarbeiro(m, { ...(barbeiro ? { id: barbeiro.id } : {}), nome, especialidade, servicos, ...(foto ? { foto } : {}) })));
    if (ok) fechar(barbeiro ? `${nome.trim()} foi atualizado.` : `${nome.trim()} entrou na equipe.`);
  }

  return (
    <form className="formulario" onSubmit={(e) => void enviar(e)} aria-label={barbeiro ? `Editar ${barbeiro.nome}` : 'Novo barbeiro'}>
      <h3>{barbeiro ? `Editar ${barbeiro.nome}` : 'Novo barbeiro'}</h3>
      <Campo rotulo="Nome">{(id) => <input id={id} value={nome} maxLength={40} required onChange={(e) => setNome(e.target.value)} />}</Campo>
      <Campo rotulo="Especialidade" dica="Aparece embaixo da foto, no site.">{(id) => <input id={id} value={especialidade} maxLength={60} onChange={(e) => setEspecialidade(e.target.value)} />}</Campo>
      <CampoFoto rotulo="Foto" atual={barbeiro?.foto} arquivo={arquivo} aoEscolher={(a, problema) => { setArquivo(a); setErro(problema); }} />
      <Marcas legenda="Serviços que faz" opcoes={catalogo.ativos.servicos} marcadas={servicos} aoMudar={setServicos} />
      <Rodape salvando={salvando} erro={erro} fechar={() => fechar()} />
    </form>
  );
}

// ---------- Serviços ----------

function Servicos({ avisar }: { avisar: (texto: string) => void }) {
  const { catalogo } = useCatalogo();
  const [editando, setEditando] = useState<ServicoVisto | 'novo' | null>(null);
  const acoes = useAcoesDaLista('servico', avisar);

  if (editando) return <FormServico servico={editando === 'novo' ? null : editando} fechar={(texto) => { setEditando(null); if (texto) avisar(texto); }} />;
  return (
    <>
      <ul className="cadastros num">
        {catalogo.servicos.map((s) => {
          const quem = catalogo.quemFaz(s.id).map(catalogo.nomeDoBarbeiro);
          return <Linha key={s.id} foto={s.foto} nome={s.nome} detalhe={`${s.minutos} min · R$ ${s.preco} · ${quem.length ? quem.join(', ') : 'ninguém faz ainda'}`} item={s} aoEditar={() => setEditando(s)} acoes={acoes} />;
        })}
      </ul>
      <button type="button" className="botao" onClick={() => setEditando('novo')}>Adicionar serviço</button>
    </>
  );
}

function FormServico({ servico, fechar }: { servico: ServicoVisto | null; fechar: (texto?: string) => void }) {
  const { catalogo, mudancas, mudar } = useCatalogo();
  const travado = servico !== null && !servico.proprio;
  const [nome, setNome] = useState(servico?.nome ?? '');
  const [texto, setTexto] = useState(servico?.texto ?? '');
  const [minutos, setMinutos] = useState(servico?.minutos ?? 60);
  const [preco, setPreco] = useState(String(servico?.preco ?? ''));
  const [barbeiros, setBarbeiros] = useState<string[]>(() => (servico ? catalogo.quemFaz(servico.id) : []));
  const [arquivo, setArquivo] = useState<File | null>(null);
  const { salvar, salvando, erro, setErro } = useSalvarComFoto();

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    const antiga = servico ? mudancas.servicos[servico.id]?.foto : undefined;
    const ok = await salvar(arquivo, antiga, (foto) => mudar((m) => salvarServico(m, { ...(servico ? { id: servico.id } : {}), nome, texto, minutos, preco: Number(preco), barbeiros, ...(foto ? { foto } : {}) })));
    if (ok) fechar(servico ? `${nome.trim()} foi atualizado.` : `${nome.trim()} entrou no cardápio.`);
  }

  const dicaTravada = travado ? 'Vem do sistema de agenda: a duração e o preço dos serviços originais não mudam.' : undefined;
  return (
    <form className="formulario" onSubmit={(e) => void enviar(e)} aria-label={servico ? `Editar ${servico.nome}` : 'Novo serviço'}>
      <h3>{servico ? `Editar ${servico.nome}` : 'Novo serviço'}</h3>
      <Campo rotulo="Nome" dica={servico ? undefined : 'Por exemplo: Platinado, Luzes, Sobrancelha.'}>{(id) => <input id={id} value={nome} maxLength={40} required onChange={(e) => setNome(e.target.value)} />}</Campo>
      <Campo rotulo="Descrição" dica="Aparece no cardápio do site.">{(id) => <textarea id={id} value={texto} maxLength={160} rows={2} onChange={(e) => setTexto(e.target.value)} />}</Campo>
      <div className="lado-a-lado">
        <Campo rotulo="Duração" dica={dicaTravada}>
          {(id) => (
            <select id={id} value={minutos} disabled={travado} onChange={(e) => setMinutos(Number(e.target.value))}>
              {DURACOES.map((d) => <option key={d} value={d}>{`${d} minutos`}</option>)}
            </select>
          )}
        </Campo>
        <Campo rotulo="Preço (R$)">{(id) => <input id={id} type="number" inputMode="numeric" min={1} max={2000} step={1} value={preco} required disabled={travado} onChange={(e) => setPreco(e.target.value)} />}</Campo>
      </div>
      <CampoFoto rotulo="Foto" atual={servico?.foto} arquivo={arquivo} aoEscolher={(a, problema) => { setArquivo(a); setErro(problema); }} />
      <Marcas legenda="Quem faz" opcoes={catalogo.ativos.barbeiros} marcadas={barbeiros} aoMudar={setBarbeiros} />
      <Rodape salvando={salvando} erro={erro} fechar={() => fechar()} />
    </form>
  );
}
