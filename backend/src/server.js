import express from 'express';
import db from './database.js';

const app = express();
const PORTA = 3000;

// Middleware: transforma o JSON enviado no corpo da requisição em um objeto (req.body)
app.use(express.json());

// Função reutilizável: diz se o nome recebido é um texto não vazio.
function nomeEhValido(nome) {
  return typeof nome === 'string' && nome.trim() !== '';
}

// Busca uma matéria pelo id. Devolve a matéria ou undefined se não existir.
function buscarMateria(id) {
  return db.prepare('SELECT id, nome FROM materias WHERE id = ?').get(id);
}

app.get('/', (req, res) => {
  res.json({ mensagem: 'StudyFlow API funcionando!' });
});

// R do CRUD: lista todas as matérias
app.get('/materias', (req, res) => {
  const materias = db.prepare('SELECT id, nome FROM materias ORDER BY id').all();
  res.json(materias);
});

// C do CRUD: cria uma nova matéria
app.post('/materias', (req, res) => {
  const nome = req.body?.nome;

  if (!nomeEhValido(nome)) {
    return res.status(400).json({ erro: 'O nome da matéria é obrigatório.' });
  }

  // O "?" é um espaço reservado: o banco recebe o valor separado do comando SQL.
  // Isso impede SQL Injection (alguém enviar um nome que "vira" comando SQL).
  const resultado = db.prepare('INSERT INTO materias (nome) VALUES (?)').run(nome.trim());

  res.status(201).json(buscarMateria(resultado.lastInsertRowid));
});

// U do CRUD: atualiza o nome de uma matéria. O ":id" é um parâmetro da rota.
app.put('/materias/:id', (req, res) => {
  const id = Number(req.params.id); // o que vem na URL é texto: "3" vira 3

  if (!buscarMateria(id)) {
    return res.status(404).json({ erro: 'Matéria não encontrada.' });
  }

  const nome = req.body?.nome;
  if (!nomeEhValido(nome)) {
    return res.status(400).json({ erro: 'O nome da matéria é obrigatório.' });
  }

  db.prepare('UPDATE materias SET nome = ? WHERE id = ?').run(nome.trim(), id);
  res.json(buscarMateria(id));
});

// D do CRUD: apaga uma matéria
app.delete('/materias/:id', (req, res) => {
  const id = Number(req.params.id);
  const resultado = db.prepare('DELETE FROM materias WHERE id = ?').run(id);

  // "changes" diz quantas linhas foram apagadas. Zero = o id não existia.
  if (resultado.changes === 0) {
    return res.status(404).json({ erro: 'Matéria não encontrada.' });
  }

  res.status(204).send(); // 204 = deu certo, sem conteúdo para devolver
});

app.listen(PORTA, () => {
  console.log(`Servidor rodando em http://localhost:${PORTA}`);
});
