/** Dia no formato AAAA-MM-DD. */
export type Dia = string;
export type IdBarbeiro = string;

/** Trecho ocupado, em blocos de 30 minutos contados a partir da abertura (9h = 0). */
export interface Faixa {
  inicio: number;
  tamanho: number;
}

export type Ocupacao = Record<Dia, Record<IdBarbeiro, Faixa[]>>;

/** Início possível de um atendimento e quem atende. */
export interface Vaga {
  inicio: number;
  barbeiro: IdBarbeiro;
}

export interface Pedido extends Vaga {
  servico: string;
  dia: Dia;
  tamanho: number;
}

export interface Reserva extends Pedido {
  codigo: string;
}
