import express from 'express';
import rotasAuth from './routes/auth.js';
import rotasMaterias from './routes/materias.js';
import rotasAvaliacoes from './routes/avaliacoes.js';
import rotasDesempenho from './routes/desempenho.js';
import rotasConteudos from './routes/conteudos.js';
import rotasMetas from './routes/metas.js';
import rotasTarefas from './routes/tarefas.js';
import rotasSessoes from './routes/sessoes.js';

// Sem o segredo, ninguém conseguiria fazer login: melhor parar logo e avisar.
if (!process.env.JWT_SECRET) {
  console.error('Faltou o JWT_SECRET. Copie backend/.env.example para backend/.env e preencha.');
  process.exit(1);
}

const app = express();
const PORTA = 3000;

// Middleware: transforma o JSON enviado no corpo da requisição em um objeto (req.body)
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ mensagem: 'StudyFlow API funcionando!' });
});

// Cada grupo de rotas mora no seu próprio arquivo, dentro de src/routes
app.use('/auth', rotasAuth);
app.use('/materias', rotasMaterias);
app.use('/avaliacoes', rotasAvaliacoes);
app.use('/desempenho', rotasDesempenho);
app.use('/conteudos', rotasConteudos);
app.use('/metas', rotasMetas);
app.use('/tarefas', rotasTarefas);
app.use('/sessoes', rotasSessoes);

app.listen(PORTA, () => {
  console.log(`Servidor rodando em http://localhost:${PORTA}`);
});
