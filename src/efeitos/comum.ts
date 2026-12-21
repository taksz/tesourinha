export const limitar = (valor: number, minimo = 0, maximo = 1) => Math.min(maximo, Math.max(minimo, valor));

/** Fração do caminho a andar neste quadro. Dá a mesma velocidade em telas de 60 ou 240 Hz. */
export const aproximar = (segundos: number, rapidez: number) => 1 - Math.exp(-segundos * rapidez);

export const densidade = () => Math.min(devicePixelRatio || 1, 2);

/** Sorteio com semente: o desenho sai igual em toda visita. */
export function criarSorteio(semente: number) {
  let s = semente;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
