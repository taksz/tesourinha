import { useEffect, useRef, useState } from 'react';
import { abrirEmPecas } from '../efeitos/pecas';
import { useMovimento } from '../ganchos/movimento';

/** Foto que ocupa a área toda e troca peça por peça, como azulejos. */
export function FotoEmPecas({ foto, alt }: { foto: string; alt: string }) {
  const { ligado } = useMovimento();
  const camada = useRef<HTMLDivElement>(null);
  const [mostrada, setMostrada] = useState({ foto, alt });

  useEffect(() => {
    if (foto === mostrada.foto) return;
    const pecas = camada.current;
    let vale = true;
    const trocar = async () => {
      const imagem = new Image();
      imagem.src = foto;
      try {
        await imagem.decode();
      } catch {
        return; // sem a foto nova, a anterior continua
      }
      if (vale && ligado && pecas) await Promise.allSettled(abrirEmPecas(pecas, imagem).map((a) => a.finished));
      if (vale) setMostrada({ foto, alt });
    };
    void trocar();
    return () => {
      vale = false;
      pecas?.replaceChildren();
    };
  }, [foto, alt, ligado, mostrada.foto]);

  return (
    <div className="foto-em-pecas">
      <img src={mostrada.foto} alt={mostrada.alt} width={1600} height={1500} decoding="sync" />
      <div ref={camada} aria-hidden="true" />
    </div>
  );
}
