import { aproximar, densidade, limitar } from './comum';
import { criarCidade, QUADRAS, TONS_DE_VERDE, type Predio } from './mapa.cidade';
import { ALCA, andamento, FIM_DA_ALCA, pontoDoTrajeto, type Ponto } from './mapa.trajeto';

/*
 * Mapa noturno visto de cima, em metros. Um carro desce o Eixinho, faz a tesourinha e
 * para na barbearia; a câmera segue o carro e depois abre o quadro.
 * O volume dos prédios vem da perspectiva: quanto mais alto o ponto, mais ele se
 * afasta do centro da câmera.
 */

export interface Mapa {
  /** Faz a viagem do carro, mesmo quando o sistema pede menos animação: aí ela só roda a pedido. */
  repetir: () => void;
  /** Move a câmera de leve: x e y vão de -0,5 a 0,5. */
  olhar: (x: number, y: number) => void;
  destruir: () => void;
}

interface Camera {
  /** Centro da câmera, em metros. */
  cx: number;
  cy: number;
  /** Pixels por metro. */
  escala: number;
  centroX: number;
  centroY: number;
  /** Quanto um ponto a esta altura se afasta do centro. */
  subir: (altura: number) => number;
  noQuadro: (x: number, y: number, folga: number) => boolean;
}

const { PI } = Math;
const FONTE = "'Jost Variable'";
const VIAGEM = 7800;
const EIXINHO = 0, EIXAO = -150;
const PARTIDA = { x: -6.5, y: -230 };
const PISTAS_DO_EIXAO = [-16, -6, 6, 16];

const suavizar = (valor: number) => {
  const x = limitar(valor);
  return x * x * x * (x * (6 * x - 15) + 10);
};

function criarHalo(cor: string) {
  const tela = document.createElement('canvas');
  tela.width = tela.height = 128;
  const c = tela.getContext('2d');
  if (c) {
    const luz = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    luz.addColorStop(0, `rgba(${cor},1)`);
    luz.addColorStop(0.35, `rgba(${cor},.32)`);
    luz.addColorStop(1, `rgba(${cor},0)`);
    c.fillStyle = luz;
    c.fillRect(0, 0, 128, 128);
  }
  return tela;
}

