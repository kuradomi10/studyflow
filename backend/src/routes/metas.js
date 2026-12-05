import { Router } from 'express';
import db from '../database.js';
import { autenticar } from '../middlewares/autenticar.js';
import { ehDataValida, hojeNoFuso, diasEntre } from '../utils/datas.js';

const router = Router();
router.use(autenticar);

const CAMPOS = 'id, titulo, data_prova, curso, instituicao, nota_corte';

// Acrescenta os campos calculados: quantos dias faltam e a situação da meta
function formatar(meta, hoje = hojeNoFuso()) {
  if (!meta) return meta;
  const dias = diasEntre(hoje, meta.data_prova);

  let status = 'futura';
  if (dias === 0) status = 'hoje';
  if (dias < 0) status = 'encerrada';

  return { ...meta, dias_restantes: Math.max(dias, 0), status };
}

function textoOpcionalEhValido(valor) {
  return valor === null || (typeof valor === 'string' && valor.trim() !== '');
}

// Valida os campos recebidos.
// - parcial = false (POST): titulo e data_prova são obrigatórios
// - parcial = true (PATCH): só confere os campos que vieram
// Devolve { erro } ou { dados } com os campos já limpos.
function validarMeta(corpo, parcial) {
  const entrada = corpo ?? {};
  const dados = {};

  if (entrada.titulo !== undefined || !parcial) {
    if (typeof entrada.titulo !== 'string' || entrada.titulo.trim() === '') {
      return { erro: 'O título da meta é obrigatório (ex: "ENEM 2027").' };
    }
    dados.titulo = entrada.titulo.trim();
  }

  if (entrada.data_prova !== undefined || !parcial) {
    if (!ehDataValida(entrada.data_prova)) {
      return { erro: 'A data da prova deve estar no formato AAAA-MM-DD.' };
    }
    dados.data_prova = entrada.data_prova;
  }

  // Campos opcionais: texto preenchido, ou null para apagar o valor
  for (const campo of ['curso', 'instituicao']) {
    if (entrada[campo] !== undefined) {
      if (!textoOpcionalEhValido(entrada[campo])) {
        return { erro: `"${campo}" deve ser um texto preenchido ou null.` };
      }
      dados[campo] = entrada[campo] === null ? null : entrada[campo].trim();
    }
  }

  if (entrada.nota_corte !== undefined) {
    const nota = entrada.nota_corte;
    if (nota !== null && (typeof nota !== 'number' || !Number.isFinite(nota) || nota < 0)) {
      return { erro: 'A nota de corte deve ser um número maior ou igual a zero, ou null.' };
    }
    dados.nota_corte = nota;
  }

  if (parcial && Object.keys(dados).length === 0) {
    return { erro: 'Envie pelo menos um campo para atualizar.' };
  }
  return { dados };
}

function buscarMetaDoUsuario(id, usuarioId) {
  return db.prepare(`SELECT ${CAMPOS} FROM metas WHERE id = ? AND usuario_id = ?`).get(id, usuarioId);
}

// GET /metas → todas as metas do usuário, da mais próxima para a mais distante
router.get('/', (req, res) => {
  const hoje = hojeNoFuso();
  const metas = db
    .prepare(`SELECT ${CAMPOS} FROM metas WHERE usuario_id = ? ORDER BY data_prova, id`)
    .all(req.usuario.id);
  res.json(metas.map((meta) => formatar(meta, hoje)));
});

// GET /metas/proxima → a próxima prova que ainda não passou (para o painel).
// Devolve null se não houver nenhuma.
router.get('/proxima', (req, res) => {
  const hoje = hojeNoFuso();
  // Datas AAAA-MM-DD podem ser comparadas como texto: "2026-12-05" < "2027-11-07"
  const meta = db
    .prepare(
      `SELECT ${CAMPOS} FROM metas
       WHERE usuario_id = ? AND data_prova >= ?
       ORDER BY data_prova, id LIMIT 1`,
    )
    .get(req.usuario.id, hoje);
  res.json(meta ? formatar(meta, hoje) : null);
});

// POST /metas  { titulo, data_prova, curso?, instituicao?, nota_corte? }
router.post('/', (req, res) => {
  const { erro, dados } = validarMeta(req.body, false);
  if (erro) return res.status(400).json({ erro });

  const resultado = db
    .prepare(
      `INSERT INTO metas (usuario_id, titulo, data_prova, curso, instituicao, nota_corte)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      req.usuario.id,
      dados.titulo,
      dados.data_prova,
      dados.curso ?? null,
      dados.instituicao ?? null,
      dados.nota_corte ?? null,
    );

  res.status(201).json(formatar(buscarMetaDoUsuario(resultado.lastInsertRowid, req.usuario.id)));
});

// PATCH /metas/:id → atualiza só os campos enviados
router.patch('/:id', (req, res) => {
  const id = Number(req.params.id);
  const atual = buscarMetaDoUsuario(id, req.usuario.id);
  if (!atual) return res.status(404).json({ erro: 'Meta não encontrada.' });

  const { erro, dados } = validarMeta(req.body, true);
  if (erro) return res.status(400).json({ erro });

  // Junta o que já existia com o que mudou (o que vem depois sobrescreve)
  const meta = { ...atual, ...dados };

  db.prepare(
    `UPDATE metas SET titulo = ?, data_prova = ?, curso = ?, instituicao = ?, nota_corte = ?
     WHERE id = ?`,
  ).run(meta.titulo, meta.data_prova, meta.curso, meta.instituicao, meta.nota_corte, id);

  res.json(formatar(buscarMetaDoUsuario(id, req.usuario.id)));
});

// DELETE /metas/:id
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const resultado = db
    .prepare('DELETE FROM metas WHERE id = ? AND usuario_id = ?')
    .run(id, req.usuario.id);

  if (resultado.changes === 0) return res.status(404).json({ erro: 'Meta não encontrada.' });
  res.status(204).send();
});

export default router;
