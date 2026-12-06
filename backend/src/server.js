// Ponto de entrada: confere a configuração e LIGA o servidor.
// A API em si (rotas e middlewares) fica em app.js.

// Sem o segredo, ninguém conseguiria fazer login: melhor parar logo e avisar.
if (!process.env.JWT_SECRET) {
  console.error('Faltou o JWT_SECRET. Copie backend/.env.example para backend/.env e preencha.');
  process.exit(1);
}

// Em produção, os dados PRECISAM ir para um PostgreSQL de verdade:
// o disco das hospedagens gratuitas é apagado a cada reinício.
if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_URL) {
  console.error('Em produção é obrigatório definir DATABASE_URL (endereço do PostgreSQL).');
  process.exit(1);
}

// Só carrega o app (e conecta no banco) depois de conferir a configuração
const { default: app } = await import('./app.js');

const PORTA = Number(process.env.PORT) || 3000;

app.listen(PORTA, () => {
  console.log(`Servidor rodando em http://localhost:${PORTA}`);
});
