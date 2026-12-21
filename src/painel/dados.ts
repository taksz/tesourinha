import { criarPedidor } from '../agenda/http';
import type { Dia, Faixa, IdBarbeiro } from '../agenda/tipos';

export const PERIODOS = [1, 4, 8] as const;
export type Semanas = (typeof PERIODOS)[number];

export interface Comparado {
  valor: number;
  /** O mesmo número no período anterior, de igual tamanho. */
  antes: number;
}

export interface DiaDeMovimento {
  dia: Dia;
  atendimentos: number;
  faturamento: number;
  /** Média dos últimos 6 dias de atendimento. */
  media: number;
}

export interface HoraDePico {
  /** 0 é segunda, 5 é sábado. */
  dia_da_semana: number;
  hora: number;
  /** De 0 a 1; nulo se esse dia da semana não abriu no período. */
  ocupacao: number | null;
}

export interface FaltasDaHora {
  hora: number;
  marcados: number;
  faltas: number;
}

export interface DadosDoPainel {
  periodo: { de: Dia; ate: Dia; dias_abertos: number };
  resumo: Record<'faturamento' | 'atendimentos' | 'ticket' | 'ocupacao' | 'faltas', Comparado> & { perdido_com_faltas: number };
  por_dia: DiaDeMovimento[];
  pico: HoraDePico[];
  servicos: { servico: string; atendimentos: number; faturamento: number }[];
  barbeiros: { barbeiro: IdBarbeiro; atendimentos: number; faturamento: number; ocupacao: number; faltas: number }[];
  faltas_por_hora: FaltasDaHora[];
  dias_da_agenda: Dia[];
}

export type ItemDoDia = Faixa & ({ tipo: 'reserva'; servico: string; situacao: 'marcada' | 'atendida' | 'faltou' } | { tipo: 'bloqueio'; id: number });

export interface FonteDoPainel {
  painel(semanas: Semanas): Promise<DadosDoPainel>;
  dia(dia: Dia): Promise<Record<IdBarbeiro, ItemDoDia[]>>;
  bloquear(trecho: Faixa & { barbeiro: IdBarbeiro; dia: Dia }): Promise<void>;
  liberar(id: number): Promise<void>;
}

export function criarFonteDoPainel(endereco: string): FonteDoPainel {
  const pedir = criarPedidor(endereco);
  return {
    painel: async (semanas) => (await (await pedir(`painel?semanas=${semanas}`)).json()) as DadosDoPainel,
    dia: async (dia) => (await (await pedir(`painel/dia?dia=${dia}`)).json()) as Record<IdBarbeiro, ItemDoDia[]>,
    bloquear: async (trecho) => void (await pedir('bloqueios', trecho)),
    liberar: async (id) => void (await pedir(`bloqueios/${id}/liberar`, null)),
  };
}
