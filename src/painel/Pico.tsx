import { useState } from 'react';
import { classeDaOcupacao, nomeDaSemana, porcento } from './contas';
import type { HoraDePico } from './dados';

const FAIXAS = ['até 20%', '20 a 40%', '40 a 60%', '60 a 80%', '80% ou mais'];

/** Mapa de calor em forma de tabela: a própria tabela é a versão sem cor. */
export function Pico({ pico }: { pico: readonly HoraDePico[] }) {
  const [numeros, setNumeros] = useState(false);
  const [sobre, setSobre] = useState<HoraDePico | null>(null);
  const horas = [...new Set(pico.map((p) => p.hora))];
  const dias = [...new Set(pico.map((p) => p.dia_da_semana))];
  const celula = (dia: number, hora: number) => pico.find((p) => p.dia_da_semana === dia && p.hora === hora);

  return (
    <div className="pico">
      <div className="pico-controles">
        <p className="leitura num" aria-hidden="true">
          {sobre ? `${nomeDaSemana(sobre.dia_da_semana)} às ${sobre.hora}h: ${sobre.ocupacao === null ? 'fechado' : `${porcento(sobre.ocupacao)} das cadeiras ocupadas`}` : 'Passe o mouse em um horário'}
        </p>
        <button type="button" className="link" aria-pressed={numeros} onClick={() => setNumeros(!numeros)}>{numeros ? 'Esconder números' : 'Mostrar números'}</button>
      </div>
      <div className="rolagem">
        <table className={numeros ? 'calor com-numeros num' : 'calor num'} onPointerLeave={() => setSobre(null)}>
          <caption className="oculto">Ocupação das cadeiras por dia da semana e hora</caption>
          <thead><tr><td />{horas.map((h) => <th key={h} scope="col">{`${h}h`}</th>)}</tr></thead>
          <tbody>
            {dias.map((dia) => (
              <tr key={dia}>
                <th scope="row">{nomeDaSemana(dia).slice(0, 3)}</th>
                {horas.map((hora) => {
                  const p = celula(dia, hora);
                  const classe = p?.ocupacao == null ? 'fechado' : `faixa-${classeDaOcupacao(p.ocupacao)}`;
                  return (
                    <td key={hora} className={classe} onPointerEnter={() => p && setSobre(p)}>
                      <span>{p?.ocupacao == null ? 'fechado' : porcento(p.ocupacao)}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="escala" aria-label="Legenda">
        {FAIXAS.map((texto, i) => <li key={texto}><i className={`faixa-${i}`} />{texto}</li>)}
      </ul>
    </div>
  );
}
