import { describe, expect, it } from 'vitest';
import { andamento, FIM_DA_ALCA, pontoDoTrajeto, TAMANHO_DO_TRAJETO } from './mapa.trajeto';

describe('trajeto até a barbearia', () => {
  it('não tem saltos: um metro andado move o carro no máximo um metro', () => {
    let [x, y] = pontoDoTrajeto(0);
    for (let s = 1; s <= TAMANHO_DO_TRAJETO; s++) {
      const [nx, ny] = pontoDoTrajeto(s);
      expect(Math.hypot(nx - x, ny - y)).toBeLessThan(1.02);
      [x, y] = [nx, ny];
    }
  });

  it('desce o Eixinho, sai da alça para leste e para em frente à loja', () => {
    expect(pontoDoTrajeto(0)[2]).toBeCloseTo(Math.PI / 2);
    expect(Math.cos(pontoDoTrajeto(FIM_DA_ALCA + 5)[2])).toBeCloseTo(1);
    const [x, y] = pontoDoTrajeto(TAMANHO_DO_TRAJETO);
    expect(x).toBeCloseTo(300, 0);
    expect(y).toBeCloseTo(18.5, 0);
  });

  it('o carro nunca anda para trás e chega no fim', () => {
    let antes = -1;
    for (let p = 0; p <= 1; p += 0.005) {
      const s = andamento(p);
      expect(s).toBeGreaterThanOrEqual(antes);
      antes = s;
    }
    expect(andamento(1)).toBe(TAMANHO_DO_TRAJETO);
    expect(andamento(3)).toBe(TAMANHO_DO_TRAJETO);
  });
});
