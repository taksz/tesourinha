import { useEffect, useRef } from 'react';
import { useAgenda } from '../agenda/contexto';
import { diaCurto, diaLongo, numeroDoDia } from '../agenda/calendario';
import { blocos, formatarHora } from '../agenda/horarios';
import { useCatalogo } from '../catalogo/contexto';
import { ehProprio } from '../catalogo/proprio';

/** Comprovante: mostra a escolha e, ao confirmar, é cortado e entrega o código. */
export function Comanda() {
  const { escolha, servico: escolhido, vaga, confirmada, reservas, enviando, aviso, marcar, desmarcar } = useAgenda();
  const { catalogo } = useCatalogo();
  const { nomeDoBarbeiro, servicoPorId } = catalogo;
  // Reserva de demonstração cujo serviço foi apagado no painel não ganha o nome de outro
  const nomeDoServico = (id: string) => catalogo.servicos.find((s) => s.id === id)?.nome ?? 'serviço removido';
  const codigo = useRef<HTMLElement>(null);

  // O botão "Marcar" some ao confirmar; o foco vai para o código, que é o que importa agora.
  useEffect(() => {
    if (confirmada) codigo.current?.focus({ preventScroll: true });
  }, [confirmada]);

  const servico = confirmada ? servicoPorId(confirmada.servico) : escolhido;
  const horario = confirmada ?? vaga;
  const dia = confirmada?.dia ?? escolha.dia;
  const barbeiro = horario?.barbeiro ?? escolha.barbeiro;
  const outras = reservas.filter((r) => r.codigo !== confirmada?.codigo);

  return (
    <div className="lado">
      <section className={`comanda num${confirmada ? ' cortada' : ''}`} aria-label="Seu horário">
        <div className="parte cima">
          <h3>{horario ? `${servico.nome} às ${formatarHora(horario.inicio)}` : servico.nome}</h3>
          <dl>
            <div><dt>Dia</dt><dd>{diaLongo(dia)}</dd></div>
            <div><dt>Horário</dt><dd>{horario ? `${formatarHora(horario.inicio)} às ${formatarHora(horario.inicio + blocos(servico.minutos))}` : 'falta escolher'}</dd></div>
            <div><dt>Barbeiro</dt><dd>{barbeiro === null ? 'qualquer um' : nomeDoBarbeiro(barbeiro)}</dd></div>
            <div><dt>Total</dt><dd>{`R$ ${servico.preco}`}</dd></div>
          </dl>
        </div>
        <div className="corte-linha" aria-hidden="true">
          <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="4.5"><path d="M15 45 30.1 18M33 45 17.9 18" /><circle cx="34" cy="11" r="8" /><circle cx="14" cy="11" r="8" /></svg>
        </div>
        {confirmada ? (
          <div className="parte canhoto" key="confirmada">
            <p><strong ref={codigo} tabIndex={-1}>{confirmada.codigo}</strong>{ehProprio(confirmada.servico) || ehProprio(confirmada.barbeiro) ? 'Reserva de demonstração, guardada só neste navegador' : 'Guarde este código'}</p>
            <button type="button" className="botao" disabled={enviando} onClick={() => void desmarcar(confirmada.codigo)}>Desmarcar</button>
          </div>
        ) : (
          <div className="parte canhoto" key="aberta">
            <p>{vaga ? 'Você paga depois do corte' : 'Falta escolher o horário'}</p>
            <button type="button" className="botao" disabled={!vaga || enviando} onClick={() => void marcar()}>{enviando ? 'Marcando' : 'Marcar'}</button>
          </div>
        )}
      </section>
      {aviso && <p className="aviso" role="alert">{aviso}</p>}
      {outras.length > 0 && (
        <ul className="marcados num" aria-label="Já marcados">
          {outras.map((r) => (
            <li key={r.codigo}>
              <span>{`${r.codigo}, ${nomeDoServico(r.servico).toLowerCase()}, ${diaCurto(r.dia)} ${numeroDoDia(r.dia)} às ${formatarHora(r.inicio)}`}</span>
              <button type="button" className="link" disabled={enviando} aria-label={`Desmarcar ${r.codigo}`} onClick={() => void desmarcar(r.codigo)}>Desmarcar</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
