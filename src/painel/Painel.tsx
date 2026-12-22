import { useEffect, useState, type ReactNode } from 'react';
import { diaEMes, diaLongo, diaSeguinte } from '../agenda/calendario';
import { Abrindo } from '../componentes/Abrindo';
import { Ficha } from '../componentes/Ficha';
import { useCatalogo } from '../catalogo/contexto';
import { AgendaDoDia } from './AgendaDoDia';
import { fraseDasFaltas, fraseDoPico, porcento, reais, variacao } from './contas';
import { PERIODOS, type Comparado, type DadosDoPainel, type FonteDoPainel, type Semanas } from './dados';
import { Faltas } from './Faltas';
import { Movimento } from './Movimento';
import { Pico } from './Pico';
import './Painel.css';

const nomeDoPeriodo = (s: Semanas) => (s === 1 ? '1 semana' : `${s} semanas`);
const ultimas = (s: Semanas) => (s === 1 ? 'da última semana' : `das últimas ${s} semanas`);
const anteriores = (s: Semanas) => (s === 1 ? 'a semana anterior' : `as ${s} semanas anteriores`);

function usePainel(fonte: FonteDoPainel, semanas: Semanas) {
  const [dados, setDados] = useState<DadosDoPainel | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let vale = true;
    fonte.painel(semanas).then(
      (novos) => { if (vale) { setDados(novos); setFalhou(false); setCarregando(false); } },
      () => { if (vale) { setFalhou(true); setCarregando(false); } },
    );
    return () => { vale = false; };
  }, [fonte, semanas, tentativa]);

  return { dados, falhou, carregando, recarregar: () => { setCarregando(true); setTentativa((n) => n + 1); }, aguardar: () => setCarregando(true) };
}

const Indicador = ({ nome, valor, mudanca, extra }: { nome: string; valor: string; mudanca: string | null; extra?: string }) => (
  <div>
    <dt>{nome}</dt>
    <dd><strong>{valor}</strong><span className="mudanca">{[mudanca, extra].filter(Boolean).join(' · ') || '\u00a0'}</span></dd>
  </div>
);

