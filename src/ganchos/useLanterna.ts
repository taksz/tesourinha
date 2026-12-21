import { useEffect, useRef } from 'react';
import { aproximar } from '../efeitos/comum';
import { useMovimento } from './movimento';

/** Luz que segue o ponteiro (ou o foco do teclado) com um pequeno atraso. De 0 a 1 na área. */
export function useLanterna() {
  const { ligado } = useMovimento();
  const lanterna = useRef<HTMLDivElement>(null);
  const luz = useRef({ x: 0.18, y: 0.4, alvoX: 0.18, alvoY: 0.4, quadro: 0 });

  useEffect(() => {
    const estado = luz.current;
    return () => {
      cancelAnimationFrame(estado.quadro);
      estado.quadro = 0;
    };
  }, []);

  function apontar(x: number, y: number) {
    const l = luz.current;
    l.alvoX = x;
    l.alvoY = y;
    if (l.quadro) return;
    let antes = performance.now();
    l.quadro = requestAnimationFrame(function passo(agora) {
      const parte = ligado ? aproximar(Math.min(0.05, (agora - antes) / 1000), 14) : 1;
      antes = agora;
      l.x += (l.alvoX - l.x) * parte;
      l.y += (l.alvoY - l.y) * parte;
      lanterna.current?.style.setProperty('--lx', `${l.x * 100}%`);
      lanterna.current?.style.setProperty('--ly', `${l.y * 100}%`);
      l.quadro = Math.hypot(l.alvoX - l.x, l.alvoY - l.y) > 0.001 ? requestAnimationFrame(passo) : 0;
    });
  }

  return { lanterna, apontar };
}
