import { Router } from 'express';
import db from '../database.js';
import { autenticar } from '../middlewares/autenticar.js';
import { materiaEhDoUsuario } from '../utils/permissoes.js';

const router = Router();
router.use(autenticar);

const CAMPOS = 'c.id, c.materia_id, m.nome AS materia, c.titulo, c.revisado, c.revisado_em';

// O banco devolve revisado como 0 ou 1. Para o cliente, true/false é mais claro.
function formatar(conteudo) {
  return conteudo && { ...conteudo, revisado: conteudo.revisado === 1 };
}

function tituloEhValido(titulo) {
  return typeof titulo === 'string' && titulo.trim() !== '';
}

function buscarConteudoDoUsuario(id, usuarioId) {
  const conteudo = db
    .prepare(
      `SELECT ${CAMPOS} FROM conteudos c
       JOIN materias m ON m.id = c.materia_id
       WHERE c.id = ? AND m.usuario_id = ?`,
    )
    .get(id, usuarioId);
  return formatar(conteudo);
}

// GET /conteudos                → todos os conteúdos do usuário
// GET /conteudos?materia_id=1   → só os de uma matéria
// GET /conteudos?revisado=false → só o que ainda falta revisar
router.get('/', (req, res) => {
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
    parametros.push(req.query.revisado === 'true' ? 1 : 0);
  }

  sql += ' ORDER BY m.nome, c.id';
  res.json(db.prepare(sql).all(...parametros).map(formatar));
});

// POST /conteudos  { materia_id, titulo }
router.post('/', (req, res) => {
  const materiaId = req.body?.materia_id;
  const titulo = req.body?.titulo;

  if (!Number.isInteger(materiaId)) {
    return res.status(400).json({ erro: 'Informe a matéria (materia_id).' });
  }
  if (!tituloEhValido(titulo)) {
    return res.status(400).json({ erro: 'O título do conteúdo é obrigatório.' });
  }
  if (!materiaEhDoUsuario(materiaId, req.usuario.id)) {
    return res.status(404).json({ erro: 'Matéria não encontrada.' });
  }

  const resultado = db
    .prepare('INSERT INTO conteudos (materia_id, titulo) VALUES (?, ?)')
    .run(materiaId, titulo.trim());

  res.status(201).json(buscarConteudoDoUsuario(resultado.lastInsertRowid, req.usuario.id));
});

// PATCH /conteudos/:id  { titulo?, revisado? }
// PATCH = atualização PARCIAL: só muda os campos enviados.
// (No PUT das avaliações era preciso mandar tudo; aqui basta { "revisado": true }.)
router.patch('/:id', (req, res) => {
  const id = Number(req.params.id);
  const atual = buscarConteudoDoUsuario(id, req.usuario.id);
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
    revisadoEm = atual.revisado ? atual.revisado_em : new Date().toISOString().slice(0, 10);
  }

  db.prepare('UPDATE conteudos SET titulo = ?, revisado = ?, revisado_em = ? WHERE id = ?').run(
    novoTitulo,
    novoRevisado ? 1 : 0,
    revisadoEm,
    id,
  );

  res.json(buscarConteudoDoUsuario(id, req.usuario.id));
});

// DELETE /conteudos/:id
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!buscarConteudoDoUsuario(id, req.usuario.id)) {
    return res.status(404).json({ erro: 'Conteúdo não encontrado.' });
  }

  db.prepare('DELETE FROM conteudos WHERE id = ?').run(id);
  res.status(204).send();
});

export default router;
