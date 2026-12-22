import { useAgenda } from '../agenda/contexto';
import { diaCurto, diaLongo, numeroDoDia } from '../agenda/calendario';
import { blocos, formatarHora, porTurno, primeiraVaga, vagasDoDia } from '../agenda/horarios';
import { useCatalogo } from '../catalogo/contexto';
import { Abrindo } from './Abrindo';
import { Comanda } from './Comanda';
import { Ficha } from './Ficha';
import './Agenda.css';

export function Agenda() {
  const { escolha, servico, quemFaz, escolher } = useAgenda();
  const { catalogo } = useCatalogo();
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
              {catalogo.ativos.servicos.map((s) => <Ficha key={s.id} ativa={s.id === servico.id} onClick={() => escolher({ servico: s.id })}>{s.nome}</Ficha>)}
            </div>
          </fieldset>
          <fieldset>
            <legend>Barbeiro</legend>
            <div className="fichas">
              <Ficha ativa={escolha.barbeiro === null} onClick={() => escolher({ barbeiro: null })}>Qualquer um</Ficha>
              {quemFaz.map((b) => <Ficha key={b.id} ativa={b.id === escolha.barbeiro} onClick={() => escolher({ barbeiro: b.id })}>{b.nome}</Ficha>)}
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
  const { dias, carga, escolha, servico, quemFaz, escolher } = useAgenda();
  const permitidos = quemFaz.map((b) => b.id);
  const livres = (dia: string) => (carga.estado === 'pronta' ? vagasDoDia(carga.ocupacao[dia], escolha.barbeiro, blocos(servico.minutos), permitidos).length : null);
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
  const { carga, dias, escolha, servico, quemFaz, vagas, vaga, escolher, tentarDeNovo } = useAgenda();
  const { catalogo } = useCatalogo();

  if (carga.estado === 'carregando') return <Abrindo oQue="a agenda" />;
  if (carga.estado === 'erro') {
    return (
      <div className="recado" role="alert">
        <p>Não conseguimos abrir a agenda agora.</p>
        <button type="button" className="botao" onClick={tentarDeNovo}>Tentar de novo</button>
      </div>
    );
  }
  if (quemFaz.length === 0) return <div className="recado"><p>Nenhum barbeiro faz esse serviço ainda. Marque quem faz no painel.</p></div>;
  if (vagas.length === 0) {
    const proxima = primeiraVaga(carga.ocupacao, dias, escolha.barbeiro, blocos(servico.minutos), quemFaz.map((b) => b.id));
    const quem = escolha.barbeiro === null ? 'Ninguém tem' : `${catalogo.nomeDoBarbeiro(escolha.barbeiro)} não tem`;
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
