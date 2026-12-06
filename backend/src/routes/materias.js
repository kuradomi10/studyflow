import { Router } from 'express';
import db from '../database.js';
import { autenticar } from '../middlewares/autenticar.js';

const router = Router();

// Todas as rotas deste arquivo exigem login
router.use(autenticar);

function nomeEhValido(nome) {
  return typeof nome === 'string' && nome.trim() !== '';
}

// Busca a matéria SOMENTE se ela pertencer ao usuário logado.
// Se for de outra pessoa, o resultado é igual a "não existe" (404):
// assim ninguém descobre nem mexe nas matérias dos outros.
function buscarMateriaDoUsuario(id, usuarioId) {
  return db.um('SELECT id, nome FROM materias WHERE id = ? AND usuario_id = ?', [id, usuarioId]);
}

// GET /materias  →  lista as matérias do usuário logado
router.get('/', async (req, res) => {
  const materias = await db.todos('SELECT id, nome FROM materias WHERE usuario_id = ? ORDER BY id', [req.usuario.id]);
  res.json(materias);
});

// GET /materias/:id  →  uma matéria só (usada pela tela de detalhes)
router.get('/:id', async (req, res) => {
  const materia = await buscarMateriaDoUsuario(Number(req.params.id), req.usuario.id);
  if (!materia) {
    return res.status(404).json({ erro: 'Matéria não encontrada.' });
  }
  res.json(materia);
});

// POST /materias  { nome }
router.post('/', async (req, res) => {
  const nome = req.body?.nome;
  if (!nomeEhValido(nome)) {
    return res.status(400).json({ erro: 'O nome da matéria é obrigatório.' });
  }

  // O "?" impede SQL Injection: o valor vai separado do comando SQL.
  const materia = await db.um('INSERT INTO materias (nome, usuario_id) VALUES (?, ?) RETURNING id, nome', [
    nome.trim(),
    req.usuario.id,
  ]);
  res.status(201).json(materia);
});

// PUT /materias/:id  { nome }
router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);

  if (!(await buscarMateriaDoUsuario(id, req.usuario.id))) {
    return res.status(404).json({ erro: 'Matéria não encontrada.' });
  }

  const nome = req.body?.nome;
  if (!nomeEhValido(nome)) {
    return res.status(400).json({ erro: 'O nome da matéria é obrigatório.' });
  }

  await db.executar('UPDATE materias SET nome = ? WHERE id = ? AND usuario_id = ?', [nome.trim(), id, req.usuario.id]);
  res.json(await buscarMateriaDoUsuario(id, req.usuario.id));
});

// DELETE /materias/:id
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const apagadas = await db.executar('DELETE FROM materias WHERE id = ? AND usuario_id = ?', [id, req.usuario.id]);

  if (apagadas === 0) {
    return res.status(404).json({ erro: 'Matéria não encontrada.' });
  }
  res.status(204).send();
});

export default router;
