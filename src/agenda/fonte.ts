import { BLOCOS_DO_DIA, cabe } from './horarios';
import type { Dia, Faixa, IdBarbeiro, Ocupacao, Pedido, Reserva } from './tipos';

/** De onde vem a agenda: da API ou, sem ela, de uma simulação no próprio navegador. */
export interface FonteAgenda {
  /** As reservas continuam existindo depois de recarregar a página? */
  readonly duravel: boolean;
  carregar(dias: readonly Dia[]): Promise<Ocupacao>;
  reservar(pedido: Pedido): Promise<Reserva>;
  cancelar(codigo: string): Promise<void>;
}

/** A agenda entendeu o pedido e disse não. A mensagem pode ir para a tela. */
export class RecusaDaAgenda extends Error {
  override name = 'RecusaDaAgenda';
}

export class HorarioOcupado extends RecusaDaAgenda {
  override name = 'HorarioOcupado';
  constructor() {
    super('Alguém marcou esse horário agora há pouco. Escolha outro.');
  }
}

export class CodigoDesconhecido extends RecusaDaAgenda {
  override name = 'CodigoDesconhecido';
  constructor() {
    super('Esse código não existe mais.');
  }
}

// Sem 0, 1, I e O, que se confundem ao ditar o código
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DURACOES = [1, 2, 2, 3];

const esperar = (ms: number) => new Promise<void>((pronto) => setTimeout(pronto, ms));

export function gerarCodigo(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `TES-${Array.from(bytes, (b) => LETRAS[b % LETRAS.length]).join('')}`;
}

/** Atendimentos fictícios, sempre iguais para o mesmo dia e barbeiro. */
export function inventarDia(dia: Dia, posicao: number): Faixa[] {
  let semente = Number(dia.slice(8)) * 97 + Number(dia.slice(5, 7)) * 31 + posicao * 1009;
  const sortear = () => (semente = (semente * 16807 + 11) % 2147483647) / 2147483647;
  sortear();
  sortear();
  const faixas: Faixa[] = [];
  for (let inicio = 0; inicio < BLOCOS_DO_DIA; ) {
    if (sortear() < 0.56) {
      const tamanho = Math.min(BLOCOS_DO_DIA - inicio, DURACOES[Math.floor(sortear() * DURACOES.length)] ?? 1);
      faixas.push({ inicio, tamanho });
      inicio += tamanho;
    } else inicio += 1 + Math.floor(sortear() * 2);
  }
  return faixas;
}

export function criarFonteSimulada({ barbeiros, atraso = 450 }: { barbeiros: readonly IdBarbeiro[]; atraso?: number }): FonteAgenda {
  const agenda = new Map<Dia, Record<IdBarbeiro, Faixa[]>>();
  const reservas = new Map<string, Reserva>();

  const doDia = (dia: Dia) => {
    const existente = agenda.get(dia);
    if (existente) return existente;
    const novo = Object.fromEntries(barbeiros.map((id, i) => [id, inventarDia(dia, i)]));
    agenda.set(dia, novo);
    return novo;
  };

  return {
    duravel: false,
    async carregar(dias) {
      await esperar(atraso);
      return structuredClone(Object.fromEntries(dias.map((dia) => [dia, doDia(dia)])));
    },
    async reservar(pedido) {
      await esperar(atraso);
      // Conferir e gravar no mesmo passo, sem espera no meio, impede a marcação dupla
      const ocupados = doDia(pedido.dia)[pedido.barbeiro];
      if (!ocupados || !cabe(ocupados, pedido.inicio, pedido.tamanho)) throw new HorarioOcupado();
      ocupados.push({ inicio: pedido.inicio, tamanho: pedido.tamanho });
      let codigo = gerarCodigo();
      while (reservas.has(codigo)) codigo = gerarCodigo();
      const reserva = { ...pedido, codigo };
      reservas.set(codigo, reserva);
      return reserva;
    },
    async cancelar(codigo) {
      await esperar(atraso);
      const reserva = reservas.get(codigo);
      if (!reserva) throw new CodigoDesconhecido();
      const dia = doDia(reserva.dia);
      dia[reserva.barbeiro] = (dia[reserva.barbeiro] ?? []).filter((f) => f.inicio !== reserva.inicio);
      reservas.delete(codigo);
    },
  };
}
