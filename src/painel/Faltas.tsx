import { useState, type CSSProperties } from 'react';
import { mediaDeFaltas, piorHoraDeFaltas, porcento, taxaDeFaltas } from './contas';
import type { FaltasDaHora } from './dados';
import { EmTabela } from './EmTabela';

export function Faltas({ horas }: { horas: readonly FaltasDaHora[] }) {
  const [sobre, setSobre] = useState<FaltasDaHora | null>(null);
  const media = mediaDeFaltas(horas), pior = piorHoraDeFaltas(horas)?.hora;
  const topo = Math.max(media, ...horas.map(taxaDeFaltas)) * 1.15 || 1;
  const descrever = (h: FaltasDaHora) => `${h.hora}h: ${porcento(taxaDeFaltas(h), 1)} de faltas (${h.faltas} de ${h.marcados})`;

  return (
    <div className="faltas">
      <p className="leitura num" aria-hidden="true">{sobre ? descrever(sobre) : 'Passe o mouse em uma hora'}</p>
      <div className="colunas-de-faltas num" style={{ '--media': media / topo } as CSSProperties} onPointerLeave={() => setSobre(null)} aria-hidden="true">
        <span className="referencia"><span>{`média ${porcento(media, 1)}`}</span></span>
        {horas.map((h) => (
          <div key={h.hora} className={h === pior ? 'hora pior' : 'hora'} onPointerEnter={() => setSobre(h)}>
            <i style={{ height: `${(taxaDeFaltas(h) / topo) * 100}%` }}>{h === pior && <b>{porcento(taxaDeFaltas(h), 0)}</b>}</i>
            <span>{`${h.hora}h`}</span>
          </div>
        ))}
      </div>
      <EmTabela titulo="Faltas por hora" colunas={['Hora', 'Marcados', 'Faltas', 'Taxa']} linhas={horas.map((h) => [`${h.hora}h`, h.marcados, h.faltas, porcento(taxaDeFaltas(h), 1)])} />
    </div>
  );
}
