import { aproximar, criarSorteio, densidade, limitar } from './comum';

/*
 * Parede de azulejos: cada peça tem dois quartos de anel, como as alças da tesourinha.
 * Girar uma peça em 90 graus muda o caminho das alças. O ponteiro acende as peças em volta.
 */

export interface Parede {
  tocar: (x: number, y: number) => void;
  /** Onda que atravessa a parede na troca de depoimento. */
  onda: () => void;
  destruir: () => void;
}

const FUNDO = '#0d1526';
const REJUNTE = '#0a101e';
const APAGADO = [27, 52, 110];
const ACESO = [238, 241, 241];
const DURACAO = 620;

const misturar = (quanto: number) => `rgb(${APAGADO.map((c, i) => Math.round(c + (ACESO[i] - c) * quanto)).join()})`;
const frear = (t: number) => 1 - (1 - t) ** 4;

export function criarParede(tela: HTMLCanvasElement, { animar }: { animar: boolean }): Parede | null {
  const contexto = tela.getContext('2d');
  if (!contexto) return null;
  const ctx = contexto;

  const luz = { x: 0, y: 0, alvoX: 0, alvoY: 0 };
  let W = 0, H = 0, lado = 1, colunas = 0, linhas = 0, quadro = 0, antes = 0, espera = 0, pecaTocada = -1;
  let pecas: { de: number; para: number; inicio: number }[] = [];

  function montar() {
    const dpr = densidade();
    W = tela.clientWidth;
    H = tela.clientHeight;
    tela.width = W * dpr;
    tela.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lado = W < 760 ? 65 : W / Math.round(W / 104);
    colunas = Math.ceil(W / lado);
    linhas = Math.ceil(H / lado);
    const sortear = criarSorteio(7);
    pecas = Array.from({ length: colunas * linhas }, () => {
      const giro = Math.floor(sortear() * 4);
      return { de: giro, para: giro, inicio: -DURACAO };
    });
    luz.x = luz.alvoX = W * 0.82;
    luz.y = luz.alvoY = H * 0.4;
    acordar();
  }

  function girar(indice: number, atraso = 0) {
    const peca = pecas[indice], agora = performance.now();
    if (!peca || agora < peca.inicio + DURACAO) return;
    peca.de = animar ? peca.para : peca.para + 1;
    peca.para += 1;
    peca.inicio = agora + atraso;
  }

  function desenharPeca(giro: number, x: number, y: number) {
    const m = lado / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.rect(-m - 0.3, -m - 0.3, lado + 0.6, lado + 0.6);
    ctx.clip();
    ctx.rotate((giro * Math.PI) / 2);
    ctx.beginPath();
    ctx.arc(-m, -m, m, 0, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(m, m, m, Math.PI, Math.PI * 1.5);
    ctx.stroke();
    ctx.restore();
  }

  function desenhar(agora: number) {
    quadro = 0;
    const passo = animar ? aproximar(Math.min(0.05, (agora - antes) / 1000), 14) : 1;
    antes = agora;
    luz.x += (luz.alvoX - luz.x) * passo;
    luz.y += (luz.alvoY - luz.y) * passo;
    let mexendo = Math.hypot(luz.alvoX - luz.x, luz.alvoY - luz.y) > 0.6;

    ctx.fillStyle = FUNDO;
    ctx.fillRect(0, 0, W, H);
    ctx.lineWidth = lado * 0.3;
    const alcance = Math.max(240, W * 0.2);
    pecas.forEach((peca, i) => {
      const t = limitar((agora - peca.inicio) / DURACAO);
      if (t < 1) mexendo = true;
      const x = ((i % colunas) + 0.5) * lado, y = (Math.floor(i / colunas) + 0.5) * lado;
      ctx.strokeStyle = misturar(Math.exp(-((x - luz.x) ** 2 + (y - luz.y) ** 2) / alcance ** 2));
      desenharPeca(peca.de + (peca.para - peca.de) * frear(t), x, y);
    });

    ctx.beginPath();
    ctx.lineWidth = 1;
    ctx.strokeStyle = REJUNTE;
    for (let x = 0; x <= colunas; x++) { ctx.moveTo(x * lado, 0); ctx.lineTo(x * lado, H); }
    for (let y = 0; y <= linhas; y++) { ctx.moveTo(0, y * lado); ctx.lineTo(W, y * lado); }
    ctx.stroke();
    if (mexendo) quadro = requestAnimationFrame(desenhar);
  }

  function acordar() {
    if (quadro) return;
    antes = performance.now();
    quadro = requestAnimationFrame(desenhar);
  }

  const aoRedimensionar = () => {
    if (Math.abs(tela.clientWidth - W) < 2 && Math.abs(tela.clientHeight - H) < 2) return;
    clearTimeout(espera);
    espera = setTimeout(montar, 180);
  };
  addEventListener('resize', aoRedimensionar);
  montar();

  return {
    tocar(x, y) {
      luz.alvoX = x;
      luz.alvoY = y;
      const indice = Math.floor(y / lado) * colunas + Math.floor(x / lado);
      if (indice !== pecaTocada) {
        pecaTocada = indice;
        if (animar) girar(indice);
      }
      acordar();
    },
    onda() {
      for (let i = 0; i < pecas.length; i++) girar(i, ((i % colunas) + Math.floor(i / colunas)) * 34);
      acordar();
    },
    destruir() {
      cancelAnimationFrame(quadro);
      clearTimeout(espera);
      removeEventListener('resize', aoRedimensionar);
    },
  };
}
