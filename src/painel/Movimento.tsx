import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { diaCurto, diaEMes, diaLongo, diaNumerico, ehSegunda, numeroDoDia } from '../agenda/calendario';
import { useLargura } from '../ganchos/useLargura';
import { marcasDoEixo, reais } from './contas';
import type { DiaDeMovimento } from './dados';
import { EmTabela } from './EmTabela';

const MARGEM = { esquerda: 64, direita: 8, topo: 12, base: 30 };
const COLUNA_MAXIMA = 24;

/** Coluna com o topo arredondado e a base reta, presa à linha do zero. */
function coluna(x: number, largura: number, topo: number, base: number) {
  const r = Math.min(4, largura / 2, base - topo);
  return `M${x} ${base}V${topo + r}Q${x} ${topo} ${x + r} ${topo}H${x + largura - r}Q${x + largura} ${topo} ${x + largura} ${topo + r}V${base}Z`;
}

const descrever = (d: DiaDeMovimento) => `${diaLongo(d.dia)}: ${reais(d.faturamento)}, ${d.atendimentos} atendimentos, média de ${reais(Math.round(d.media))}`;

export function Movimento({ dias }: { dias: readonly DiaDeMovimento[] }) {
  const [area, largura] = useLargura<HTMLDivElement>();
  const [escolhido, setEscolhido] = useState(dias.length - 1);
  const [sobre, setSobre] = useState<number | null>(null);
  const [focado, setFocado] = useState(false);
  if (dias.length === 0) return <p className="nota">Sem dias de atendimento no período.</p>;

  const indice = Math.min(escolhido, dias.length - 1);
  const altura = largura < 600 ? 240 : 300;
  const marcas = marcasDoEixo(Math.max(...dias.map((d) => Math.max(d.faturamento, d.media))));
  const topoDoEixo = marcas[marcas.length - 1];
  const faixa = (largura - MARGEM.esquerda - MARGEM.direita) / dias.length;
  const espessura = Math.min(COLUNA_MAXIMA, faixa * 0.7);
  const base = altura - MARGEM.base;
  const y = (valor: number) => base - (valor / topoDoEixo) * (base - MARGEM.topo);
  const centro = (i: number) => MARGEM.esquerda + faixa * (i + 0.5);
  const media = dias.map((d, i) => `${i ? 'L' : 'M'}${centro(i).toFixed(1)} ${y(d.media).toFixed(1)}`).join('');
  // Semana curta: todo dia tem nome. Período longo: só as segundas, sem encavalar.
  const rotulos = dias.length <= 7
    ? dias.map((d, i) => ({ i, texto: `${diaCurto(d.dia)} ${numeroDoDia(d.dia)}` }))
    : dias.flatMap((d, i) => (ehSegunda(d.dia) ? [{ i, texto: diaNumerico(d.dia) }] : [])).filter((_, n) => faixa * 6 >= 44 || n % 2 === 0);
  const ativo = sobre ?? (focado ? indice : null);
  const dia = ativo === null ? null : dias[ativo];

  function apontar(evento: PointerEvent<SVGSVGElement>) {
    const x = evento.clientX - evento.currentTarget.getBoundingClientRect().left;
    setSobre(Math.max(0, Math.min(dias.length - 1, Math.floor((x - MARGEM.esquerda) / faixa))));
  }
  function teclar(evento: KeyboardEvent) {
    const destino = { ArrowLeft: indice - 1, ArrowRight: indice + 1, Home: 0, End: dias.length - 1 }[evento.key];
    if (destino === undefined) return;
    evento.preventDefault();
    setSobre(null);
    setEscolhido(Math.max(0, Math.min(dias.length - 1, destino)));
  }

  return (
    <div className="movimento">
      <div className="legenda" aria-hidden="true">
        <span><i className="chave-coluna" />Faturamento do dia</span>
        <span><i className="chave-linha" />Média dos últimos 6 dias</span>
      </div>
      <div className="area-do-grafico" ref={area}>
        <svg
          width={largura} height={altura} role="slider" tabIndex={0} aria-orientation="horizontal"
          aria-label="Faturamento por dia. Use as setas para percorrer os dias"
          aria-valuemin={0} aria-valuemax={dias.length - 1} aria-valuenow={indice} aria-valuetext={descrever(dias[indice])}
          onPointerMove={apontar} onPointerLeave={() => setSobre(null)} onKeyDown={teclar} onFocus={() => setFocado(true)} onBlur={() => setFocado(false)}
        >
          {marcas.map((m) => (
            <g key={m} className="marca">
              <line x1={MARGEM.esquerda} x2={largura - MARGEM.direita} y1={y(m)} y2={y(m)} />
              <text x={MARGEM.esquerda - 10} y={y(m)} dy="0.32em" textAnchor="end">{reais(m)}</text>
            </g>
          ))}
          {dias.map((d, i) => d.faturamento > 0 && (
            <path key={d.dia} className={i === ativo ? 'coluna ativa' : 'coluna'} d={coluna(centro(i) - espessura / 2, espessura, y(d.faturamento), base)} />
          ))}
          <path className="linha-media" d={media} />
          {rotulos.map(({ i, texto }) => <text key={i} className="rotulo" x={centro(i)} y={altura - 8} textAnchor="middle">{texto}</text>)}
        </svg>
        {dia && ativo !== null && (
          <div className="dica num" style={{ left: Math.max(90, Math.min(largura - 90, centro(ativo))), top: Math.min(y(dia.faturamento), y(dia.media)) }} aria-hidden="true">
            <strong>{reais(dia.faturamento)}</strong>
            <span>{`${diaCurto(dia.dia)}, ${diaEMes(dia.dia)}`}</span>
            <span><i className="chave-linha" />{`Média ${reais(Math.round(dia.media))}`}</span>
            <span>{`${dia.atendimentos} atendimentos`}</span>
          </div>
        )}
      </div>
      <EmTabela
        titulo="Faturamento por dia"
        colunas={['Dia', 'Faturamento', 'Atendimentos', 'Média de 6 dias']}
        linhas={dias.map((d) => [`${diaCurto(d.dia)}, ${diaEMes(d.dia)}`, reais(d.faturamento), d.atendimentos, reais(Math.round(d.media))])}
      />
    </div>
  );
}
