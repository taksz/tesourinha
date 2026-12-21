import { useEffect, useState, type CSSProperties } from 'react';
import { diaCurto, diaLongo, numeroDoDia } from '../agenda/calendario';
import { RecusaDaAgenda } from '../agenda/fonte';
import { BLOCOS_DO_DIA, cabe, formatarHora } from '../agenda/horarios';
import type { Dia, IdBarbeiro } from '../agenda/tipos';
import { BARBEIROS } from '../dados/barbeiros';
import { Ficha } from '../componentes/Ficha';
import type { FonteDoPainel, ItemDoDia } from './dados';

const NOME_CURTO: Record<string, string> = { degrade: 'Degradê', social: 'Social', 'corte-barba': 'Corte e barba', barba: 'Barba', raspar: 'Raspar', toalha: 'Toalha' };
const SITUACAO = { marcada: 'marcado', atendida: 'atendido', faltou: 'faltou' } as const;
const DURACOES = [[1, '30 min'], [2, '1h'], [4, '2h']] as const;

/** Bloco em andamento agora em Brasília, com fração. */
function blocoDeAgora(): number {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':').map(Number);
  return ((h - 9) * 60 + m) / 30;
}

const posicao = (inicio: number, tamanho: number) => ({ '--i': inicio, '--n': tamanho }) as CSSProperties;

export function AgendaDoDia({ fonte, dias, hoje }: { fonte: FonteDoPainel; dias: readonly Dia[]; hoje: Dia }) {
  const [dia, setDia] = useState(dias[0]);
  const [itens, setItens] = useState<Record<IdBarbeiro, ItemDoDia[]> | null>(null);
  const [versao, setVersao] = useState(0);
  const [duracao, setDuracao] = useState<number>(1);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const ehHoje = dia === hoje;

  useEffect(() => {
    let vale = true;
    fonte.dia(dia).then((dados) => { if (vale) setItens(dados); }, () => { if (vale) setAviso('Não deu para abrir a agenda deste dia.'); });
    return () => { vale = false; };
  }, [fonte, dia, versao]);

  async function agir(acao: () => Promise<void>) {
    setOcupado(true);
    setAviso(null);
    try {
      await acao();
    } catch (erro) {
      setAviso(erro instanceof RecusaDaAgenda ? erro.message : 'Não deu para salvar. Tente de novo.');
    } finally {
      setOcupado(false);
      setVersao((v) => v + 1);
    }
  }

  const agora = ehHoje ? blocoDeAgora() : null;
  return (
    <div className="agenda-do-dia">
      <div className="controles">
        <div className="fichas" role="group" aria-label="Dia">
          {dias.map((d) => <Ficha key={d} ativa={d === dia} aria-label={diaLongo(d)} onClick={() => { setDia(d); setAviso(null); }}>{d === hoje ? 'hoje' : diaCurto(d)} <strong>{numeroDoDia(d)}</strong></Ficha>)}
        </div>
        {!ehHoje && (
          <div className="fichas" role="group" aria-label="Bloquear por">
            <span>Bloquear por</span>
            {DURACOES.map(([blocos, texto]) => <Ficha key={blocos} ativa={blocos === duracao} onClick={() => setDuracao(blocos)}>{texto}</Ficha>)}
          </div>
        )}
      </div>
      <p className="nota">{ehHoje ? 'O dia de hoje não aceita bloqueio. Escolha outro dia para testar.' : 'Toque em um espaço livre para bloquear, como o barbeiro faria no almoço.'}</p>
      {aviso && <p className="aviso" role="alert">{aviso}</p>}
      <div className={ocupado || !itens ? 'quadro-do-dia num atualizando' : 'quadro-do-dia num'}>
        <div className="horas" aria-hidden="true">
          {Array.from({ length: BLOCOS_DO_DIA / 2 }, (_, k) => <span key={k} style={posicao(k * 2, 2)}>{formatarHora(k * 2)}</span>)}
        </div>
        {BARBEIROS.map((b) => {
          const doBarbeiro = itens?.[b.id] ?? [];
          return (
            <div className="barbeiro" key={b.id}>
              <h3>{b.nome}</h3>
              <div className="trilho" role="group" aria-label={`Agenda de ${b.nome}`}>
                {doBarbeiro.map((item) => {
                  const faixa = `das ${formatarHora(item.inicio)} às ${formatarHora(item.inicio + item.tamanho)}`;
                  return item.tipo === 'bloqueio' ? (
                    <button key={`b${item.id}`} type="button" className="item bloqueio" style={posicao(item.inicio, item.tamanho)} disabled={ocupado} aria-label={`Liberar ${b.nome} ${faixa}`} onClick={() => agir(() => fonte.liberar(item.id))}>Bloqueado</button>
                  ) : (
                    <div key={`r${item.inicio}`} className={`item ${item.situacao}`} style={posicao(item.inicio, item.tamanho)} title={`${NOME_CURTO[item.servico] ?? item.servico}, ${faixa}, ${SITUACAO[item.situacao]}`}>
                      {NOME_CURTO[item.servico] ?? item.servico}
                      <span className="oculto">{`, ${faixa}, ${SITUACAO[item.situacao]}`}</span>
                    </div>
                  );
                })}
                {!ehHoje && itens && Array.from({ length: BLOCOS_DO_DIA }, (_, inicio) => inicio).filter((inicio) => cabe(doBarbeiro, inicio, duracao)).map((inicio) => (
                  <button
                    key={`v${inicio}`} type="button" className="vaga" style={{ ...posicao(inicio, 1), '--dur': duracao } as CSSProperties} disabled={ocupado}
                    aria-label={`Bloquear ${b.nome} das ${formatarHora(inicio)} às ${formatarHora(inicio + duracao)}`}
                    onClick={() => agir(() => fonte.bloquear({ barbeiro: b.id, dia, inicio, tamanho: duracao }))}
                  />
                ))}
                {agora !== null && agora > 0 && agora < BLOCOS_DO_DIA && <span className="agora" style={{ '--i': agora } as CSSProperties} aria-hidden="true" />}
              </div>
            </div>
          );
        })}
      </div>
      <ul className="escala" aria-label="Legenda">
        <li><i className="item marcada" />Marcado</li>
        <li><i className="item atendida" />Atendido</li>
        <li><i className="item faltou" />Faltou</li>
        <li><i className="item bloqueio" />Bloqueado</li>
      </ul>
    </div>
  );
}
