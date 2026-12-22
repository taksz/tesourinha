import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { problemaDoArquivo } from '../../catalogo/imagem';

export function Campo({ rotulo, dica, children }: { rotulo: string; dica?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      {children(id)}
      {dica && <small>{dica}</small>}
    </div>
  );
}

/** Escolha de foto com prévia. Só confere o tipo e o tamanho; quem salva reduz e guarda. */
export function CampoFoto({ rotulo, atual, arquivo, aoEscolher }: { rotulo: string; atual?: string; arquivo: File | null; aoEscolher: (arquivo: File | null, problema: string | null) => void }) {
  const id = useId();
  // A prévia nasce na escolha do arquivo; a anterior é liberada a cada troca
  const [previa, setPrevia] = useState<{ de: File; url: string } | null>(null);
  const ultima = useRef<string | null>(null);
  useEffect(() => () => { if (ultima.current) URL.revokeObjectURL(ultima.current); }, []);
  const mostrar = (arquivo && previa?.de === arquivo ? previa.url : null) ?? atual;
  return (
    <div className="campo foto">
      <span className="rotulo" id={`${id}-r`}>{rotulo}</span>
      <div className="escolha-foto">
        {mostrar ? <img src={mostrar} alt="" width={72} height={72} /> : <span className="sem-foto" aria-hidden="true" />}
        <input
          id={id}
          className="oculto"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-labelledby={`${id}-r ${id}-b`}
          onChange={(e) => {
            const escolhido = e.target.files?.[0] ?? null;
            e.target.value = '';
            if (!escolhido) return;
            const problema = problemaDoArquivo(escolhido);
            if (previa) URL.revokeObjectURL(previa.url);
            const url = problema ? null : URL.createObjectURL(escolhido);
            ultima.current = url;
            setPrevia(url ? { de: escolhido, url } : null);
            aoEscolher(problema ? null : escolhido, problema);
          }}
        />
        <label className="ficha" htmlFor={id} id={`${id}-b`}>{mostrar ? 'Trocar foto' : 'Escolher foto'}</label>
      </div>
      <small>JPG, PNG ou WebP, até 15 MB. A foto é reduzida e os dados de localização saem.</small>
    </div>
  );
}

export function Marcas({ legenda, opcoes, marcadas, aoMudar }: { legenda: string; opcoes: readonly { id: string; nome: string }[]; marcadas: readonly string[]; aoMudar: (ids: string[]) => void }) {
  return (
    <fieldset className="campo">
      <legend>{legenda}</legend>
      {opcoes.length === 0 ? <small>Nenhum cadastrado ainda.</small> : (
        <div className="marcas">
          {opcoes.map((o) => (
            <label key={o.id}>
              <input type="checkbox" checked={marcadas.includes(o.id)} onChange={(e) => aoMudar(e.target.checked ? [...marcadas, o.id] : marcadas.filter((m) => m !== o.id))} />
              {o.nome}
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
