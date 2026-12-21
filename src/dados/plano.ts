export interface TipoDePlano {
  id: string;
  nome: string;
  avulso: number;
  mensal: number;
}

export const TIPOS_DE_PLANO: readonly [TipoDePlano, ...TipoDePlano[]] = [
  { id: 'corte', nome: 'Só o corte', avulso: 70, mensal: 120 },
  { id: 'corte-barba', nome: 'Corte e barba', avulso: 105, mensal: 179 },
];

export const MAXIMO_DE_VISITAS = 6;

/** Compara o gasto do mês pagando por visita com o plano mensal. */
export function compararPlano(visitas: number, { avulso: preco, mensal }: Pick<TipoDePlano, 'avulso' | 'mensal'>) {
  const avulso = visitas * preco;
  const melhor = avulso === mensal ? 'igual' : avulso < mensal ? 'avulso' : 'mensal';
  return { avulso, mensal, melhor, diferenca: Math.abs(avulso - mensal) } as const;
}
