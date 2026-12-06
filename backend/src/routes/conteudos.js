import { Router } from 'express';
import db from '../database.js';
import { autenticar } from '../middlewares/autenticar.js';
import { materiaEhDoUsuario } from '../utils/permissoes.js';
import { hojeNoFuso } from '../utils/datas.js';

const router = Router();
router.use(autenticar);

const CAMPOS = 'c.id, c.materia_id, m.nome AS materia, c.titulo, c.revisado, c.revisado_em';

function tituloEhValido(titulo) {
  return typeof titulo === 'string' && titulo.trim() !== '';
}

function buscarConteudoDoUsuario(id, usuarioId) {
  return db.um(
    `SELECT ${CAMPOS} FROM conteudos c
     JOIN materias m ON m.id = c.materia_id
     WHERE c.id = ? AND m.usuario_id = ?`,
    [id, usuarioId],
  );
}

// GET /conteudos                → todos os conteúdos do usuário
// GET /conteudos?materia_id=1   → só os de uma matéria
// GET /conteudos?revisado=false → só o que ainda falta revisar
router.get('/', async (req, res) => {
  let sql = `SELECT ${CAMPOS} FROM conteudos c
             JOIN materias m ON m.id = c.materia_id
             WHERE m.usuario_id = ?`;
  const parametros = [req.usuario.id];

  if (req.query.materia_id !== undefined) {
    sql += ' AND c.materia_id = ?';
    parametros.push(Number(req.query.materia_id));
  }
  if (req.query.revisado === 'true' || req.query.revisado === 'false') {
    sql += ' AND c.revisado = ?';
    parametros.push(req.query.revisado === 'true');
  }

  sql += ' ORDER BY m.nome, c.id';
  res.json(await db.todos(sql, parametros));
});

// POST /conteudos  { materia_id, titulo }
router.post('/', async (req, res) => {
  const materiaId = req.body?.materia_id;
  const titulo = req.body?.titulo;

  if (!Number.isInteger(materiaId)) {
    return res.status(400).json({ erro: 'Informe a matéria (materia_id).' });
  }
  if (!tituloEhValido(titulo)) {
    return res.status(400).json({ erro: 'O título do conteúdo é obrigatório.' });
  }
  if (!(await materiaEhDoUsuario(materiaId, req.usuario.id))) {
    return res.status(404).json({ erro: 'Matéria não encontrada.' });
  }

  const { id } = await db.um('INSERT INTO conteudos (materia_id, titulo) VALUES (?, ?) RETURNING id', [
    materiaId,
    titulo.trim(),
  ]);

  res.status(201).json(await buscarConteudoDoUsuario(id, req.usuario.id));
});

// PATCH /conteudos/:id  { titulo?, revisado? }
// PATCH = atualização PARCIAL: só muda os campos enviados.
// (No PUT das avaliações era preciso mandar tudo; aqui basta { "revisado": true }.)
router.patch('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const atual = await buscarConteudoDoUsuario(id, req.usuario.id);
  if (!atual) {
    return res.status(404).json({ erro: 'Conteúdo não encontrado.' });
  }

  const { titulo, revisado } = req.body ?? {};
  if (titulo === undefined && revisado === undefined) {
    return res.status(400).json({ erro: 'Envie "titulo" e/ou "revisado" para atualizar.' });
  }
  if (titulo !== undefined && !tituloEhValido(titulo)) {
    return res.status(400).json({ erro: 'O título do conteúdo não pode ficar vazio.' });
  }
  if (revisado !== undefined && typeof revisado !== 'boolean') {
    return res.status(400).json({ erro: '"revisado" deve ser true ou false.' });
  }

  const novoTitulo = titulo !== undefined ? titulo.trim() : atual.titulo;
  const novoRevisado = revisado !== undefined ? revisado : atual.revisado;

  // revisado_em: marca a data de hoje quando passa a revisado;
  // mantém a data antiga se já estava revisado; limpa se desmarcar.
  let revisadoEm = null;
  if (novoRevisado) {
    revisadoEm = atual.revisado ? atual.revisado_em : hojeNoFuso();
  }

  await db.executar('UPDATE conteudos SET titulo = ?, revisado = ?, revisado_em = ? WHERE id = ?', [
    novoTitulo,
    novoRevisado,
    revisadoEm,
    id,
  ]);

  res.json(await buscarConteudoDoUsuario(id, req.usuario.id));
});

// DELETE /conteudos/:id
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!(await buscarConteudoDoUsuario(id, req.usuario.id))) {
    return res.status(404).json({ erro: 'Conteúdo não encontrado.' });
  }

  await db.executar('DELETE FROM conteudos WHERE id = ?', [id]);
  res.status(204).send();
});

export default router;
