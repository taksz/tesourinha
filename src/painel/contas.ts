import type { Comparado, FaltasDaHora, HoraDePico } from './dados';

const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const nomeDaSemana = (dia: number) => DIAS[dia] ?? '';

export const reais = (valor: number, centavos = false) =>
  `R$ ${valor.toLocaleString('pt-BR', { minimumFractionDigits: centavos ? 2 : 0, maximumFractionDigits: centavos ? 2 : 0 })}`;

export const porcento = (parte: number, casas = 0) => `${(parte * 100).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`;

/** Mudança em relação ao período anterior. Taxas mudam em pontos percentuais. Nulo se não há com o que comparar. */
export function variacao({ valor, antes }: Comparado, unidade: 'porcento' | 'pontos' = 'porcento'): string | null {
  if (antes === 0) return null;
  const mudou = Math.round((unidade === 'pontos' ? valor - antes : valor / antes - 1) * 100);
  if (mudou === 0) return 'igual';
  const numero = `${mudou > 0 ? '+' : '−'}${Math.abs(mudou)}`;
  return unidade === 'pontos' ? `${numero} ${Math.abs(mudou) === 1 ? 'ponto' : 'pontos'}` : `${numero}%`;
}

/** Marcas redondas (1, 2 ou 5 vezes uma potência de 10), no máximo cinco intervalos. */
export function marcasDoEixo(maximo: number): number[] {
  if (maximo <= 0) return [0, 1];
  let passo = 1;
  for (let i = 0; maximo / passo > 5; i++) passo = [1, 2, 5][i % 3] * 10 ** Math.floor(i / 3);
  return Array.from({ length: Math.ceil(maximo / passo) + 1 }, (_, i) => i * passo);
}

/** Faixa de 0 a 4, de 20 em 20 por cento. */
export const classeDaOcupacao = (ocupacao: number) => Math.min(4, Math.floor(ocupacao * 5 + 1e-9));

export function fraseDoPico(pico: readonly HoraDePico[]): { titulo: string; texto: string } {
  const abertos = pico.flatMap((p) => (p.ocupacao === null ? [] : [{ ...p, ocupacao: p.ocupacao }]));
  if (abertos.length === 0) return { titulo: 'Horários de pico', texto: 'Ainda não há movimento neste período.' };
  const cheio = abertos.reduce((a, b) => (b.ocupacao > a.ocupacao ? b : a)), vazio = abertos.reduce((a, b) => (b.ocupacao < a.ocupacao ? b : a));
  return {
    titulo: `${nomeDaSemana(cheio.dia_da_semana)} às ${cheio.hora}h é quando mais enche`,
    texto: `${porcento(cheio.ocupacao)} das cadeiras ocupadas. O horário mais vazio é ${nomeDaSemana(vazio.dia_da_semana).toLowerCase()} às ${vazio.hora}h, com ${porcento(vazio.ocupacao)}.`,
  };
}

export const taxaDeFaltas = ({ marcados, faltas }: Pick<FaltasDaHora, 'marcados' | 'faltas'>) => (marcados ? faltas / marcados : 0);

export function mediaDeFaltas(horas: readonly FaltasDaHora[]): number {
  return taxaDeFaltas({ marcados: horas.reduce((t, h) => t + h.marcados, 0), faltas: horas.reduce((t, h) => t + h.faltas, 0) });
}

// Com poucos atendimentos, uma falta a mais já parece um padrão
const MINIMO_PARA_CONCLUIR = 20;
const DIFERENCA_CLARA = 1.8;

/** Pior horário de faltas, só quando a diferença para a média é clara. */
export function piorHoraDeFaltas(horas: readonly FaltasDaHora[]): { hora: FaltasDaHora; vezes: number } | null {
  const media = mediaDeFaltas(horas), confiaveis = horas.filter((h) => h.marcados >= MINIMO_PARA_CONCLUIR);
  if (!media || confiaveis.length === 0) return null;
  const hora = confiaveis.reduce((a, b) => (taxaDeFaltas(b) > taxaDeFaltas(a) ? b : a)), vezes = taxaDeFaltas(hora) / media;
  return vezes >= DIFERENCA_CLARA ? { hora, vezes } : null;
}

export function fraseDasFaltas(horas: readonly FaltasDaHora[]): { titulo: string; texto: string } {
  const pior = piorHoraDeFaltas(horas), media = porcento(mediaDeFaltas(horas), 1);
  if (!pior) return { titulo: 'Faltas espalhadas pelo dia', texto: `Em média, ${media} dos clientes marcados não aparecem.` };
  const vezes = (Math.round(pior.vezes * 2) / 2).toLocaleString('pt-BR');
  return { titulo: `Às ${pior.hora.hora}h, falta-se ${vezes} vezes mais`, texto: `${porcento(taxaDeFaltas(pior.hora), 1)} de faltas nesse horário, contra ${media} no dia todo.` };
}
