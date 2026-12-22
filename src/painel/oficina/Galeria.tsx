import { useState, type FormEvent } from 'react';
import { adicionarTrabalho, removerTrabalho } from '../../catalogo/catalogo';
import { useCatalogo } from '../../catalogo/contexto';
import { Ficha } from '../../componentes/Ficha';
import { Campo, CampoFoto } from './campos';

/** Fotos dos cortes: envio e galeria separada por barbeiro. */
export function Galeria({ avisar }: { avisar: (texto: string) => void }) {
  const { catalogo, mudar, guardarFoto, descartarFotos } = useCatalogo();
  const equipe = catalogo.ativos.barbeiros;
  const [idBarbeiro, setBarbeiro] = useState(equipe[0]?.id ?? '');
  // O barbeiro pode ter sido desativado ou apagado em outra aba: aí vale o primeiro da lista
  const barbeiro = equipe.some((b) => b.id === idBarbeiro) ? idBarbeiro : (equipe[0]?.id ?? '');
  const [servico, setServico] = useState('');
  const [legenda, setLegenda] = useState('');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [escolhaDoFiltro, setFiltro] = useState<string | null>(null);

  const doBarbeiro = catalogo.ativos.servicos.filter((s) => catalogo.quemFaz(s.id).includes(barbeiro));
  const opcoesDeServico = doBarbeiro.length ? doBarbeiro : catalogo.ativos.servicos;
  const servicoEscolhido = opcoesDeServico.some((s) => s.id === servico) ? servico : (opcoesDeServico[0]?.id ?? '');

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (!arquivo) {
      setErro('Escolha a foto do corte.');
      return;
    }
    setSalvando(true);
    setErro(null);
    let foto: string | undefined;
    try {
      foto = await guardarFoto(arquivo);
      const id = foto;
      mudar((m) => adicionarTrabalho(m, { barbeiro, servico: servicoEscolhido, legenda, foto: id }));
      setArquivo(null);
      setLegenda('');
      setFiltro(null);
      avisar(`Foto adicionada à galeria de ${catalogo.nomeDoBarbeiro(barbeiro)}.`);
    } catch (e) {
      if (foto) descartarFotos([foto]);
      setErro(e instanceof Error ? e.message : 'Não deu para guardar a foto.');
    } finally {
      setSalvando(false);
    }
  }

  function apagar(id: string, nome: string) {
    if (!window.confirm(`Apagar a foto "${nome}"?`)) return;
    let soltas: string[] = [];
    mudar((m) => {
      const { mudancas, fotos } = removerTrabalho(m, id);
      soltas = fotos;
      return mudancas;
    });
    descartarFotos(soltas);
    avisar('Foto apagada.');
  }

  const comFoto = equipe.filter((b) => catalogo.trabalhos.some((t) => t.barbeiro === b.id));
  // Apagada a última foto do barbeiro filtrado, o filtro volta para "Todos"
  const filtro = comFoto.some((b) => b.id === escolhaDoFiltro) ? escolhaDoFiltro : null;
  const mostrados = catalogo.trabalhos.filter((t) => filtro === null || t.barbeiro === filtro);

  return (
    <div className="galeria-area">
      <form className="formulario" onSubmit={(e) => void enviar(e)} aria-label="Nova foto de corte">
        <h3>Nova foto de corte</h3>
        <CampoFoto rotulo="Foto do corte" arquivo={arquivo} aoEscolher={(a, problema) => { setArquivo(a); setErro(problema); }} />
        <div className="lado-a-lado">
          <Campo rotulo="Barbeiro">
            {(id) => (
              <select id={id} value={barbeiro} onChange={(e) => setBarbeiro(e.target.value)}>
                {equipe.map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}
              </select>
            )}
          </Campo>
          <Campo rotulo="Serviço">
            {(id) => (
              <select id={id} value={servicoEscolhido} onChange={(e) => setServico(e.target.value)}>
                {opcoesDeServico.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
              </select>
            )}
          </Campo>
        </div>
        <Campo rotulo="Legenda" dica="Opcional. Ex.: degradê navalhado com risco.">{(id) => <input id={id} value={legenda} maxLength={120} onChange={(e) => setLegenda(e.target.value)} />}</Campo>
        {erro && <p className="aviso" role="alert">{erro}</p>}
        <div className="botoes">
          <button type="submit" className="botao" disabled={salvando}>{salvando ? 'Preparando a foto' : 'Adicionar à galeria'}</button>
        </div>
      </form>

      <div className="galeria">
        <h3 id="titulo-galeria">Galeria</h3>
        {catalogo.trabalhos.length === 0 ? (
          <p className="nota">Nenhuma foto ainda. Envie a primeira ao lado.</p>
        ) : (
          <>
            <div className="fichas" role="group" aria-label="Filtrar por barbeiro">
              <Ficha ativa={filtro === null} onClick={() => setFiltro(null)}>Todos</Ficha>
              {comFoto.map((b) => <Ficha key={b.id} ativa={filtro === b.id} onClick={() => setFiltro(b.id)}>{b.nome}</Ficha>)}
            </div>
            <ul className="fotos" aria-labelledby="titulo-galeria">
              {mostrados.map((t) => {
                const nome = t.legenda || t.nomeDoServico;
                return (
                  <li key={t.id}>
                    <figure>
                      <img src={t.foto} alt={`${t.nomeDoServico} feito por ${t.nomeDoBarbeiro}${t.legenda ? `: ${t.legenda}` : ''}`} loading="lazy" />
                      <figcaption>
                        <strong>{nome}</strong>
                        <span>{`${t.nomeDoBarbeiro} · ${t.nomeDoServico}`}</span>
                      </figcaption>
                    </figure>
                    <button type="button" className="link perigo" onClick={() => apagar(t.id, nome)} aria-label={`Apagar a foto ${nome}`}>Apagar</button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
