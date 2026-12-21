import { FS_CHAO, FS_FIO, SEGMENTOS, VS_CHAO, VS_FIO } from './cabelo.shaders';
import { aproximar, densidade, limitar } from './comum';

/*
 * Campo de cabelo em WebGL2: cada fio é uma faixa fina com raiz fixa.
 * O comprimento vem de um mapa (textura): canal R = comprimento, canal G = letra raspada.
 * O ponteiro é uma luz: os fios brilham conforme o ângulo em relação a ela.
 */

type Cor = readonly [number, number, number];

interface Opcoes {
  /** Cor do fundo da página e cor das letras, de 0 a 1. */
  noite: Cor;
  louca: Cor;
  animar: boolean;
}

export interface Cabelo {
  /** Quanto da abertura já rolou (0 a 1): o cabelo recua mais rápido que a página e o nome fica. */
  rolar: (parte: number) => void;
  iluminar: (x: number, y: number, dx: number, dy: number) => void;
  destruir: () => void;
}

const FONTE = "'Jost Variable'";
const LARGURA_DE_CELULAR = 760;
const MAXIMO_DE_FIOS = 62_000;
const LETRA = -1;
const FRENTE_FORA_DA_TELA = 9;

const suavizar = (de: number, ate: number, x: number) => {
  const t = limitar((x - de) / (ate - de));
  return t * t * (3 - 2 * t);
};

