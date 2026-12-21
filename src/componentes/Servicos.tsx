import { useRef, useState, type PointerEvent } from 'react';
import { useAgenda } from '../agenda/contexto';
import { SERVICOS, type Servico } from '../dados/servicos';
import { FotoEmPecas } from './FotoEmPecas';
import { irPara } from './irPara';
import './Servicos.css';

// Passar rápido pela lista não deve trocar a foto a cada linha
const ESPERA_DO_PONTEIRO = 90;

/** Busca as outras fotos assim que a pessoa chega à lista, para a troca ser imediata. */
function adiantarFotos() {
  for (const { foto } of SERVICOS) new Image().src = foto;
}

export function Servicos() {
  const { escolher } = useAgenda();
  const [servico, setServico] = useState<Servico>(SERVICOS[0]);
  const espera = useRef(0);

  function sobre(evento: PointerEvent, s: Servico) {
    if (evento.pointerType === 'mouse') espera.current = window.setTimeout(() => setServico(s), ESPERA_DO_PONTEIRO);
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
          {SERVICOS.map((s) => (
            <li key={s.id}>
              <button type="button" aria-label={`${s.nome}, ${s.minutos} minutos, R$ ${s.preco}`} aria-pressed={s.id === servico.id} onClick={() => setServico(s)} onPointerEnter={(e) => sobre(e, s)} onPointerLeave={() => clearTimeout(espera.current)}>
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
