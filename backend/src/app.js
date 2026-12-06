import express from 'express';
import rotasAuth from './routes/auth.js';
import rotasMaterias from './routes/materias.js';
import rotasAvaliacoes from './routes/avaliacoes.js';
import rotasDesempenho from './routes/desempenho.js';
import rotasConteudos from './routes/conteudos.js';
import rotasMetas from './routes/metas.js';
import rotasTarefas from './routes/tarefas.js';
import rotasSessoes from './routes/sessoes.js';
import rotasCalendario from './routes/calendario.js';

// O app MONTA a API (middlewares e rotas), mas não liga o servidor.
// Separar isso do server.js permite que os testes usem a API sem abrir uma porta.
const app = express();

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
app.use('/calendario', rotasCalendario);

// Rota inexistente: responde em JSON, como o resto da API
app.use((req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada.' });
});

// Middleware de ERRO (tem 4 parâmetros): pega qualquer erro não tratado.
// - JSON malformado no corpo → 400, com mensagem clara
// - qualquer outro erro → 500, SEM mostrar detalhes internos ao cliente
//   (detalhes de erro podem revelar informações úteis para um atacante)
app.use((erro, req, res, next) => {
  if (erro.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'O corpo da requisição não é um JSON válido.' });
  }
  console.error(erro);
  res.status(500).json({ erro: 'Erro interno no servidor.' });
});

export default app;
