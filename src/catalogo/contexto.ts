import { createContext, useContext } from 'react';
import { ehProprio, lerMudancas, montarCatalogo, VAZIO, type Catalogo, type Mudancas } from './catalogo';

export const CHAVE_DO_CATALOGO = 'tesourinha:catalogo';

export interface EstadoDoCatalogo {
  catalogo: Catalogo;
  mudancas: Mudancas;
  /** Aplica uma mudança e guarda. Repassa o erro de validação para quem chamou. */
  mudar: (mudanca: (antes: Mudancas) => Mudancas) => void;
  /** Reduz, guarda a foto e devolve o id dela. */
  guardarFoto: (arquivo: File) => Promise<string>;
  descartarFotos: (ids: readonly string[]) => void;
  restaurar: () => Promise<void>;
}

const padrao: EstadoDoCatalogo = {
  catalogo: montarCatalogo(VAZIO, () => undefined),
  mudancas: VAZIO,
  mudar: () => { throw new Error('mudar precisa de CatalogoProvider'); },
  guardarFoto: () => Promise.reject(new Error('guardarFoto precisa de CatalogoProvider')),
  descartarFotos: () => undefined,
  restaurar: () => Promise.resolve(),
};

/** Sem provedor, vale o catálogo original: os componentes funcionam igual nos testes. */
export const ContextoDoCatalogo = createContext<EstadoDoCatalogo>(padrao);

export const useCatalogo = () => useContext(ContextoDoCatalogo);

/** Barbeiros próprios ativos, lidos direto do que está guardado. A agenda consulta isto a cada carga. */
export function barbeirosPropriosGuardados(): string[] {
  try {
    const m = lerMudancas(localStorage.getItem(CHAVE_DO_CATALOGO));
    return Object.entries(m.barbeiros).filter(([id, b]) => ehProprio(id) && b.ativo).map(([id]) => id);
  } catch {
    return [];
  }
}
