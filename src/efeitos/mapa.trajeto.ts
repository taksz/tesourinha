/** Posição em metros e direção em radianos. */
export type Ponto = readonly [x: number, y: number, direcao: number];

const { PI, cos, sin } = Math;
/** Raio e centro da alça da tesourinha que o carro percorre. */
export const ALCA = { raio: 44, x: -50.5, y: 48.5 };
const PISTA_DO_EIXINHO = ALCA.x + ALCA.raio;
const PISTA_DA_RUA = ALCA.y - ALCA.raio;

const TRECHOS: { tamanho: number; ponto: (s: number) => Ponto }[] = [
  { tamanho: 308.5, ponto: (s) => [PISTA_DO_EIXINHO, -260 + s, PI / 2] },
  {
    tamanho: ALCA.raio * PI * 1.5,
    ponto: (s) => {
      const a = s / ALCA.raio;
      return [ALCA.x + ALCA.raio * cos(a), ALCA.y + ALCA.raio * sin(a), a + PI / 2];
    },
  },
  { tamanho: 336.5, ponto: (s) => [ALCA.x + s, PISTA_DA_RUA, 0] },
  {
    tamanho: 7 * PI,
    ponto: (s) => {
      const a = -PI / 2 + s / 14;
      return [286 + 14 * cos(a), 18.5 + 14 * sin(a), a + PI / 2];
    },
  },
];

const FIM_DA_DESCIDA = TRECHOS[0].tamanho;
export const FIM_DA_ALCA = FIM_DA_DESCIDA + TRECHOS[1].tamanho;
const FIM_DA_RUA = FIM_DA_ALCA + TRECHOS[2].tamanho;
export const TAMANHO_DO_TRAJETO = FIM_DA_RUA + TRECHOS[3].tamanho;

export function pontoDoTrajeto(metros: number): Ponto {
  let resto = Math.min(TAMANHO_DO_TRAJETO, Math.max(0, metros));
  for (const trecho of TRECHOS) {
    if (resto <= trecho.tamanho) return trecho.ponto(resto);
    resto -= trecho.tamanho;
  }
  const ultimo = TRECHOS[TRECHOS.length - 1];
  return ultimo.ponto(ultimo.tamanho);
}

// Marcos da viagem: fração do tempo, metros andados e velocidade. Freia na alça e na chegada.
const MARCOS = [
  [0, 0, 1250],
  [0.28, FIM_DA_DESCIDA, 780],
  [0.62, FIM_DA_ALCA, 800],
  [0.93, FIM_DA_RUA, 560],
  [1, TAMANHO_DO_TRAJETO, 0],
] as const;

/** Metros andados na fração `p` do tempo (curva de Hermite entre os marcos). */
export function andamento(p: number): number {
  if (p >= 1) return TAMANHO_DO_TRAJETO;
  const i = Math.max(0, MARCOS.findIndex(([tempo]) => tempo > p) - 1);
  const [t0, s0, v0] = MARCOS[i], [t1, s1, v1] = MARCOS[i + 1];
  const h = t1 - t0, t = Math.max(0, p - t0) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * s0 + (t3 - 2 * t2 + t) * h * v0 + (3 * t2 - 2 * t3) * s1 + (t3 - t2) * h * v1;
}
