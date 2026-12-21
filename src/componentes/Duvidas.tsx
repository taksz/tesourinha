import './Duvidas.css';

const DUVIDAS = [
  ['E se eu atrasar?', 'Seguramos a cadeira por 10 minutos. Depois disso, o horário volta para a agenda.'],
  ['Como eu cancelo?', 'Com o código do comprovante, até 2 horas antes.'],
  ['Vocês atendem criança?', 'A partir de 3 anos, pelo preço do corte social.'],
  ['Como eu pago?', 'Pix, cartão ou dinheiro, depois do corte.'],
] as const;

export const Duvidas = () => (
  <section className="secao duvidas" id="duvidas">
    <div className="topico"><h2>Antes de vir</h2></div>
    <div>
      {DUVIDAS.map(([pergunta, resposta]) => (
        <details key={pergunta}>
          <summary>{pergunta}</summary>
          <p>{resposta}</p>
        </details>
      ))}
    </div>
  </section>
);
