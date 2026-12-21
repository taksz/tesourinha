import { createContext, useContext } from 'react';

export interface Movimento {
  /** Falso quando o sistema ou a pessoa pediu menos animação. */
  ligado: boolean;
  alternar: () => void;
}

export const ContextoDoMovimento = createContext<Movimento>({ ligado: true, alternar: () => undefined });
export const useMovimento = () => useContext(ContextoDoMovimento);
