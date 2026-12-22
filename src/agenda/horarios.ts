import type { Dia, Faixa, IdBarbeiro, Ocupacao, Vaga } from './tipos';

const ABERTURA = 9 * 60;
const MINUTOS_DO_BLOCO = 30;
/** Das 9h às 19h, em blocos de 30 minutos. */
export const BLOCOS_DO_DIA = 20;

const TURNOS = [
  { nome: 'Manhã', ate: 6 },
  { nome: 'Tarde', ate: 18 },
  { nome: 'Noite', ate: BLOCOS_DO_DIA },
];

export const blocos = (minutos: number) => Math.ceil(minutos / MINUTOS_DO_BLOCO);

export function formatarHora(bloco: number): string {
  const total = ABERTURA + bloco * MINUTOS_DO_BLOCO;
  const minutos = total % 60;
  return `${Math.floor(total / 60)}h${minutos === 0 ? '' : String(minutos).padStart(2, '0')}`;
}

/** O atendimento inteiro cabe, sem encostar em outro nem passar do fechamento? */
export function cabe(ocupados: readonly Faixa[], inicio: number, tamanho: number): boolean {
  if (inicio < 0 || inicio + tamanho > BLOCOS_DO_DIA) return false;
  return ocupados.every((o) => inicio + tamanho <= o.inicio || inicio >= o.inicio + o.tamanho);
}

/**
 * Horários livres do dia. Com `barbeiro` nulo, vale o primeiro que puder atender.
 * `permitidos`, quando vem, limita a quem faz o serviço escolhido.
 */
export function vagasDoDia(dia: Record<IdBarbeiro, Faixa[]> | undefined, barbeiro: IdBarbeiro | null, tamanho: number, permitidos?: readonly IdBarbeiro[]): Vaga[] {
  if (!dia) return [];
  const candidatos = Object.entries(dia).filter(([id]) => (barbeiro === null || id === barbeiro) && (!permitidos || permitidos.includes(id)));
  const vagas: Vaga[] = [];
  for (let inicio = 0; inicio < BLOCOS_DO_DIA; inicio++) {
    const quem = candidatos.find(([, ocupados]) => cabe(ocupados, inicio, tamanho));
    if (quem) vagas.push({ inicio, barbeiro: quem[0] });
  }
  return vagas;
}

export function primeiraVaga(ocupacao: Ocupacao, dias: readonly Dia[], barbeiro: IdBarbeiro | null, tamanho: number, permitidos?: readonly IdBarbeiro[]): (Vaga & { dia: Dia }) | null {
  for (const dia of dias) {
    const vaga = vagasDoDia(ocupacao[dia], barbeiro, tamanho, permitidos)[0];
    if (vaga) return { ...vaga, dia };
  }
  return null;
}

export function porTurno(vagas: readonly Vaga[]): { nome: string; vagas: Vaga[] }[] {
  let de = 0;
  return TURNOS.map(({ nome, ate }) => {
    const doTurno = vagas.filter((v) => v.inicio >= de && v.inicio < ate);
    de = ate;
    return { nome, vagas: doTurno };
  }).filter((t) => t.vagas.length > 0);
}
