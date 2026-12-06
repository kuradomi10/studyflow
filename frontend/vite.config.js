import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // PROXY: no desenvolvimento, o front roda em localhost:5173 e a API em localhost:3000.
    // Tudo que o front pedir em /api/... o Vite repassa para a API:
    //   /api/auth/login  →  http://localhost:3000/api/auth/login
    // Assim o navegador acha que é tudo o mesmo site, e não precisamos liberar CORS.
    // Em produção é o próprio Express que entrega o site, então também é o mesmo site.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
