import { useRef } from 'react';
import { limitar } from '../efeitos/comum';
import foto from '../fotos/salao.webp';
import { useMovimento } from '../ganchos/movimento';
import { useRolagem } from '../ganchos/useRolagem';
import './Salao.css';

/** As luzes do salão acendem conforme a foto chega ao meio da tela. */
export function Salao() {
  const { ligado } = useMovimento();
  const secao = useRef<HTMLElement>(null);
  useRolagem(() => {
    if (!secao.current) return;
    const caminho = (innerHeight * 0.85 - secao.current.getBoundingClientRect().top) / (innerHeight * 0.7);
    secao.current.style.setProperty('--apagada', ligado ? (0.9 - 0.8 * limitar(caminho)).toFixed(3) : '0.12');
  });
  return (
    <section className="salao" ref={secao}>
      <img src={foto} width={1800} height={1125} loading="lazy" alt="Fileira de cadeiras de barbeiro sob luminárias acesas" />
      <h2>A luz fica acesa até as 19h</h2>
    </section>
  );
}
