import { ehProprio } from '../catalogo/proprio';
import { gerarCodigo, HorarioOcupado, inventarDia, type FonteAgenda } from './fonte';
import { ehReserva } from './guardadas';
import { cabe } from './horarios';
import type { Dia, IdBarbeiro, Ocupacao, Pedido, Reserva } from './tipos';

const CHAVE = 'tesourinha:reservas-demo';

/** Posição fixa para cada barbeiro próprio, para a agenda inventada não mudar a cada visita. */
function posicao(id: string): number {
  let soma = 7;
  for (const letra of id) soma = (soma * 31 + letra.charCodeAt(0)) % 9973;
  return 3 + soma;
}

function lerGuardadas(): Reserva[] {
  try {
    const salvas: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '[]');
    return Array.isArray(salvas) ? salvas.filter(ehReserva) : [];
  } catch {
    return [];
  }
}

interface Opcoes {
  base: FonteAgenda;
  /** Barbeiros cadastrados pelo visitante, lidos na hora de cada carga. */
  barbeirosProprios: () => readonly IdBarbeiro[];
}

/**
 * Junta a agenda real com o que o visitante cadastrou na demonstração. Pedido com barbeiro
 * ou serviço próprio fica neste navegador, porque a API não conhece esses itens; o resto vai
 * para a base de sempre.
 */
export function criarFonteMista({ base, barbeirosProprios }: Opcoes): FonteAgenda {
  let locais: Reserva[] = base.duravel ? lerGuardadas() : [];

  function guardar() {
    if (!base.duravel) return;
    try {
      localStorage.setItem(CHAVE, JSON.stringify(locais));
    } catch {
      // Armazenamento bloqueado: as reservas de demonstração valem enquanto a página estiver aberta
    }
  }

  async function carregar(dias: readonly Dia[]): Promise<Ocupacao> {
    const ocupacao = await base.carregar(dias);
    const proprios = barbeirosProprios();
    for (const dia of dias) {
      const doDia = (ocupacao[dia] ??= {});
      for (const id of proprios) doDia[id] = inventarDia(dia, posicao(id));
      for (const r of locais) {
        const ocupados = doDia[r.barbeiro];
        if (r.dia === dia && ocupados) doDia[r.barbeiro] = [...ocupados, { inicio: r.inicio, tamanho: r.tamanho }];
      }
    }
    return ocupacao;
  }

  return {
    duravel: base.duravel,
    carregar,
    async reservar(pedido: Pedido) {
      if (!ehProprio(pedido.barbeiro) && !ehProprio(pedido.servico)) return base.reservar(pedido);
      const ocupados = (await carregar([pedido.dia]))[pedido.dia]?.[pedido.barbeiro];
      if (!ocupados || !cabe(ocupados, pedido.inicio, pedido.tamanho)) throw new HorarioOcupado();
      let codigo = gerarCodigo();
      while (locais.some((r) => r.codigo === codigo)) codigo = gerarCodigo();
      const reserva = { ...pedido, codigo };
      locais = [...locais, reserva];
      guardar();
      return reserva;
    },
    async cancelar(codigo) {
      if (!locais.some((r) => r.codigo === codigo)) return base.cancelar(codigo);
      locais = locais.filter((r) => r.codigo !== codigo);
      guardar();
    },
  };
}
