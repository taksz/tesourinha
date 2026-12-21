import { useLayoutEffect, useState, type ReactNode } from 'react';
import { ContextoDoMovimento } from './movimento';

const CHAVE = 'tesourinha:movimento';

// O armazenamento pode estar bloqueado (aba anônima); nesse caso vale a escolha do sistema.
function lerEscolha(): boolean {
  try {
    const salvo = localStorage.getItem(CHAVE);
    if (salvo !== null) return salvo === 'sim';
  } catch { /* segue com o sistema */ }
  return !matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function MovimentoProvider({ children }: { children: ReactNode }) {
  const [ligado, setLigado] = useState(lerEscolha);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('calmo', !ligado);
  }, [ligado]);

  function alternar() {
    setLigado(!ligado);
    try {
      localStorage.setItem(CHAVE, ligado ? 'nao' : 'sim');
    } catch { /* a escolha vale só nesta visita */ }
  }

  return <ContextoDoMovimento value={{ ligado, alternar }}>{children}</ContextoDoMovimento>;
}
