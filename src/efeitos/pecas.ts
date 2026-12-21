/** Cobre a área com a imagem nova em peças que se abrem em círculo, da direita para a esquerda. */
export function abrirEmPecas(camada: HTMLElement, imagem: HTMLImageElement): Animation[] {
  const W = camada.clientWidth, H = camada.clientHeight;
  const colunas = Math.max(1, Math.round(W / (W < 500 ? 78 : 104))), linhas = Math.max(1, Math.round((H * colunas) / W));
  const largura = W / colunas, altura = H / linhas;
  // O mesmo enquadramento de `object-fit: cover`
  const escala = Math.max(W / imagem.naturalWidth, H / imagem.naturalHeight);
  const fotoW = imagem.naturalWidth * escala, fotoH = imagem.naturalHeight * escala;

  const pecas = Array.from({ length: colunas * linhas }, (_, i) => {
    const x = (i % colunas) * largura, y = Math.floor(i / colunas) * altura;
    const peca = document.createElement('i');
    Object.assign(peca.style, {
      left: `${x}px`, top: `${y}px`, width: `${largura + 0.5}px`, height: `${altura + 0.5}px`,
      backgroundImage: `url("${imagem.src}")`, backgroundSize: `${fotoW}px ${fotoH}px`,
      backgroundPosition: `${(W - fotoW) / 2 - x}px ${(H - fotoH) / 2 - y}px`,
    });
    return peca;
  });
  camada.replaceChildren(...pecas);
  return pecas.map((peca, i) => peca.animate({ clipPath: ['circle(0%)', 'circle(75%)'] }, {
    duration: 420,
    delay: (colunas - 1 - (i % colunas) + Math.floor(i / colunas)) * 30,
    easing: 'cubic-bezier(.22,1,.36,1)',
    fill: 'both',
  }));
}
