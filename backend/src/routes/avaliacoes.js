import { Router } from 'express';
import db from '../database.js';
import { autenticar } from '../middlewares/autenticar.js';

const router = Router();
router.use(autenticar);

const TIPOS = ['prova', 'trabalho', 'simulado', 'redacao'];

// Campos devolvidos ao cliente. O "percentual" é CALCULADO na consulta,
// não guardado: assim ele nunca fica desatualizado (lembra da normalização?).
const CAMPOS = `
  a.id, a.materia_id, m.nome AS materia, a.tipo, a.titulo,
  a.valor_obtido, a.valor_maximo, a.peso, a.data,
  ROUND(a.valor_obtido * 100.0 / a.valor_maximo, 1) AS percentual
`;

function ehNumero(valor) {
  return typeof valor === 'number' && Number.isFinite(valor);
}

// Aceita só datas reais no formato AAAA-MM-DD (recusa 2026-02-30, por exemplo)
function ehDataValida(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const data = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === texto;
}

// Confere todos os campos de uma vez.
// Devolve { erro } se algo estiver errado, ou { dados } prontos para salvar.
function validarAvaliacao(corpo) {
  const { materia_id, tipo, titulo, valor_obtido, valor_maximo, data } = corpo ?? {};
  const peso = corpo?.peso ?? 1; // peso é opcional: se não vier, vale 1

  if (!Number.isInteger(materia_id)) return { erro: 'Informe a matéria (materia_id).' };
  if (!TIPOS.includes(tipo)) return { erro: `O tipo deve ser um destes: ${TIPOS.join(', ')}.` };
  if (typeof titulo !== 'string' || titulo.trim() === '') return { erro: 'O título é obrigatório.' };
  if (!ehNumero(valor_maximo) || valor_maximo <= 0) {
    return { erro: 'O valor máximo deve ser um número maior que zero.' };
  }
  if (!ehNumero(valor_obtido)) return { erro: 'O valor obtido deve ser um número.' };
  if (valor_obtido < 0 || valor_obtido > valor_maximo) {
    return { erro: 'O valor obtido deve estar entre 0 e o valor máximo.' };
  }
  if (!ehNumero(peso) || peso <= 0) return { erro: 'O peso deve ser um número maior que zero.' };
  if (!ehDataValida(data)) return { erro: 'A data deve estar no formato AAAA-MM-DD.' };

  return {
    dados: { materia_id, tipo, titulo: titulo.trim(), valor_obtido, valor_maximo, peso, data },
  };
}

function materiaEhDoUsuario(materiaId, usuarioId) {
  return db.prepare('SELECT 1 FROM materias WHERE id = ? AND usuario_id = ?').get(materiaId, usuarioId);
}

// JOIN: junta cada avaliação com a sua matéria, para saber quem é o dono
function buscarAvaliacaoDoUsuario(id, usuarioId) {
  return db
    .prepare(
      `SELECT ${CAMPOS} FROM avaliacoes a
       JOIN materias m ON m.id = a.materia_id
       WHERE a.id = ? AND m.usuario_id = ?`,
    )
    .get(id, usuarioId);
}

// GET /avaliacoes            → todas as avaliações do usuário
// GET /avaliacoes?materia_id=3 → só as de uma matéria
router.get('/', (req, res) => {
  let sql = `SELECT ${CAMPOS} FROM avaliacoes a
             JOIN materias m ON m.id = a.materia_id
             WHERE m.usuario_id = ?`;
  const parametros = [req.usuario.id];

  if (req.query.materia_id !== undefined) {
    sql += ' AND a.materia_id = ?';
    parametros.push(Number(req.query.materia_id));
  }

  sql += ' ORDER BY a.data, a.id';
  res.json(db.prepare(sql).all(...parametros));
});

// POST /avaliacoes
router.post('/', (req, res) => {
  const { erro, dados } = validarAvaliacao(req.body);
  if (erro) return res.status(400).json({ erro });

  if (!materiaEhDoUsuario(dados.materia_id, req.usuario.id)) {
    return res.status(404).json({ erro: 'Matéria não encontrada.' });
  }

  const resultado = db
    .prepare(
      `INSERT INTO avaliacoes (materia_id, tipo, titulo, valor_obtido, valor_maximo, peso, data)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(dados.materia_id, dados.tipo, dados.titulo, dados.valor_obtido, dados.valor_maximo, dados.peso, dados.data);

  res.status(201).json(buscarAvaliacaoDoUsuario(resultado.lastInsertRowid, req.usuario.id));
});

// PUT /avaliacoes/:id  → substitui todos os campos da avaliação
router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!buscarAvaliacaoDoUsuario(id, req.usuario.id)) {
    return res.status(404).json({ erro: 'Avaliação não encontrada.' });
  }

  const { erro, dados } = validarAvaliacao(req.body);
  if (erro) return res.status(400).json({ erro });

  // Impede mover a avaliação para a matéria de outra pessoa
  if (!materiaEhDoUsuario(dados.materia_id, req.usuario.id)) {
    return res.status(404).json({ erro: 'Matéria não encontrada.' });
  }

  db.prepare(
    `UPDATE avaliacoes
     SET materia_id = ?, tipo = ?, titulo = ?, valor_obtido = ?, valor_maximo = ?, peso = ?, data = ?
     WHERE id = ?`,
  ).run(dados.materia_id, dados.tipo, dados.titulo, dados.valor_obtido, dados.valor_maximo, dados.peso, dados.data, id);

  res.json(buscarAvaliacaoDoUsuario(id, req.usuario.id));
});

// DELETE /avaliacoes/:id
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!buscarAvaliacaoDoUsuario(id, req.usuario.id)) {
    return res.status(404).json({ erro: 'Avaliação não encontrada.' });
  }

  db.prepare('DELETE FROM avaliacoes WHERE id = ?').run(id);
  res.status(204).send();
});

export default router;
