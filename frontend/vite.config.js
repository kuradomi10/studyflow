import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // PROXY: o front-end roda em localhost:5173 e a API em localhost:3000.
    // Tudo que o front pedir em /api/... o Vite repassa para a API, sem o "/api".
    //   /api/auth/login  →  http://localhost:3000/auth/login
    // Assim o navegador acha que é tudo o mesmo site, e não precisamos liberar CORS.
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        rewrite: (caminho) => caminho.replace(/^\/api/, ''),
      },
    },
  },
})
