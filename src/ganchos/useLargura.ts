import { useEffect, useRef, useState } from 'react';

/** Largura do elemento, atualizada quando ele muda de tamanho. */
export function useLargura<T extends HTMLElement>(inicial = 960) {
  const elemento = useRef<T>(null);
  const [largura, setLargura] = useState(inicial);
  useEffect(() => {
    const alvo = elemento.current;
    if (!alvo || typeof ResizeObserver === 'undefined') return;
    const observador = new ResizeObserver(([entrada]) => setLargura(Math.round(entrada.contentRect.width)));
    observador.observe(alvo);
    return () => observador.disconnect();
  }, []);
  return [elemento, largura] as const;
}
