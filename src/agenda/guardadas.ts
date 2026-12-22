import type { Dia, Reserva } from './tipos';

const CHAVE = 'tesourinha:reservas';

export function ehReserva(valor: unknown): valor is Reserva {
  if (typeof valor !== 'object' || valor === null) return false;
  const r = valor as Record<string, unknown>;
  return ['codigo', 'servico', 'barbeiro', 'dia'].every((campo) => typeof r[campo] === 'string') && ['inicio', 'tamanho'].every((campo) => typeof r[campo] === 'number');
}

/** Reservas deste navegador que ainda não passaram. Não há dado pessoal: só código, serviço e horário. */
export function lerReservas(hoje: Dia): Reserva[] {
  try {
    const guardadas: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '[]');
    return Array.isArray(guardadas) ? guardadas.filter(ehReserva).filter((r) => r.dia >= hoje) : [];
  } catch {
    return [];
  }
}

export function guardarReservas(reservas: readonly Reserva[]) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(reservas));
  } catch {
    // Armazenamento bloqueado: os códigos valem enquanto a página estiver aberta
  }
}
