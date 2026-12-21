import type { ReactNode } from 'react';

/** Os mesmos números do gráfico, para ler sem depender da cor nem do ponteiro. */
export const EmTabela = ({ titulo, colunas, linhas }: { titulo: string; colunas: string[]; linhas: ReactNode[][] }) => (
  <details className="em-tabela">
    <summary>Ver em tabela</summary>
    <div className="rolagem">
      <table aria-label={titulo} className="num">
        <thead><tr>{colunas.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>{linhas.map((linha, i) => <tr key={i}>{linha.map((celula, j) => (j === 0 ? <th key={j} scope="row">{celula}</th> : <td key={j}>{celula}</td>))}</tr>)}</tbody>
      </table>
    </div>
  </details>
);
