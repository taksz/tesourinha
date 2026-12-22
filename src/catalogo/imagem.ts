/** Fotos enviadas na demonstração: conferidas, reduzidas e regravadas antes de guardar. */

export const LADO_MAXIMO = 1000;
const TIPOS = ['image/jpeg', 'image/png', 'image/webp'];
const TAMANHO_MAXIMO = 15 * 1024 * 1024;
/** Arquivo pequeno pode declarar dimensões enormes; acima disto a decodificação esgota a memória. */
const PIXELS_MAXIMOS = 40_000_000;

/** Motivo para recusar o arquivo, ou nulo se dá para usar. */
export function problemaDoArquivo(arquivo: File): string | null {
  if (!TIPOS.includes(arquivo.type)) return 'Envie uma foto em JPG, PNG ou WebP.';
  if (arquivo.size > TAMANHO_MAXIMO) return 'A foto pode ter até 15 MB.';
  return null;
}

export function medidaReduzida(largura: number, altura: number): { largura: number; altura: number } {
  const escala = Math.min(1, LADO_MAXIMO / Math.max(largura, altura));
  return { largura: Math.round(largura * escala), altura: Math.round(altura * escala) };
}

/**
 * Redesenha a foto num canvas e grava de novo em WebP. Além de economizar espaço, isso deixa
 * para trás os dados escondidos do arquivo original, como a localização de onde foi tirada.
 */
export async function reduzirFoto(arquivo: File): Promise<Blob> {
  const problema = problemaDoArquivo(arquivo);
  if (problema) throw new Error(problema);
  // A tag <img> lê as dimensões do cabeçalho antes de desenhar, o que barra a imagem-bomba
  const endereco = URL.createObjectURL(arquivo);
  const imagem = new Image();
  try {
    // O evento load já traz as dimensões; a decodificação dos pixels só vem ao desenhar
    await new Promise<void>((pronto, falha) => {
      imagem.onload = () => pronto();
      imagem.onerror = () => falha(new Error('imagem inválida'));
      imagem.src = endereco;
    });
  } catch {
    URL.revokeObjectURL(endereco);
    throw new Error('Não deu para abrir essa foto. Tente outra.');
  }
  if (imagem.naturalWidth * imagem.naturalHeight > PIXELS_MAXIMOS) {
    URL.revokeObjectURL(endereco);
    throw new Error('Essa foto tem resolução grande demais. Use uma de até 40 megapixels.');
  }
  const { largura, altura } = medidaReduzida(imagem.naturalWidth, imagem.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = largura;
  canvas.height = altura;
  const contexto = canvas.getContext('2d');
  if (contexto) contexto.drawImage(imagem, 0, 0, largura, altura);
  URL.revokeObjectURL(endereco);
  if (!contexto) throw new Error('Este navegador não consegue preparar a foto.');
  const gravar = (tipo: string) => new Promise<Blob | null>((pronto) => canvas.toBlob(pronto, tipo, 0.82));
  // Navegador sem WebP devolve PNG; nesse caso JPEG fica bem menor
  let foto = await gravar('image/webp');
  if (!foto || foto.type !== 'image/webp') foto = await gravar('image/jpeg');
  if (!foto) throw new Error('Não deu para preparar a foto. Tente outra.');
  return foto;
}
