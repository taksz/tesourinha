import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// No GitHub Pages o site fica em /tesourinha/; no computador, na raiz.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/tesourinha/' : '/',
  plugins: [react()],
  // Duas páginas: o site e o painel da barbearia
  build: { rolldownOptions: { input: ['index.html', 'painel/index.html'] } },
  test: { environment: 'jsdom', setupFiles: './src/testes.ts', restoreMocks: true },
}));
