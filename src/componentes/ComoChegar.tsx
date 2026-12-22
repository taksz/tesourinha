import { useEffect, useRef, type PointerEvent } from 'react';
import { criarMapa, type Mapa } from '../efeitos/mapa';
import { useMovimento } from '../ganchos/movimento';
import './ComoChegar.css';

export function ComoChegar() {
  const { ligado } = useMovimento();
  const tela = useRef<HTMLCanvasElement>(null);
  const mapa = useRef<Mapa | null>(null);

  useEffect(() => {
    if (!tela.current) return;
    mapa.current = criarMapa(tela.current, { animar: ligado });
    return () => {
      mapa.current?.destruir();
      mapa.current = null;
    };
  }, [ligado]);

  function olhar(evento: PointerEvent<HTMLElement>) {
    if (evento.pointerType !== 'mouse') return;
    const area = evento.currentTarget.getBoundingClientRect();
    mapa.current?.olhar((evento.clientX - area.left) / area.width - 0.5, (evento.clientY - area.top) / area.height - 0.5);
  }

  return (
    <section className="visita" id="como-chegar" onPointerMove={olhar}>
      <canvas ref={tela} role="img" aria-label="Mapa noturno: um carro desce o Eixinho Norte, faz a volta na tesourinha, segue pela rua do comércio e para na CLN 417, bloco B" />
      <div className="endereco">
        <h2>Faça a tesourinha</h2>
        <p>Desça o Eixinho, dê a volta na alça e siga até a CLN 417, bloco B, loja 10. Tem vaga na frente.</p>
        <dl className="num">
          <div><dt>Segunda a sábado</dt><dd>9h às 19h</dd></div>
          <div><dt>Domingo</dt><dd>Fechado</dd></div>
        </dl>
        <button type="button" className="link" onClick={() => mapa.current?.repetir()}>{ligado ? 'Ver o caminho de novo' : 'Ver o caminho'}</button>
      </div>
    </section>
  );
}
