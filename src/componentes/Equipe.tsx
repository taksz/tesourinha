import type { FocusEvent, PointerEvent } from 'react';
import { diaCurto, diaLongo } from '../agenda/calendario';
import { useAgenda } from '../agenda/contexto';
import { blocos, formatarHora, primeiraVaga } from '../agenda/horarios';
import { BARBEIROS, type Barbeiro } from '../dados/barbeiros';
import { SERVICOS } from '../dados/servicos';
import { useLanterna } from '../ganchos/useLanterna';
import { irPara } from './irPara';
import './Equipe.css';

export function Equipe() {
  const { lanterna, apontar } = useLanterna();

  function seguirPonteiro(evento: PointerEvent<HTMLDivElement>) {
    const area = evento.currentTarget.getBoundingClientRect();
    apontar((evento.clientX - area.left) / area.width, (evento.clientY - area.top) / area.height);
  }
  function seguirFoco(evento: FocusEvent<HTMLDivElement>) {
    const retrato = [...evento.currentTarget.children].findIndex((filho) => filho.contains(evento.target));
    if (retrato >= 0) apontar((retrato + 0.5) / BARBEIROS.length, 0.4);
  }

  return (
    <section className="equipe" id="equipe">
      <div className="topico">
        <h2>Quem segura a navalha</h2>
        <p>Três barbeiros, cada um com a sua ferramenta preferida. O preço é o mesmo com qualquer um.</p>
      </div>
      <div className="painel" onPointerMove={seguirPonteiro} onFocus={seguirFoco}>
        {BARBEIROS.map((b) => <Retrato key={b.id} barbeiro={b} />)}
        <div className="lanterna" ref={lanterna} />
      </div>
    </section>
  );
}

function Retrato({ barbeiro }: { barbeiro: Barbeiro }) {
  const { carga, dias, escolher } = useAgenda();
  const servico = SERVICOS[0];
  const vaga = carga.estado === 'pronta' ? primeiraVaga(carga.ocupacao, dias, barbeiro.id, blocos(servico.minutos)) : null;

  function marcar() {
    escolher(vaga ? { servico: servico.id, barbeiro: barbeiro.id, dia: vaga.dia, inicio: vaga.inicio } : { barbeiro: barbeiro.id });
    irPara('agenda');
  }

  return (
    <article>
      <img src={barbeiro.foto} alt={barbeiro.alt} width={1000} height={1400} loading="lazy" />
      <div className="quem">
        <h3>{barbeiro.nome}</h3>
        <p>{barbeiro.especialidade}</p>
        <button type="button" className="botao num" onClick={marcar} aria-label={vaga ? `Marcar com ${barbeiro.nome}, ${diaLongo(vaga.dia)} às ${formatarHora(vaga.inicio)}` : undefined}>
          {vaga ? `Livre ${diaCurto(vaga.dia)} às ${formatarHora(vaga.inicio)}` : `Marcar com ${barbeiro.nome}`}
        </button>
      </div>
    </article>
  );
}
