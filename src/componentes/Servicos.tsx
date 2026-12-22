import { useRef, useState, type PointerEvent } from 'react';
import { useAgenda } from '../agenda/contexto';
import type { ServicoVisto } from '../catalogo/catalogo';
import { useCatalogo } from '../catalogo/contexto';
import { FotoEmPecas } from './FotoEmPecas';
import { irPara } from './irPara';
import './Servicos.css';

// Passar rápido pela lista não deve trocar a foto a cada linha
const ESPERA_DO_PONTEIRO = 90;

export function Servicos() {
  const { escolher } = useAgenda();
  const { catalogo } = useCatalogo();
  const lista = catalogo.ativos.servicos;
  const [idEscolhido, setServico] = useState(lista[0].id);
  // O serviço some se for desativado no painel; aí vale o primeiro da lista
  const servico = lista.find((s) => s.id === idEscolhido) ?? lista[0];

  /** Busca as outras fotos assim que a pessoa chega à lista, para a troca ser imediata. */
  function adiantarFotos() {
    for (const { foto } of lista) new Image().src = foto;
  }
  const espera = useRef(0);

  function sobre(evento: PointerEvent, s: ServicoVisto) {
    if (evento.pointerType === 'mouse') espera.current = window.setTimeout(() => setServico(s.id), ESPERA_DO_PONTEIRO);
  }
  function marcar() {
    escolher({ servico: servico.id });
    irPara('agenda');
  }

  return (
    <section className="cardapio" id="servicos">
      <FotoEmPecas foto={servico.foto} alt={servico.alt} />
      <div className="veu" />
      <div className="coluna">
        <h2>O que você vai fazer hoje</h2>
        <ul className="num" onPointerEnter={adiantarFotos} onFocus={adiantarFotos}>
          {lista.map((s) => (
            <li key={s.id}>
              <button type="button" aria-label={`${s.nome}, ${s.minutos} minutos, R$ ${s.preco}`} aria-pressed={s.id === servico.id} onClick={() => setServico(s.id)} onPointerEnter={(e) => sobre(e, s)} onPointerLeave={() => clearTimeout(espera.current)}>
                <b>{s.nome}</b>
                <small>{`${s.minutos} min`}</small>
                <em>{`R$ ${s.preco}`}</em>
              </button>
            </li>
          ))}
        </ul>
        <div className="pe">
          <p aria-live="polite">{servico.texto}</p>
          <button type="button" className="botao" onClick={marcar}>{`Marcar ${servico.nome.toLowerCase()}`}</button>
        </div>
      </div>
    </section>
  );
}
