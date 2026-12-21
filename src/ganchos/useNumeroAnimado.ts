import { useEffect, useRef, useState } from 'react';
import { useMovimento } from './movimento';

/** Leva o número até o alvo em 400 ms. */
export function useNumeroAnimado(alvo: number): number {
  const { ligado } = useMovimento();
  const [valor, setValor] = useState(alvo);
  const mostrado = useRef(alvo);

  useEffect(() => {
    const de = mostrado.current, inicio = performance.now();
    let quadro = requestAnimationFrame(function passo(agora) {
      const p = ligado ? Math.min(1, Math.max(0, (agora - inicio) / 400)) : 1;
      mostrado.current = de + (alvo - de) * (1 - (1 - p) ** 3);
      setValor(Math.round(mostrado.current));
      if (p < 1) quadro = requestAnimationFrame(passo);
    });
    return () => cancelAnimationFrame(quadro);
  }, [alvo, ligado]);

  return valor;
}
