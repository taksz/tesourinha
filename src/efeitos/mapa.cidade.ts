import { criarSorteio } from './comum';
import { ALCA } from './mapa.trajeto';

/** Paredes na ordem: norte, sul, oeste, leste. Cada uma tem andares, e cada andar, janelas acesas ou não. */
export interface Predio {
  x: number;
  y: number;
  largura: number;
  fundo: number;
  altura: number;
  tipo: 'bloco' | 'comercio' | 'barbearia';
  janelas: boolean[][][];
}

export interface Arvore {
  x: number;
  y: number;
  raio: number;
  tom: number;
}

export const TONS_DE_VERDE = ['#15261e', '#1a3025', '#12211b'];
export const BARBEARIA: Predio = { x: 284, y: 24, largura: 32, fundo: 20, altura: 8, tipo: 'barbearia', janelas: [] };
export const QUADRAS = [[112, -334], [408, -334], [-486, -334], [112, 68], [408, 68], [-486, 68]] as const;

// Superquadra: lâminas compridas, ora deitadas, ora em pé (x, y, largura, fundo)
const LAMINAS = [
  [0, 0, 96, 15], [120, 0, 96, 15], [236, 0, 15, 92], [0, 38, 15, 92], [40, 52, 86, 15], [150, 44, 15, 86], [186, 52, 15, 86],
  [40, 92, 86, 15], [0, 156, 96, 15], [122, 156, 96, 15], [236, 118, 15, 74], [0, 196, 15, 70], [44, 200, 96, 15], [168, 200, 86, 15],
] as const;

/** Pedaço inventado da Asa Norte, em metros, com o cruzamento da tesourinha na origem. */
export function criarCidade() {
  const sortear = criarSorteio(11);
  const predios: Predio[] = [BARBEARIA], arvores: Arvore[] = [], postes: (readonly [number, number])[] = [];

  const construir = (x: number, y: number, largura: number, fundo: number, tipo: 'bloco' | 'comercio') => {
    const comercio = tipo === 'comercio';
    const janelas = [largura, largura, fundo, fundo].map((lado) =>
      Array.from({ length: comercio ? 1 : 4 }, () => Array.from({ length: Math.max(2, Math.floor(lado / 6)) }, () => comercio || sortear() < 0.34)));
    predios.push({ x, y, largura, fundo, altura: comercio ? 7 : 19 + sortear() * 3, tipo, janelas });
  };
  for (const [qx, qy] of QUADRAS) for (const [x, y, largura, fundo] of LAMINAS) construir(qx + 16 + x, qy + 16 + y, largura, fundo, 'bloco');
  for (let i = 0; i < 10; i++) {
    construir(134 + i * 36, -44, 28, 20, 'comercio');
    if (Math.abs(140 + i * 36 + 14 - 300) >= 24) construir(140 + i * 36, 24, 28, 20, 'comercio');
  }

  const plantar = (x: number, y: number, raio: number) => arvores.push({ x, y, raio, tom: Math.floor(sortear() * TONS_DE_VERDE.length) });
  const longeDosPredios = (x: number, y: number, folga: number) =>
    predios.every((p) => x < p.x - folga || x > p.x + p.largura + folga || y < p.y - folga || y > p.y + p.fundo + folga);
  for (let i = 0; i < 900; i++) {
    const x = -520 + sortear() * 1240, y = -340 + sortear() * 690, raio = 4 + sortear() * 5;
    if ((x < -198 || x > 106) && Math.abs(y) > 50 && longeDosPredios(x, y, raio + 1)) plantar(x, y, raio);
  }
  // Canteiros em volta do Eixinho, sem invadir as pistas nem as alças
  const longeDasAlcas = (x: number, y: number, raio: number) =>
    [1, -1].every((lado) => Math.abs(Math.hypot(x - ALCA.x * lado, y - ALCA.y * lado) - ALCA.raio) > 9 + raio);
  for (let i = 0; i < 520; i++) {
    const x = i % 3 === 0 ? 22 + sortear() * 78 : -120 + sortear() * 98, y = -430 + sortear() * 860, raio = 3 + sortear() * 4.5;
    if (Math.abs(y) > 15 + raio && longeDasAlcas(x, y, raio)) plantar(x, y, raio);
  }

  for (let y = -420; y <= 420; y += 42) postes.push([-17, y], [17, y], [-150, y]);
  for (let x = 60; x <= 620; x += 40) postes.push([x, -12], [x + 20, 12]);
  return { predios, arvores, postes };
}
