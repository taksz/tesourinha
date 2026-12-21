import type { Dia } from './tipos';

// Feriados nacionais de data fixa (mês-dia). Os móveis, como o Carnaval, ficam de fora.
const FERIADOS = new Set(['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25']);
const UM_DIA = 24 * 60 * 60 * 1000;

// Meio-dia em UTC: a data não muda com o fuso nem com horário de verão.
const paraData = (dia: Dia) => new Date(`${dia}T12:00:00Z`);
const paraDia = (data: Date): Dia => data.toISOString().slice(0, 10);

export function hojeEmBrasilia(agora = new Date()): Dia {
  const partes = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(agora);
  const parte = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';
  return `${parte('year')}-${parte('month')}-${parte('day')}`;
}

export const diaSeguinte = (dia: Dia) => paraDia(new Date(paraData(dia).getTime() + UM_DIA));
export const ehSegunda = (dia: Dia) => paraData(dia).getUTCDay() === 1;

/** Próximos dias de atendimento a partir de amanhã, sem domingos e feriados. */
export function proximosDias(hoje: Dia, quantos: number): Dia[] {
  const dias: Dia[] = [];
  for (let data = new Date(paraData(hoje).getTime() + UM_DIA); dias.length < quantos; data = new Date(data.getTime() + UM_DIA)) {
    const dia = paraDia(data);
    if (data.getUTCDay() !== 0 && !FERIADOS.has(dia.slice(5))) dias.push(dia);
  }
  return dias;
}

const formatar = (dia: Dia, opcoes: Intl.DateTimeFormatOptions) => paraData(dia).toLocaleDateString('pt-BR', { timeZone: 'UTC', ...opcoes });

export const diaCurto = (dia: Dia) => formatar(dia, { weekday: 'short' }).replace('.', '');
export const diaLongo = (dia: Dia) => formatar(dia, { weekday: 'long', day: 'numeric', month: 'long' });
/** Como "19 de dez.". */
export const diaEMes = (dia: Dia) => formatar(dia, { day: 'numeric', month: 'short' });
/** Como "19/12". */
export const diaNumerico = (dia: Dia) => `${dia.slice(8)}/${dia.slice(5, 7)}`;
export const numeroDoDia = (dia: Dia) => String(Number(dia.slice(8)));
