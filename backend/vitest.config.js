import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Variáveis de ambiente só para os testes:
    // banco na memória (vazio a cada arquivo de teste) e um segredo de teste
    env: {
      DB_PATH: ':memory:',
      JWT_SECRET: 'segredo-usado-apenas-nos-testes',
    },
  },
});
