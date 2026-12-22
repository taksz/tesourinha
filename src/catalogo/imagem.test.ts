import { describe, expect, it } from 'vitest';
import { LADO_MAXIMO, medidaReduzida, problemaDoArquivo } from './imagem';

const arquivo = (tipo: string, bytes = 1000) => new File([new Uint8Array(bytes)], 'foto', { type: tipo });

describe('problemaDoArquivo', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('aceita %s', (tipo) => {
    expect(problemaDoArquivo(arquivo(tipo))).toBeNull();
  });

  it.each(['image/svg+xml', 'text/html', 'application/pdf', ''])('recusa %s', (tipo) => {
    expect(problemaDoArquivo(arquivo(tipo))).toMatch(/JPG, PNG ou WebP/);
  });

  it('recusa arquivo grande demais', () => {
    expect(problemaDoArquivo(arquivo('image/jpeg', 16 * 1024 * 1024))).toMatch(/15 MB/);
  });
});

describe('medidaReduzida', () => {
  it('encolhe o lado maior até o limite, mantendo a proporção', () => {
    expect(medidaReduzida(4000, 3000)).toEqual({ largura: LADO_MAXIMO, altura: 750 });
    expect(medidaReduzida(3000, 6000)).toEqual({ largura: 500, altura: LADO_MAXIMO });
  });

  it('não aumenta foto pequena', () => {
    expect(medidaReduzida(640, 480)).toEqual({ largura: 640, altura: 480 });
  });
});
