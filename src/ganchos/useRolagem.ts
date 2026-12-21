import { useEffect, useEffectEvent } from 'react';

/** Chama `aoRolar` no máximo uma vez por quadro, ao rolar ou mudar o tamanho da janela. */
export function useRolagem(aoRolar: () => void) {
  const rolou = useEffectEvent(aoRolar);
  useEffect(() => {
    let quadro = 0;
    const pedir = () => {
      quadro ||= requestAnimationFrame(() => {
        quadro = 0;
        rolou();
      });
    };
    pedir();
    addEventListener('scroll', pedir, { passive: true });
    addEventListener('resize', pedir);
    return () => {
      cancelAnimationFrame(quadro);
      removeEventListener('scroll', pedir);
      removeEventListener('resize', pedir);
    };
  }, []);
}
