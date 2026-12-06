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
  return db.um(`SELECT ${CAMPOS} FROM metas WHERE id = ? AND usuario_id = ?`, [id, usuarioId]);
}

// GET /metas → todas as metas do usuário, da mais próxima para a mais distante
router.get('/', async (req, res) => {
  const hoje = hojeNoFuso();
  const metas = await db.todos(`SELECT ${CAMPOS} FROM metas WHERE usuario_id = ? ORDER BY data_prova, id`, [
    req.usuario.id,
  ]);
  res.json(metas.map((meta) => formatar(meta, hoje)));
});

// GET /metas/proxima → a próxima prova que ainda não passou (para o painel).
// Devolve null se não houver nenhuma.
router.get('/proxima', async (req, res) => {
  const hoje = hojeNoFuso();
  const meta = await db.um(
    `SELECT ${CAMPOS} FROM metas
     WHERE usuario_id = ? AND data_prova >= ?
     ORDER BY data_prova, id LIMIT 1`,
    [req.usuario.id, hoje],
  );
  res.json(meta ? formatar(meta, hoje) : null);
});

// POST /metas  { titulo, data_prova, curso?, instituicao?, nota_corte? }
router.post('/', async (req, res) => {
  const { erro, dados } = validarMeta(req.body, false);
  if (erro) return res.status(400).json({ erro });

  const meta = await db.um(
    `INSERT INTO metas (usuario_id, titulo, data_prova, curso, instituicao, nota_corte)
     VALUES (?, ?, ?, ?, ?, ?) RETURNING ${CAMPOS}`,
    [req.usuario.id, dados.titulo, dados.data_prova, dados.curso ?? null, dados.instituicao ?? null, dados.nota_corte ?? null],
  );

  res.status(201).json(formatar(meta));
});

// PATCH /metas/:id → atualiza só os campos enviados
router.patch('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const atual = await buscarMetaDoUsuario(id, req.usuario.id);
  if (!atual) return res.status(404).json({ erro: 'Meta não encontrada.' });

  const { erro, dados } = validarMeta(req.body, true);
  if (erro) return res.status(400).json({ erro });

  // Junta o que já existia com o que mudou (o que vem depois sobrescreve)
  const meta = { ...atual, ...dados };

  await db.executar(
    `UPDATE metas SET titulo = ?, data_prova = ?, curso = ?, instituicao = ?, nota_corte = ?
     WHERE id = ?`,
    [meta.titulo, meta.data_prova, meta.curso, meta.instituicao, meta.nota_corte, id],
  );

  res.json(formatar(await buscarMetaDoUsuario(id, req.usuario.id)));
});

// DELETE /metas/:id
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const apagadas = await db.executar('DELETE FROM metas WHERE id = ? AND usuario_id = ?', [id, req.usuario.id]);

  if (apagadas === 0) return res.status(404).json({ erro: 'Meta não encontrada.' });
  res.status(204).send();
});

export default router;
