import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Variáveis de ambiente só para os testes:
    // banco PGlite na memória (vazio a cada arquivo de teste) e um segredo de teste
    env: {
      BANCO_LOCAL: 'memory://',
      JWT_SECRET: 'segredo-usado-apenas-nos-testes',
    },
  },
});