export function criarMapa(tela: HTMLCanvasElement, { animar }: { animar: boolean }): Mapa | null {
  const contexto = tela.getContext('2d', { alpha: false });
  if (!contexto) return null;
  const ctx = contexto;

  const { predios, arvores, postes } = criarCidade();
  const luzQuente = criarHalo('255,190,110'), luzFria = criarHalo('205,222,255'), luzVermelha = criarHalo('255,60,50');
  const carros = Array.from({ length: 16 }, (_, i) => ({ pista: i % 4, y: -420 + i * 53, velocidade: 34 + ((i * 7) % 13) }));
  const seguindo = { ...PARTIDA }, olhar = { x: 0, y: 0, alvoX: 0, alvoY: 0 };
  let W = 0, H = 0, dpr = 1, larga = false;
  let quadro = 0, visivel = false, partida = 0, antes = 0, espera = 0;
  // Com menos animação, a viagem roda uma vez quando a pessoa pede, e o resto continua parado
  let pedida = false;

  function medir() {
    dpr = densidade();
    W = tela.clientWidth;
    H = tela.clientHeight;
    larga = W > 1000;
    tela.width = W * dpr;
    tela.height = H * dpr;
  }

  /* ---------- Peças do desenho ---------- */

  function halo(imagem: HTMLCanvasElement, x: number, y: number, raio: number, forca: number) {
    ctx.globalAlpha = forca;
    ctx.drawImage(imagem, x - raio, y - raio, raio * 2, raio * 2);
  }

  function via(largura: number, cor: string, ...retas: (readonly [number, number, number, number])[]) {
    ctx.strokeStyle = cor;
    ctx.lineWidth = largura;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of retas) {
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
  }

  function desenharCarro(x: number, y: number, direcao: number, principal: boolean) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(direcao);
    ctx.globalCompositeOperation = 'lighter';
    if (principal) {
      const farol = ctx.createRadialGradient(4, 0, 1, 4, 0, 62);
      farol.addColorStop(0, 'rgba(225,235,255,.62)');
      farol.addColorStop(0.4, 'rgba(200,218,255,.2)');
      farol.addColorStop(1, 'rgba(200,218,255,0)');
      ctx.fillStyle = farol;
      for (const lado of [-1.5, 1.5]) {
        ctx.beginPath();
        ctx.moveTo(4, lado);
        ctx.arc(4, lado, 62, -0.27, 0.27);
        ctx.fill();
      }
      halo(luzVermelha, -5.5, 0, 9, 0.75);
    } else {
      halo(luzFria, 6, 0, 9, 0.5);
      halo(luzVermelha, -4, 0, 5, 0.7);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = principal ? '#eef1f1' : '#3a4048';
    ctx.beginPath();
    ctx.roundRect(-4.6, -2.1, 9.2, 4.2, 1.3);
    ctx.fill();
    if (principal) {
      ctx.fillStyle = '#16181b';
      ctx.beginPath();
      ctx.roundRect(-2.6, -1.7, 5, 3.4, 0.8);
      ctx.fill();
      ctx.fillStyle = '#eef1f1';
      ctx.fillRect(-1.7, -1.6, 2.5, 3.2);
    }
    ctx.restore();
  }

  function desenharRastro(de: number, ate: number) {
    if (ate <= de) return;
    ctx.beginPath();
    ctx.moveTo(...posicao(de));
    for (let s = de + 5; s < ate; s += 5) ctx.lineTo(...posicao(s));
    ctx.lineTo(...posicao(ate));
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = '#2f68e666';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = '#9dbcff';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
  const posicao = (s: number): [number, number] => {
    const [x, y] = pontoDoTrajeto(s);
    return [x, y];
  };

  function desenharRuasDeBaixo() {
    ctx.fillStyle = '#121917';
    for (const [x, y] of QUADRAS) ctx.fillRect(x, y, 284, 266);
    via(7, '#191c20', [100, -178, 720, -178], [100, 240, 720, 240], [402, -340, 402, 340]);
    via(20, '#1c2024', [-560, 0, 720, 0]);
    ctx.fillStyle = '#17191c';
    ctx.fillRect(130, 10, 372, 13);
    ctx.fillRect(130, -23, 372, 13);
    ctx.beginPath();
    ctx.arc(ALCA.x, ALCA.y, ALCA.raio, 0, PI * 1.5);
    ctx.moveTo(-ALCA.x - ALCA.raio, -ALCA.y);
    ctx.arc(-ALCA.x, -ALCA.y, ALCA.raio, -PI, PI * 0.5);
    ctx.strokeStyle = '#1c2024';
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.setLineDash([5, 7]);
    via(0.5, '#7d858c88', [-560, 0, 720, 0]);
    ctx.setLineDash([0.4, 4.2]); // vagas de estacionamento
    via(9, '#7d858c55', [132, 16, 500, 16], [132, -16, 500, -16]);
    ctx.setLineDash([]);
  }

  /** Eixinho e Eixão passam por cima da rua local. */
  function desenharEixos(segundos: number, noQuadro: (x: number, y: number, folga: number) => boolean) {
    for (const [x, largura] of [[EIXINHO, 28], [EIXAO, 44]]) {
      via(largura + 3, '#0a0b0c', [x, -460, x, 460]);
      via(largura, '#20242a', [x, -460, x, 460]);
      via(0.45, '#c9a25a99', [x - 0.7, -460, x - 0.7, 460], [x + 0.7, -460, x + 0.7, 460]);
    }
    ctx.setLineDash([6, 9]);
    via(0.5, '#7d858c77', [EIXAO - 11, -460, EIXAO - 11, 460], [EIXAO + 11, -460, EIXAO + 11, 460]);
    ctx.setLineDash([]);
    for (const carro of carros) {
      const sentido = carro.pista > 1 ? -1 : 1;
      carro.y += sentido * carro.velocidade * segundos;
      if (Math.abs(carro.y) > 440) carro.y = -440 * sentido;
      const x = EIXAO + PISTAS_DO_EIXAO[carro.pista];
      if (noQuadro(x, carro.y, 12)) desenharCarro(x, carro.y, (sentido * PI) / 2, false);
    }
  }

  function desenharPredio(p: Predio, cx: number, cy: number, subir: (altura: number) => number, chegada: number) {
    const topo = subir(p.altura), leste = p.x + p.largura, sul = p.y + p.fundo, barbearia = p.tipo === 'barbearia';
    const X = (v: number, fator = topo) => cx + (v - cx) * fator, Y = (v: number, fator = topo) => cy + (v - cy) * fator;
    // Só aparecem as paredes viradas para o centro da câmera
    const paredes: [number, number, number, number, number][] = [];
    if (cy < p.y) paredes.push([p.x, p.y, leste, p.y, 0]);
    if (cy > sul) paredes.push([p.x, sul, leste, sul, 1]);
    if (cx < p.x) paredes.push([p.x, p.y, p.x, sul, 2]);
    if (cx > leste) paredes.push([leste, p.y, leste, sul, 3]);

    ctx.fillStyle = barbearia ? '#c9d3df' : '#181b20';
    for (const [x1, y1, x2, y2] of paredes) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(X(x2), Y(y2));
      ctx.lineTo(X(x1), Y(y1));
      ctx.fill();
    }
    if (!barbearia) {
      ctx.beginPath();
      for (const [x1, y1, x2, y2, lado] of paredes) {
        const andares = p.janelas[lado];
        andares.forEach((janelas, andar) => {
          const fator = subir((p.altura * (andar + 0.7)) / andares.length);
          janelas.forEach((acesa, i) => {
            if (!acesa) return;
            const de = (i + 0.22) / janelas.length, ate = (i + 0.78) / janelas.length;
            ctx.moveTo(X(x1 + (x2 - x1) * de, fator), Y(y1 + (y2 - y1) * de, fator));
            ctx.lineTo(X(x1 + (x2 - x1) * ate, fator), Y(y1 + (y2 - y1) * ate, fator));
          });
        });
      }
      ctx.strokeStyle = p.tipo === 'comercio' ? '#e9b871' : '#d9ad70';
      ctx.lineWidth = p.tipo === 'comercio' ? 1.4 : 0.9;
      ctx.stroke();
    }
    const largura = p.largura * topo, fundo = p.fundo * topo;
    ctx.fillStyle = barbearia ? '#eef1f1' : '#23272d';
    ctx.fillRect(X(p.x), Y(p.y), largura, fundo);
    ctx.strokeStyle = barbearia ? '#fff' : '#323840';
    ctx.lineWidth = 0.5;
    ctx.strokeRect(X(p.x), Y(p.y), largura, fundo);
    if (barbearia) pintarLogo(X(p.x) + largura / 2, Y(p.y) + fundo / 2, 0.36 * topo, 0.25 + 0.75 * chegada);
  }

  function pintarLogo(x: number, y: number, escala: number, opacidade: number) {
    ctx.save();
    ctx.globalAlpha = opacidade;
    ctx.translate(x, y);
    ctx.scale(escala, escala);
    ctx.translate(-24, -24);
    ctx.strokeStyle = '#2458c9';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(15, 3); ctx.lineTo(30.1, 30);
    ctx.moveTo(33, 3); ctx.lineTo(17.9, 30);
    ctx.moveTo(42, 37); ctx.arc(34, 37, 8, 0, PI * 2);
    ctx.moveTo(22, 37); ctx.arc(14, 37, 8, 0, PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function escreverNomes(naTela: (x: number, y: number) => [number, number], escala: number, opacidade: number) {
    const corpo = larga ? 17 : 14, endereco = 'CLN 417, bloco B';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = opacidade;
    ctx.font = `500 ${corpo}px ${FONTE}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const dentro = (x: number, largura: number) => limitar(x, largura / 2 + 12, W - largura / 2 - 12);

    const largura = ctx.measureText(endereco).width + 24, [lojaX, lojaY] = naTela(300, 44), x = dentro(lojaX, largura);
    ctx.fillStyle = '#eef1f1';
    ctx.beginPath();
    ctx.roundRect(x - largura / 2, lojaY + 12, largura, corpo + 17, 17);
    ctx.fill();
    ctx.fillStyle = '#151312';
    ctx.fillText(endereco, x, lojaY + 21 + corpo / 2);

    ctx.fillStyle = '#c4cace';
    const [ruaX, ruaY] = naTela(17, -150);
    ctx.save();
    ctx.translate(ruaX + 12, ruaY);
    ctx.rotate(PI / 2);
    ctx.fillText('Eixinho Norte', 0, 0);
    ctx.restore();
    const [alcaX, alcaY] = naTela(ALCA.x, ALCA.y);
    ctx.fillText('a tesourinha', dentro(alcaX, ctx.measureText('a tesourinha').width), alcaY + 50 * escala + 14);
    ctx.globalAlpha = 1;
  }

  function desenharLuzes({ noQuadro }: Camera, chegada: number) {
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y] of postes) if (noQuadro(x, y, 29)) halo(luzQuente, x, y, 29, 0.27);
    if (chegada) halo(luzFria, 300, 28, 70, 0.55 * chegada);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function desenharArvores({ cx, cy, subir, noQuadro }: Camera) {
    const copa = subir(7);
    TONS_DE_VERDE.forEach((cor, tom) => {
      ctx.fillStyle = cor;
      ctx.beginPath();
      for (const a of arvores) {
        if (a.tom !== tom || !noQuadro(a.x, a.y, a.raio * 3)) continue;
        const x = cx + (a.x - cx) * copa, y = cy + (a.y - cy) * copa;
        ctx.moveTo(x + a.raio * copa, y);
        ctx.arc(x, y, a.raio * copa, 0, PI * 2);
      }
      ctx.fill();
    });
  }

  /** Do mais longe para o mais perto do centro: o de dentro cobre o de fora. */
  function desenharPredios({ cx, cy, subir, noQuadro }: Camera, chegada: number) {
    const distancia = (p: Predio) => Math.hypot(p.x + p.largura / 2 - cx, p.y + p.fundo / 2 - cy);
    predios
      .filter((p) => noQuadro(p.x + p.largura / 2, p.y + p.fundo / 2, 90))
      .sort((a, b) => distancia(b) - distancia(a))
      .forEach((p) => desenharPredio(p, cx, cy, subir, chegada));
  }

  /* ---------- Quadro ---------- */

  /** Perto do carro no caminho, aberta na chegada. */
  function moverCamera([carroX, carroY, direcao]: Ponto, tempo: number, segundos: number, abertura: number): Camera {
    const passo = (animar || pedida) && tempo ? aproximar(segundos, 5) : 1, passoDoOlhar = aproximar(segundos, 8);
    seguindo.x += (carroX + Math.cos(direcao) * 16 - seguindo.x) * passo;
    seguindo.y += (carroY + Math.sin(direcao) * 16 - seguindo.y) * passo;
    olhar.x += (olhar.alvoX - olhar.x) * passoDoOlhar;
    olhar.y += (olhar.alvoY - olhar.y) * passoDoOlhar;

    const perto = (larga ? 4.3 : 3) * (0.7 + 0.3 * suavizar(tempo / 1500));
    const longe = larga ? Math.min((W * 0.7) / 540, H / 400) : W / 430;
    const escala = Math.exp(Math.log(perto) * (1 - abertura) + Math.log(longe) * abertura);
    const cx = seguindo.x * (1 - abertura) + ((larga ? 112 : 122) + olhar.x * 26) * abertura;
    const cy = seguindo.y * (1 - abertura) + (6 + olhar.y * 20) * abertura;
    const centroX = larga ? W * 0.64 : W / 2, centroY = H / 2, altitude = 760 / escala;
    const oeste = cx - centroX / escala, leste = cx + (W - centroX) / escala, norte = cy - centroY / escala, sul = cy + centroY / escala;
    return {
      cx, cy, escala, centroX, centroY,
      subir: (altura) => altitude / (altitude - altura),
      noQuadro: (x, y, folga) => x + folga > oeste && x - folga < leste && y + folga > norte && y - folga < sul,
    };
  }

  function desenhar(agora: number) {
    quadro = 0;
    const anima = animar || pedida;
    const segundos = anima ? Math.min(0.05, (agora - antes) / 1000) : 0;
    antes = agora;
    const tempo = !anima ? Infinity : partida ? agora - partida : 0;
    if (pedida && tempo > VIAGEM + 3000) pedida = false;
    const metros = andamento(tempo / VIAGEM), ponto = pontoDoTrajeto(metros), naRua = metros > FIM_DA_ALCA;
    const abertura = suavizar((tempo - 6700) / 2600), chegada = suavizar((tempo - 7300) / 900);
    const camera = moverCamera(ponto, tempo, segundos, abertura), { cx, cy, escala, centroX, centroY } = camera;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0e1312';
    ctx.fillRect(0, 0, W, H);
    ctx.setTransform(dpr * escala, 0, 0, dpr * escala, dpr * (centroX - cx * escala), dpr * (centroY - cy * escala));

    desenharRuasDeBaixo();
    desenharRastro(FIM_DA_ALCA, metros);
    if (naRua) desenharCarro(...ponto, true);
    desenharEixos(animar ? segundos : 0, camera.noQuadro);
    desenharRastro(0, Math.min(metros, FIM_DA_ALCA));
    if (!naRua) desenharCarro(...ponto, true);
    desenharLuzes(camera, chegada);
    desenharArvores(camera);
    desenharPredios(camera, chegada);
    if (abertura > 0.6) escreverNomes((x, y) => [centroX + (x - cx) * escala, centroY + (y - cy) * escala], escala, (abertura - 0.6) / 0.4);

    if (visivel && (animar || pedida)) quadro = requestAnimationFrame(desenhar);
  }

  function acordar() {
    if (quadro) return;
    antes = performance.now();
    quadro = requestAnimationFrame(desenhar);
  }

  // A viagem começa quando quase metade do mapa está na tela, e pausa fora dela
  const observador = new IntersectionObserver(([entrada]) => {
    visivel = entrada.isIntersecting;
    if (entrada.intersectionRatio >= 0.45 && !partida) partida = performance.now();
    if (visivel) acordar();
  }, { threshold: [0, 0.45] });
  observador.observe(tela);
  const aoRedimensionar = () => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      medir();
      acordar();
    }, 150);
  };
  addEventListener('resize', aoRedimensionar);

  medir();
  acordar();

  return {
    repetir() {
      Object.assign(seguindo, PARTIDA);
      pedida = !animar;
      partida = performance.now();
      acordar();
    },
    olhar(x, y) {
      olhar.alvoX = x;
      olhar.alvoY = y;
    },
    destruir() {
      cancelAnimationFrame(quadro);
      clearTimeout(espera);
      observador.disconnect();
      removeEventListener('resize', aoRedimensionar);
    },
  };
}
