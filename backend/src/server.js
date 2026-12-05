// Ponto de entrada: confere a configuração e LIGA o servidor.
// A API em si (rotas e middlewares) fica em app.js.
import app from './app.js';

// Sem o segredo, ninguém conseguiria fazer login: melhor parar logo e avisar.
if (!process.env.JWT_SECRET) {
  console.error('Faltou o JWT_SECRET. Copie backend/.env.example para backend/.env e preencha.');
  process.exit(1);
}

const PORTA = Number(process.env.PORT) || 3000;

app.listen(PORTA, () => {
  console.log(`Servidor rodando em http://localhost:${PORTA}`);
});