function criarPrograma(gl: WebGL2RenderingContext, vertices: string, pixels: string) {
  const programa = gl.createProgram();
  for (const [tipo, fonte] of [[gl.VERTEX_SHADER, vertices], [gl.FRAGMENT_SHADER, pixels]] as const) {
    const shader = gl.createShader(tipo);
    if (!shader) throw new Error('WebGL sem shader');
    gl.shaderSource(shader, fonte);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader inválido');
    gl.attachShader(programa, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(programa) ?? 'programa inválido');
  const locais = new Map<string, WebGLUniformLocation | null>();
  const local = (nome: string) => {
    if (!locais.has(nome)) locais.set(nome, gl.getUniformLocation(programa, nome));
    return locais.get(nome) ?? null;
  };
  return { programa, local };
}

/** Desenha o nome em 2D e devolve só a opacidade: uma versão nítida e uma borrada. */
function mascaraDoNome(largura: number, altura: number, estreita: boolean, celula: number) {
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  const c = tela.getContext('2d', { willReadFrequently: true });
  if (!c) throw new Error('canvas 2D indisponível');
  const linhas = estreita ? ['Tesou', 'rinha'] : ['Tesourinha'];
  c.textAlign = 'center';
  c.font = `700 100px ${FONTE}`;
  const corpo = (100 * largura * (estreita ? 0.86 : 0.9)) / Math.max(...linhas.map((l) => c.measureText(l).width));
  c.font = `700 ${corpo}px ${FONTE}`;
  const meio = altura * (estreita ? 0.32 : 0.4);
  const pintar = () => {
    linhas.forEach((linha, i) => c.fillText(linha, largura / 2, meio + corpo * 0.33 + (i - (linhas.length - 1) / 2) * corpo * 0.92));
    return c.getImageData(0, 0, largura, altura).data;
  };
  const nitida = pintar();
  c.clearRect(0, 0, largura, altura);
  c.filter = `blur(${12 / celula}px)`;
  return { nitida, borrada: pintar() };
}

/** Devolve nulo se o navegador não tiver WebGL2. A fonte já precisa estar carregada. */
export function criarCabelo(tela: HTMLCanvasElement, { noite, louca, animar }: Opcoes): Cabelo | null {
  const contexto = tela.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!contexto) return null;
  const gl = contexto;

  const ponteiro = { x: -999, y: -999, vx: 0, vy: 0 };
  const luz = { x: 0, y: 0, alvoX: 0, alvoY: 0 };
  let recursos = criarRecursos();
  let W = 0, H = 0, celula = 3, colunas = 0, linhas = 0, totalDeFios = 0;
  let natural = new Float32Array(), comprimento = new Float32Array(), pixels = new Uint8Array();
  let inicioDaFrente = 0.92, frente = FRENTE_FORA_DA_TELA;
  let abertura: number | null = null;
  let quadro = 0, desenharAte = 0, antes = 0, visivel = true, mapaMudou = true, espera = 0;

  function criarRecursos() {
    return {
      fio: criarPrograma(gl, VS_FIO, FS_FIO),
      chao: criarPrograma(gl, VS_CHAO, FS_CHAO),
      vaoFio: gl.createVertexArray(),
      vaoChao: gl.createVertexArray(),
      raizes: gl.createBuffer(),
      mapa: gl.createTexture(),
    };
  }

  function montar() {
    W = tela.clientWidth;
    H = tela.clientHeight;
    const dpr = densidade();
    tela.width = W * dpr;
    tela.height = H * dpr;
    const estreita = W < LARGURA_DE_CELULAR;
    celula = estreita ? 2 : 3;
    colunas = Math.ceil(W / celula);
    linhas = Math.ceil(H / celula);

    const { nitida, borrada } = mascaraDoNome(colunas, linhas, estreita, celula);
    natural = new Float32Array(colunas * linhas);
    comprimento = new Float32Array(colunas * linhas);
    pixels = new Uint8Array(colunas * linhas * 2);
    // Degradê: cabelo inteiro em cima, pele embaixo
    const [cheio, zero] = estreita ? [0.5, 0.66] : [0.56, 0.74];
    inicioDaFrente = zero + 0.18;
    for (let y = 0, i = 0; y < linhas; y++) {
      for (let x = 0; x < colunas; x++, i++) {
        const onda = Math.sin((x / colunas) * 5 + 1) * 0.018;
        const degrade = (1 - suavizar(cheio + onda, zero + onda, y / linhas)) ** 1.35;
        natural[i] = nitida[i * 4 + 3] > 120 ? LETRA : degrade * (1 - (0.6 * borrada[i * 4 + 3]) / 255);
      }
    }
    luz.alvoX = W * 0.7;
    luz.alvoY = H * 0.3;
    mapaMudou = true;
    enviarRaizes(estreita);
  }

  function enviarRaizes(estreita: boolean) {
    const espaco = Math.max(estreita ? 3.6 : 4.4, Math.sqrt((W * H * 0.74) / MAXIMO_DE_FIOS));
    const cols = Math.ceil(W / espaco) + 4, lins = Math.ceil((H * 0.78) / espaco) + 4;
    const dados = new Float32Array(cols * lins * 5);
    let k = 0;
    // De baixo para cima: o fio de cima cobre o de baixo, como cabelo de verdade
    for (let l = lins - 1; l >= 0; l--) {
      for (let c = 0; c < cols; c++) {
        dados[k++] = (c - 2 + Math.random()) * espaco;
        dados[k++] = (l - 3 + Math.random()) * espaco;
        dados[k++] = Math.random();
        dados[k++] = Math.random();
        dados[k++] = Math.random();
      }
    }
    totalDeFios = cols * lins;
    gl.bindVertexArray(recursos.vaoFio);
    gl.bindBuffer(gl.ARRAY_BUFFER, recursos.raizes);
    gl.bufferData(gl.ARRAY_BUFFER, dados, gl.STATIC_DRAW);
    for (const [atributo, tamanho, desvio] of [[0, 2, 0], [1, 3, 8]] as const) {
      gl.enableVertexAttribArray(atributo);
      gl.vertexAttribPointer(atributo, tamanho, gl.FLOAT, false, 20, desvio);
      gl.vertexAttribDivisor(atributo, 1);
    }
    gl.bindTexture(gl.TEXTURE_2D, recursos.mapa);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, colunas, linhas, 0, gl.RG, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  function mostrarPronto() {
    abertura = null;
    for (let i = 0; i < natural.length; i++) comprimento[i] = Math.max(0, natural[i]);
    mapaMudou = true;
    acordar(100);
  }

  /** Uma luz cruza a tela e o nome aparece raspado atrás dela. */
  function abrir() {
    for (let i = 0; i < natural.length; i++) comprimento[i] = natural[i] === LETRA ? 1 : natural[i];
    luz.x = luz.alvoX = -W * 0.1;
    luz.y = luz.alvoY = H * 0.4;
    abertura = performance.now();
    acordar(3200);
  }

  function avancarAbertura(agora: number, comecou: number) {
    const p = limitar((agora - comecou) / 2100);
    const ponta = (p * p * (3 - 2 * p) * 1.3 - 0.1) * colunas;
    for (let y = 0, i = 0; y < linhas; y++) {
      for (let x = 0; x < colunas; x++, i++) {
        if (natural[i] === LETRA) comprimento[i] = Math.min(comprimento[i], Math.max(0, (x - ponta) / (colunas * 0.07)));
      }
    }
    luz.alvoX = Math.min(ponta * celula, W * 0.7);
    luz.alvoY = H * 0.3;
    mapaMudou = true;
    if (p >= 1) abertura = null;
  }

  function enviarMapa() {
    for (let i = 0; i < comprimento.length; i++) {
      pixels[i * 2] = comprimento[i] * 255;
      pixels[i * 2 + 1] = natural[i] === LETRA ? (1 - comprimento[i]) * 255 : 0;
    }
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, colunas, linhas, gl.RG, gl.UNSIGNED_BYTE, pixels);
    mapaMudou = false;
  }

  function pintarChao() {
    const { chao, vaoChao } = recursos;
    gl.disable(gl.BLEND);
    gl.useProgram(chao.programa);
    gl.bindVertexArray(vaoChao);
    gl.uniform3f(chao.local('uNoite'), ...noite);
    gl.uniform3f(chao.local('uLouca'), ...louca);
    gl.uniform1f(chao.local('uFrente'), frente);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function pintarFios() {
    const { fio, vaoFio } = recursos, estreita = W < LARGURA_DE_CELULAR;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(fio.programa);
    gl.bindVertexArray(vaoFio);
    gl.uniform2f(fio.local('uTela'), W, H);
    gl.uniform2f(fio.local('uPonteiro'), ponteiro.x, ponteiro.y);
    gl.uniform2f(fio.local('uVel'), ponteiro.vx, ponteiro.vy);
    gl.uniform2f(fio.local('uLuz'), luz.x, luz.y);
    gl.uniform2f(fio.local('uCoroa'), W * 0.8, H * 0.13);
    gl.uniform1f(fio.local('uMax'), estreita ? 23 : 36);
    gl.uniform1f(fio.local('uLargura'), estreita ? 0.8 : 0.95);
    gl.uniform1f(fio.local('uFrente'), frente);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGMENTOS + 1) * 2, totalDeFios);
  }

  function desenhar(agora: number) {
    quadro = 0;
    if (gl.isContextLost()) return;
    const segundos = Math.min(0.05, (agora - antes) / 1000);
    antes = agora;
    if (abertura !== null) avancarAbertura(agora, abertura);

    const passo = animar ? aproximar(segundos, 14) : 1;
    luz.x += (luz.alvoX - luz.x) * passo;
    luz.y += (luz.alvoY - luz.y) * passo;
    const luzAndando = Math.hypot(luz.alvoX - luz.x, luz.alvoY - luz.y) > 0.6;
    const freio = 1 - aproximar(segundos, 20);
    ponteiro.vx *= freio;
    ponteiro.vy *= freio;

    gl.viewport(0, 0, tela.width, tela.height);
    gl.bindTexture(gl.TEXTURE_2D, recursos.mapa);
    if (mapaMudou) enviarMapa();
    pintarChao();
    pintarFios();

    if (visivel && (abertura !== null || luzAndando || agora < desenharAte)) quadro = requestAnimationFrame(desenhar);
  }

  /** Só desenha enquanto algo se mexe: parado, o custo é zero. */
  function acordar(ms: number) {
    const agora = performance.now();
    desenharAte = Math.max(desenharAte, agora + ms);
    if (quadro) return;
    antes = agora;
    quadro = requestAnimationFrame(desenhar);
  }

  const observador = new IntersectionObserver(([entrada]) => {
    visivel = entrada.isIntersecting;
    if (visivel) acordar(100);
  });
  observador.observe(tela);

  const ouvintes = new AbortController();
  const { signal } = ouvintes;
  addEventListener('resize', () => {
    // No celular a barra do navegador muda a altura ao rolar; isso não exige remontar
    if (Math.abs(tela.clientWidth - W) < 2 && Math.abs(tela.clientHeight - H) < 140) return;
    clearTimeout(espera);
    espera = setTimeout(() => {
      montar();
      mostrarPronto();
    }, 180);
  }, { signal });
  tela.addEventListener('webglcontextlost', (evento) => evento.preventDefault(), { signal });
  tela.addEventListener('webglcontextrestored', () => {
    recursos = criarRecursos();
    montar();
    mostrarPronto();
  }, { signal });

  montar();
  if (animar) abrir();
  else mostrarPronto();

  return {
    rolar(parte) {
      if (!animar) return;
      frente = parte <= 0 ? FRENTE_FORA_DA_TELA : inicioDaFrente - parte;
      acordar(80);
    },
    iluminar(x, y, dx, dy) {
      if (abertura !== null) return;
      ponteiro.x = luz.alvoX = x;
      ponteiro.y = luz.alvoY = y;
      ponteiro.vx = limitar(ponteiro.vx * 0.6 + dx * 0.7, -16, 16);
      ponteiro.vy = limitar(ponteiro.vy * 0.6 + dy * 0.7, -16, 16);
      acordar(500);
    },
    destruir() {
      cancelAnimationFrame(quadro);
      clearTimeout(espera);
      observador.disconnect();
      ouvintes.abort();
      gl.deleteProgram(recursos.fio.programa);
      gl.deleteProgram(recursos.chao.programa);
      gl.deleteVertexArray(recursos.vaoFio);
      gl.deleteVertexArray(recursos.vaoChao);
      gl.deleteBuffer(recursos.raizes);
      gl.deleteTexture(recursos.mapa);
    },
  };
}
