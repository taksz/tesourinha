import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { criarParede, type Parede } from '../efeitos/parede';
import { useMovimento } from '../ganchos/movimento';
import './Depoimentos.css';

const FALAS = [
  { texto: 'Marquei no ônibus, cheguei e já sentei.', quem: 'Caio, degradê com Davi' },
  { texto: 'Pedi dois na lateral e saiu dois mesmo.', quem: 'Renato, corte social com Nando' },
  { texto: 'Levei meu filho. Ele não chorou, eu quase.', quem: 'Lívia, corte social com Rafa' },
];

const Seta = ({ d }: { d: string }) => <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={d} /></svg>;

export function Depoimentos() {
  const { ligado } = useMovimento();
  const tela = useRef<HTMLCanvasElement>(null);
  const parede = useRef<Parede | null>(null);
  const [indice, setIndice] = useState(0);
  const fala = FALAS[indice];

  useEffect(() => {
    if (!tela.current) return;
    parede.current = criarParede(tela.current, { animar: ligado });
    return () => {
      parede.current?.destruir();
      parede.current = null;
    };
  }, [ligado]);

  function trocar(passo: number) {
    setIndice((i) => (i + passo + FALAS.length) % FALAS.length);
    if (ligado) parede.current?.onda();
  }
  function acender(evento: PointerEvent<HTMLElement>) {
    const area = evento.currentTarget.getBoundingClientRect();
    parede.current?.tocar(evento.clientX - area.left, evento.clientY - area.top);
  }

  return (
    <section className="parede" aria-label="Depoimentos" onPointerMove={acender}>
      <canvas ref={tela} aria-hidden="true" />
      <div className="placa">
        <div aria-live="polite">
          <figure key={indice}>
            <blockquote>{fala.texto}</blockquote>
            <figcaption>{fala.quem}</figcaption>
          </figure>
        </div>
        <div className="setas">
          <button type="button" aria-label="Depoimento anterior" onClick={() => trocar(-1)}><Seta d="M17 10H3M9 4l-6 6 6 6" /></button>
          <button type="button" aria-label="Próximo depoimento" onClick={() => trocar(1)}><Seta d="M3 10h14M11 4l6 6-6 6" /></button>
        </div>
        <p className="nota">Depoimentos inventados para este projeto</p>
      </div>
    </section>
  );
}
