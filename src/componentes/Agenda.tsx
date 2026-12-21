import { useAgenda } from '../agenda/contexto';
import { diaCurto, diaLongo, numeroDoDia } from '../agenda/calendario';
import { blocos, formatarHora, porTurno, primeiraVaga, vagasDoDia } from '../agenda/horarios';
import { BARBEIROS, nomeDoBarbeiro } from '../dados/barbeiros';
import { SERVICOS } from '../dados/servicos';
import { Abrindo } from './Abrindo';
import { Comanda } from './Comanda';
import { Ficha } from './Ficha';
import './Agenda.css';

export function Agenda() {
  const { escolha, escolher } = useAgenda();
  return (
    <section className="secao" id="agenda">
      <div className="topico">
        <h2>Marque em um minuto</h2>
        <p>Só aparecem horários em que o serviço inteiro cabe.</p>
      </div>
      <div className="marcar">
        <div>
          <fieldset>
            <legend>Serviço</legend>
            <div className="fichas">
              {SERVICOS.map((s) => <Ficha key={s.id} ativa={s.id === escolha.servico} onClick={() => escolher({ servico: s.id })}>{s.nome}</Ficha>)}
            </div>
          </fieldset>
          <fieldset>
            <legend>Barbeiro</legend>
            <div className="fichas">
              <Ficha ativa={escolha.barbeiro === null} onClick={() => escolher({ barbeiro: null })}>Qualquer um</Ficha>
              {BARBEIROS.map((b) => <Ficha key={b.id} ativa={b.id === escolha.barbeiro} onClick={() => escolher({ barbeiro: b.id })}>{b.nome}</Ficha>)}
            </div>
          </fieldset>
          <Dias />
          <fieldset className="num">
            <legend>Horário</legend>
            <Horarios />
          </fieldset>
        </div>
        <Comanda />
      </div>
    </section>
  );
}

function Dias() {
  const { dias, carga, escolha, servico, escolher } = useAgenda();
  const livres = (dia: string) => (carga.estado === 'pronta' ? vagasDoDia(carga.ocupacao[dia], escolha.barbeiro, blocos(servico.minutos)).length : null);
  return (
    <fieldset>
      <legend>Dia</legend>
      <div className="dias num">
        {dias.map((dia) => {
          const quantos = livres(dia);
          const resumo = quantos === null ? '' : quantos === 0 ? 'cheio' : quantos === 1 ? '1 livre' : `${quantos} livres`;
          return (
            <Ficha key={dia} ativa={dia === escolha.dia} aria-label={[diaLongo(dia), resumo].filter(Boolean).join(', ')} onClick={() => escolher({ dia })}>
              {diaCurto(dia)}
              <strong>{numeroDoDia(dia)}</strong>
              <small>{resumo || '\u00a0'}</small>
            </Ficha>
          );
        })}
      </div>
    </fieldset>
  );
}

function Horarios() {
  const { carga, dias, escolha, servico, vagas, vaga, escolher, tentarDeNovo } = useAgenda();

  if (carga.estado === 'carregando') return <Abrindo oQue="a agenda" />;
  if (carga.estado === 'erro') {
    return (
      <div className="recado" role="alert">
        <p>Não conseguimos abrir a agenda agora.</p>
        <button type="button" className="botao" onClick={tentarDeNovo}>Tentar de novo</button>
      </div>
    );
  }
  if (vagas.length === 0) {
    const proxima = primeiraVaga(carga.ocupacao, dias, escolha.barbeiro, blocos(servico.minutos));
    const quem = escolha.barbeiro === null ? 'Ninguém tem' : `${nomeDoBarbeiro(escolha.barbeiro)} não tem`;
    return (
      <div className="recado">
        <p>{`${quem} ${servico.minutos} minutos livres neste dia`}</p>
        {proxima && <button type="button" className="botao" onClick={() => escolher({ dia: proxima.dia })}>{`Ver ${diaCurto(proxima.dia)}, a partir das ${formatarHora(proxima.inicio)}`}</button>}
      </div>
    );
  }
  return porTurno(vagas).map((turno) => (
    <div className="turno" key={turno.nome} role="group" aria-label={turno.nome}>
      <span>{turno.nome}</span>
      <div className="fichas">
        {turno.vagas.map((v) => <Ficha key={v.inicio} ativa={v.inicio === vaga?.inicio} onClick={() => escolher({ inicio: v.inicio })}>{formatarHora(v.inicio)}</Ficha>)}
      </div>
    </div>
  ));
}
