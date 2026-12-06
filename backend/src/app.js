import express from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import rotasAuth from './routes/auth.js';
import rotasMaterias from './routes/materias.js';
import rotasAvaliacoes from './routes/avaliacoes.js';
import rotasDesempenho from './routes/desempenho.js';
import rotasConteudos from './routes/conteudos.js';
import rotasMetas from './routes/metas.js';
import rotasTarefas from './routes/tarefas.js';
import rotasSessoes from './routes/sessoes.js';
import rotasCalendario from './routes/calendario.js';
import rotasAdmin from './routes/admin.js';
import rotasCursos from './routes/cursos.js';

// O app MONTA a API (middlewares e rotas), mas não liga o servidor.
// Separar isso do server.js permite que os testes usem a API sem abrir uma porta.
const app = express();

// Em produção o app fica atrás do proxy da hospedagem (Render).
// Isso faz o Express ler o IP verdadeiro do visitante (usado no limite de tentativas).
app.set('trust proxy', 1);

// Não anuncia "X-Powered-By: Express" (não precisa contar a tecnologia para atacantes)
app.disable('x-powered-by');

// Middleware: transforma o JSON enviado no corpo da requisição em um objeto (req.body)
app.use(express.json());

// Toda a API fica sob /api (ex: /api/auth/login).
// Assim o mesmo servidor também pode entregar o site em /, /materias, /tarefas...
// sem misturar as páginas do React com as rotas da API.
const api = express.Router();

api.get('/', (req, res) => {
  res.json({ mensagem: 'StudyFlow API funcionando!' });
});

// Cada grupo de rotas mora no seu próprio arquivo, dentro de src/routes
api.use('/auth', rotasAuth);
api.use('/materias', rotasMaterias);
api.use('/avaliacoes', rotasAvaliacoes);
api.use('/desempenho', rotasDesempenho);
api.use('/conteudos', rotasConteudos);
api.use('/metas', rotasMetas);
api.use('/tarefas', rotasTarefas);
api.use('/sessoes', rotasSessoes);
api.use('/calendario', rotasCalendario);
// Fase 2: cursinho
api.use('/admin', rotasAdmin);
api.use('/', rotasCursos); // /cursos e /aulas

// Rota inexistente DA API: responde em JSON
api.use((req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada.' });
});

app.use('/api', api);

// ---------- O site (front-end) ----------
// Em produção, o "npm run build" do front gera a pasta frontend/dist.
// Se ela existir, o Express entrega esses arquivos: um só servidor para site + API.
const pastaDoSite = path.join(import.meta.dirname, '..', '..', 'frontend', 'dist');
if (existsSync(pastaDoSite)) {
  // Arquivos com "hash" no nome (assets/index-a1b2c3.js) nunca mudam: o navegador pode guardar por 1 ano
  app.use('/assets', express.static(path.join(pastaDoSite, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(pastaDoSite));
  // Qualquer outra página (/materias/3, /tarefas...) devolve o index.html:
  // quem decide o que mostrar é o React Router, no navegador
  app.get('/{*caminho}', (req, res) => {
    res.sendFile(path.join(pastaDoSite, 'index.html'));
  });
}

// Qualquer outro endereço (sem o site construído): 404 em JSON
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
  // Erros do Postgres para valores fora do formato ou do tamanho da coluna
  // (ex: id 99999999999 numa coluna INTEGER): é um pedido inválido, não falha do servidor
  if (erro.code === '22P02' || erro.code === '22003') {
    return res.status(400).json({ erro: 'Algum valor enviado é inválido.' });
  }
  console.error(erro);
  res.status(500).json({ erro: 'Erro interno no servidor.' });
});

export default app;
