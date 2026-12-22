import { createContext, useContext } from 'react';
import type { BarbeiroVisto, ServicoVisto } from '../catalogo/catalogo';
import type { Dia, IdBarbeiro, Ocupacao, Reserva, Vaga } from './tipos';

export interface Escolha {
  servico: string;
  /** Nulo quer dizer "qualquer um". */
  barbeiro: IdBarbeiro | null;
  dia: Dia;
  inicio: number | null;
}

export type Carga = { estado: 'carregando' } | { estado: 'erro' } | { estado: 'pronta'; ocupacao: Ocupacao };

export interface EstadoDaAgenda {
  dias: readonly Dia[];
  carga: Carga;
  escolha: Escolha;
  servico: ServicoVisto;
  /** Barbeiros ativos que fazem o serviço escolhido. */
  quemFaz: readonly BarbeiroVisto[];
  /** Horários livres para a escolha atual. */
  vagas: readonly Vaga[];
  /** Horário escolhido, se ainda estiver livre. */
  vaga: Vaga | undefined;
  /** Reserva recém-feita, mostrada no comprovante. */
  confirmada: Reserva | null;
  reservas: readonly Reserva[];
  enviando: boolean;
  aviso: string | null;
  escolher: (mudanca: Partial<Escolha>) => void;
  tentarDeNovo: () => void;
  marcar: () => Promise<void>;
  desmarcar: (codigo: string) => Promise<void>;
}

export const ContextoDaAgenda = createContext<EstadoDaAgenda | null>(null);

export function useAgenda(): EstadoDaAgenda {
  const agenda = useContext(ContextoDaAgenda);
  if (!agenda) throw new Error('useAgenda precisa estar dentro de AgendaProvider');
  return agenda;
}
