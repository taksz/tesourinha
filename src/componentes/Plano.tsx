import { useState, type CSSProperties } from 'react';
import { compararPlano, MAXIMO_DE_VISITAS, TIPOS_DE_PLANO } from '../dados/plano';
import { useNumeroAnimado } from '../ganchos/useNumeroAnimado';
import { Ficha } from './Ficha';
import './Plano.css';

function veredito({ melhor, diferenca }: ReturnType<typeof compararPlano>): string {
  if (melhor === 'mensal') return `Vale. Você economiza R$ ${diferenca} por mês.`;
  if (melhor === 'avulso') return `Não vale. Pagando por visita, você gasta R$ ${diferenca} a menos.`;
  return 'Dá no mesmo. Escolha o que for mais prático.';
}

export function Plano() {
  const [visitas, setVisitas] = useState(2);
  const [tipo, setTipo] = useState(TIPOS_DE_PLANO[0]);
  const conta = compararPlano(visitas, tipo);
  const maximo = MAXIMO_DE_VISITAS * tipo.avulso;

  return (
    <section className="secao" id="plano">
      <div className="topico">
        <h2>O plano vale para você?</h2>
        <p>Depende de quantas vezes você corta. Faça a conta antes de assinar.</p>
      </div>
      <div className="conta num">
        <div>
          <label htmlFor="visitas">Visitas por mês</label>
          <output htmlFor="visitas">{visitas}<small>{visitas > 1 ? 'visitas' : 'visita'}</small></output>
          <input type="range" id="visitas" min={1} max={MAXIMO_DE_VISITAS} value={visitas} onChange={(e) => setVisitas(Number(e.target.value))} />
          <div className="fichas" role="group" aria-label="O que você faz em cada visita">
            {TIPOS_DE_PLANO.map((t) => <Ficha key={t.id} ativa={t.id === tipo.id} onClick={() => setTipo(t)}>{t.nome}</Ficha>)}
          </div>
        </div>
        <div>
          <div className="barras">
            <Barra nome="Pagando por visita" valor={conta.avulso} maximo={maximo} melhor={conta.melhor === 'avulso'} />
            <Barra nome="No plano mensal" valor={conta.mensal} maximo={maximo} melhor={conta.melhor === 'mensal'} />
          </div>
          <p className="veredito" aria-live="polite">{veredito(conta)}</p>
          <p className="nota">Sem fidelidade. Você assina na barbearia, na primeira visita.</p>
        </div>
      </div>
    </section>
  );
}

function Barra({ nome, valor, maximo, melhor }: { nome: string; valor: number; maximo: number; melhor: boolean }) {
  const mostrado = useNumeroAnimado(valor);
  return (
    <div className={melhor ? 'melhor' : undefined} style={{ '--v': valor / maximo } as CSSProperties}>
      <span>{nome}</span>
      <strong>{`R$ ${mostrado}`}</strong>
      <i />
    </div>
  );
}