/** `children` entra no fim da página, aconteça o que acontecer com os números. */
export function Painel({ fonte, children }: { fonte: FonteDoPainel; children?: ReactNode }) {
  const { catalogo } = useCatalogo();
  const { nomeDoBarbeiro, servicoPorId } = catalogo;
  const [semanas, setSemanas] = useState<Semanas>(4);
  const { dados, falhou, carregando, recarregar, aguardar } = usePainel(fonte, semanas);

  function mudarPeriodo(s: Semanas) {
    if (s === semanas) return;
    aguardar();
    setSemanas(s);
  }

  if (!dados) {
    return (
      <main className="painel vazio" id="conteudo">
        {falhou ? (
          <div className="recado" role="alert">
            <p>Não conseguimos abrir o painel agora.</p>
            <button type="button" className="botao" onClick={recarregar}>Tentar de novo</button>
          </div>
        ) : <Abrindo oQue="o painel" />}
        {children}
      </main>
    );
  }

  const { resumo, periodo } = dados;
  const melhorDia = dados.por_dia.reduce((a, b) => (b.faturamento > a.faturamento ? b : a), dados.por_dia[0]);
  const total = dados.servicos.reduce((t, s) => t + s.faturamento, 0);
  const lider = dados.servicos[0];
  const maiorServico = Math.max(1, ...dados.servicos.map((s) => s.faturamento));
  const pico = fraseDoPico(dados.pico), faltas = fraseDasFaltas(dados.faltas_por_hora);
  const anterior = (c: Comparado, formato: (n: number) => string) => (c.antes ? ` (${formato(c.antes)} antes)` : '');

  return (
    <main className={carregando ? 'painel atualizando' : 'painel'} id="conteudo" aria-busy={carregando}>
      <section className="cabeca">
        <div className="filtros">
          <div className="fichas" role="group" aria-label="Período">
            {PERIODOS.map((s) => <Ficha key={s} ativa={s === semanas} onClick={() => mudarPeriodo(s)}>{nomeDoPeriodo(s)}</Ficha>)}
          </div>
          <p className="nota num">{`${diaEMes(periodo.de)} a ${diaEMes(periodo.ate)}, ${periodo.dias_abertos} dias abertos. Dados simulados para a demonstração.`}</p>
          {falhou && <p className="aviso" role="alert">Não deu para atualizar. <button type="button" className="link" onClick={recarregar}>Tentar de novo</button></p>}
        </div>
        <div className="numeros">
          <div className="heroi">
            <h1>{`Faturamento ${ultimas(semanas)}`}</h1>
            <strong>{reais(resumo.faturamento.valor)}</strong>
            <p>
              {variacao(resumo.faturamento) && <b>{variacao(resumo.faturamento)}</b>}
              {resumo.faturamento.antes ? ` sobre ${anteriores(semanas)}${anterior(resumo.faturamento, reais)}` : 'Sem período anterior para comparar'}
            </p>
          </div>
          <dl className="indicadores">
            <Indicador nome="Ocupação das cadeiras" valor={porcento(resumo.ocupacao.valor)} mudanca={variacao(resumo.ocupacao, 'pontos')} />
            <Indicador nome="Ticket médio" valor={reais(resumo.ticket.valor, true)} mudanca={variacao(resumo.ticket)} />
            <Indicador nome="Atendimentos" valor={resumo.atendimentos.valor.toLocaleString('pt-BR')} mudanca={variacao(resumo.atendimentos)} />
            <Indicador nome="Faltas" valor={porcento(resumo.faltas.valor, 1)} mudanca={variacao(resumo.faltas, 'pontos')} extra={`${reais(resumo.perdido_com_faltas)} perdidos`} />
          </dl>
        </div>
      </section>

      <section className="bloco largo" aria-labelledby="titulo-movimento">
        <h2 id="titulo-movimento">Faturamento por dia</h2>
        <p className="nota">{melhorDia && melhorDia.faturamento > 0 ? `O melhor dia foi ${diaLongo(melhorDia.dia)}, com ${reais(melhorDia.faturamento)}.` : 'Sem faturamento no período.'}</p>
        <Movimento dias={dados.por_dia} />
      </section>

      <div className="grade">
        <section className="bloco" aria-labelledby="titulo-pico">
          <h2 id="titulo-pico">{pico.titulo}</h2>
          <p className="nota">{pico.texto}</p>
          <Pico pico={dados.pico} />
        </section>
        <section className="bloco" aria-labelledby="titulo-servicos">
          <h2 id="titulo-servicos">{lider && total ? `${servicoPorId(lider.servico).nome} traz ${porcento(lider.faturamento / total)} do caixa` : 'Serviços'}</h2>
          <p className="nota">Faturamento de cada serviço no período.</p>
          <ol className="ranking num">
            {dados.servicos.map((s) => (
              <li key={s.servico}>
                <span>{servicoPorId(s.servico).nome}</span>
                <strong>{reais(s.faturamento)}</strong>
                <i style={{ width: `${(s.faturamento / maiorServico) * 100}%` }} />
                <small>{`${s.atendimentos} atendimentos`}</small>
              </li>
            ))}
          </ol>
        </section>
        <section className="bloco" aria-labelledby="titulo-faltas">
          <h2 id="titulo-faltas">{faltas.titulo}</h2>
          <p className="nota">{faltas.texto}</p>
          <Faltas horas={dados.faltas_por_hora} />
        </section>
        <section className="bloco" aria-labelledby="titulo-barbeiros">
          <h2 id="titulo-barbeiros">Por barbeiro</h2>
          <p className="nota">Ocupação é a parte do expediente com cliente na cadeira.</p>
          <div className="rolagem">
            <table className="tabela num" aria-labelledby="titulo-barbeiros">
              <thead><tr><th scope="col">Barbeiro</th><th scope="col">Faturamento</th><th scope="col">Atendimentos</th><th scope="col">Ocupação</th><th scope="col">Faltas</th></tr></thead>
              <tbody>
                {dados.barbeiros.map((b) => (
                  <tr key={b.barbeiro}>
                    <th scope="row">{nomeDoBarbeiro(b.barbeiro)}</th>
                    <td>{reais(b.faturamento)}</td><td>{b.atendimentos}</td><td>{porcento(b.ocupacao)}</td><td>{porcento(b.faltas, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="bloco largo" aria-labelledby="titulo-agenda">
        <h2 id="titulo-agenda">Agenda do dia</h2>
        <AgendaDoDia fonte={fonte} dias={dados.dias_da_agenda} hoje={diaSeguinte(periodo.ate)} />
      </section>
      {children}
    </main>
  );
}
