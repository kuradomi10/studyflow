// Rotas do ADMINISTRADOR do cursinho: criar e editar cursos, módulos e aulas,
// e acompanhar o progresso dos alunos.
import { Router } from 'express';
import db from '../database.js';
import { autenticar, exigirAdmin } from '../middlewares/autenticar.js';
import { idDoYoutube, lerTexto, lerOrdem, percentual, arvoreDoCurso, proximaOrdem } from '../utils/cursos.js';

const router = Router();
// Toda rota deste arquivo exige login E papel de administrador
router.use(autenticar, exigirAdmin);

// Lê os campos enviados conforme as REGRAS de cada tipo.
// parcial = true (PATCH): só confere o que veio. Devolve { erro } ou { dados }.
function validar(corpo, regras, parcial) {
  const entrada = corpo ?? {};
  const dados = {};
  for (const [campo, regra] of Object.entries(regras)) {
    if (entrada[campo] === undefined && (parcial || !regra.obrigatorio)) continue;
    const { erro, valor } = regra.ler(entrada[campo]);
    if (erro) return { erro };
    dados[regra.coluna ?? campo] = valor;
  }
  if (parcial && Object.keys(dados).length === 0) {
    return { erro: 'Envie pelo menos um campo para atualizar.' };
  }
  return { dados };
}

const REGRAS_CURSO = {
  titulo: { obrigatorio: true, ler: (v) => lerTexto(v, { rotulo: 'O título do curso', max: 200, obrigatorio: true }) },
  descricao: { ler: (v) => lerTexto(v, { rotulo: 'A descrição', max: 2000 }) },
  publicado: {
    ler: (v) => (typeof v === 'boolean' ? { valor: v } : { erro: '"publicado" deve ser true ou false.' }),
  },
};

const REGRAS_MODULO = {
  titulo: { obrigatorio: true, ler: (v) => lerTexto(v, { rotulo: 'O título do módulo', max: 200, obrigatorio: true }) },
  ordem: { ler: lerOrdem },
};

const REGRAS_AULA = {
  titulo: { obrigatorio: true, ler: (v) => lerTexto(v, { rotulo: 'O título da aula', max: 200, obrigatorio: true }) },
  conteudo: { ler: (v) => lerTexto(v, { rotulo: 'O conteúdo da aula', max: 20000 }) },
  // O admin cola o LINK do vídeo; guardamos só o código dele
  video: {
    coluna: 'youtube_id',
    ler: (v) => {
      if (v === null || v === '') return { valor: null };
      const id = idDoYoutube(v);
      return id ? { valor: id } : { erro: 'Cole um link válido do YouTube (ex: https://youtu.be/...).' };
    },
  },
  duracao_minutos: {
    ler: (v) =>
      v === null || (Number.isInteger(v) && v >= 1 && v <= 1440)
        ? { valor: v }
        : { erro: 'A duração deve ser um número inteiro de minutos (1 a 1440), ou null.' },
  },
  ordem: { ler: lerOrdem },
};

// UPDATE só das colunas que vieram. Os NOMES das colunas vêm das regras acima
// (nunca do usuário); os VALORES vão como parâmetros.
async function atualizar(tabela, id, dados) {
  const colunas = Object.keys(dados);
  return db.executar(`UPDATE ${tabela} SET ${colunas.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [
    ...colunas.map((c) => dados[c]),
    id,
  ]);
}

const CAMPOS_CURSO = 'id, titulo, descricao, publicado, criado_em';

// ---------- Cursos ----------

// GET /admin/cursos → todos os cursos (publicados ou não), com totais
router.get('/cursos', async (req, res) => {
  const cursos = await db.todos(
    `SELECT c.id, c.titulo, c.descricao, c.publicado, c.criado_em,
       (SELECT COUNT(*) FROM modulos m WHERE m.curso_id = c.id) AS total_modulos,
       (SELECT COUNT(*) FROM aulas a JOIN modulos m ON m.id = a.modulo_id WHERE m.curso_id = c.id) AS total_aulas,
       (SELECT COUNT(DISTINCT ac.usuario_id) FROM aulas_concluidas ac
          JOIN aulas a ON a.id = ac.aula_id JOIN modulos m ON m.id = a.modulo_id
          WHERE m.curso_id = c.id) AS total_alunos
     FROM cursos c
     ORDER BY c.criado_em DESC, c.id DESC`,
  );
  res.json(cursos);
});

// POST /admin/cursos  { titulo, descricao?, publicado? }  (nasce como rascunho)
router.post('/cursos', async (req, res) => {
  const { erro, dados } = validar(req.body, REGRAS_CURSO, false);
  if (erro) return res.status(400).json({ erro });

  const curso = await db.um(
    `INSERT INTO cursos (titulo, descricao, publicado, criado_por) VALUES (?, ?, ?, ?) RETURNING ${CAMPOS_CURSO}`,
    [dados.titulo, dados.descricao ?? null, dados.publicado ?? false, req.usuario.id],
  );
  res.status(201).json(curso);
});

// GET /admin/cursos/:id → o curso inteiro, com módulos e aulas completas (para editar)
router.get('/cursos/:id', async (req, res) => {
  const id = Number(req.params.id);
  const curso = await db.um(`SELECT ${CAMPOS_CURSO} FROM cursos WHERE id = ?`, [id]);
  if (!curso) return res.status(404).json({ erro: 'Curso não encontrado.' });

  const { modulos, total_aulas } = await arvoreDoCurso(id, { completo: true });
  // "concluida" não faz sentido na visão do admin
  for (const modulo of modulos) for (const aula of modulo.aulas) delete aula.concluida;
  res.json({ ...curso, total_aulas, modulos });
});

// PATCH /admin/cursos/:id  { titulo?, descricao?, publicado? }
router.patch('/cursos/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!(await db.um('SELECT 1 FROM cursos WHERE id = ?', [id]))) {
    return res.status(404).json({ erro: 'Curso não encontrado.' });
  }
  const { erro, dados } = validar(req.body, REGRAS_CURSO, true);
  if (erro) return res.status(400).json({ erro });

  await atualizar('cursos', id, dados);
  res.json(await db.um(`SELECT ${CAMPOS_CURSO} FROM cursos WHERE id = ?`, [id]));
});

// DELETE /admin/cursos/:id → apaga o curso com todos os módulos, aulas e progresso
router.delete('/cursos/:id', async (req, res) => {
  const apagados = await db.executar('DELETE FROM cursos WHERE id = ?', [Number(req.params.id)]);
  if (apagados === 0) return res.status(404).json({ erro: 'Curso não encontrado.' });
  res.status(204).send();
});

// GET /admin/cursos/:id/alunos → quem já começou o curso e quanto avançou
router.get('/cursos/:id/alunos', async (req, res) => {
  const id = Number(req.params.id);
  if (!(await db.um('SELECT 1 FROM cursos WHERE id = ?', [id]))) {
    return res.status(404).json({ erro: 'Curso não encontrado.' });
  }
  const { total } = await db.um(
    'SELECT COUNT(*) AS total FROM aulas a JOIN modulos m ON m.id = a.modulo_id WHERE m.curso_id = ?',
    [id],
  );
  const alunos = await db.todos(
    `SELECT u.id, u.nome, u.email, COUNT(*) AS aulas_concluidas, MAX(ac.concluida_em) AS ultima_atividade
     FROM aulas_concluidas ac
     JOIN aulas a ON a.id = ac.aula_id
     JOIN modulos m ON m.id = a.modulo_id
     JOIN usuarios u ON u.id = ac.usuario_id
     WHERE m.curso_id = ?
     GROUP BY u.id, u.nome, u.email
     ORDER BY aulas_concluidas DESC, u.nome`,
    [id],
  );
  res.json(alunos.map((aluno) => ({ ...aluno, percentual: percentual(aluno.aulas_concluidas, total) })));
});

// ---------- Módulos ----------

// POST /admin/cursos/:id/modulos  { titulo }  → entra no fim do curso
router.post('/cursos/:id/modulos', async (req, res) => {
  const cursoId = Number(req.params.id);
  if (!(await db.um('SELECT 1 FROM cursos WHERE id = ?', [cursoId]))) {
    return res.status(404).json({ erro: 'Curso não encontrado.' });
  }
  const { erro, dados } = validar(req.body, REGRAS_MODULO, false);
  if (erro) return res.status(400).json({ erro });

  const modulo = await db.um('INSERT INTO modulos (curso_id, titulo, ordem) VALUES (?, ?, ?) RETURNING id, curso_id, titulo, ordem', [
    cursoId,
    dados.titulo,
    dados.ordem ?? (await proximaOrdem('modulos', 'curso_id', cursoId)),
  ]);
  res.status(201).json(modulo);
});

// PATCH /admin/modulos/:id  { titulo?, ordem? }
router.patch('/modulos/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!(await db.um('SELECT 1 FROM modulos WHERE id = ?', [id]))) {
    return res.status(404).json({ erro: 'Módulo não encontrado.' });
  }
  const { erro, dados } = validar(req.body, REGRAS_MODULO, true);
  if (erro) return res.status(400).json({ erro });

  await atualizar('modulos', id, dados);
  res.json(await db.um('SELECT id, curso_id, titulo, ordem FROM modulos WHERE id = ?', [id]));
});

// DELETE /admin/modulos/:id → apaga o módulo e as aulas dele
router.delete('/modulos/:id', async (req, res) => {
  const apagados = await db.executar('DELETE FROM modulos WHERE id = ?', [Number(req.params.id)]);
  if (apagados === 0) return res.status(404).json({ erro: 'Módulo não encontrado.' });
  res.status(204).send();
});

// ---------- Aulas ----------

const CAMPOS_AULA = 'id, modulo_id, titulo, conteudo, youtube_id, duracao_minutos, ordem';

// POST /admin/modulos/:id/aulas  { titulo, conteudo?, video?, duracao_minutos? }
router.post('/modulos/:id/aulas', async (req, res) => {
  const moduloId = Number(req.params.id);
  if (!(await db.um('SELECT 1 FROM modulos WHERE id = ?', [moduloId]))) {
    return res.status(404).json({ erro: 'Módulo não encontrado.' });
  }
  const { erro, dados } = validar(req.body, REGRAS_AULA, false);
  if (erro) return res.status(400).json({ erro });

  const aula = await db.um(
    `INSERT INTO aulas (modulo_id, titulo, conteudo, youtube_id, duracao_minutos, ordem)
     VALUES (?, ?, ?, ?, ?, ?) RETURNING ${CAMPOS_AULA}`,
    [
      moduloId,
      dados.titulo,
      dados.conteudo ?? null,
      dados.youtube_id ?? null,
      dados.duracao_minutos ?? null,
      dados.ordem ?? (await proximaOrdem('aulas', 'modulo_id', moduloId)),
    ],
  );
  res.status(201).json(aula);
});

// PATCH /admin/aulas/:id → atualiza só os campos enviados (null apaga um opcional)
router.patch('/aulas/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!(await db.um('SELECT 1 FROM aulas WHERE id = ?', [id]))) {
    return res.status(404).json({ erro: 'Aula não encontrada.' });
  }
  const { erro, dados } = validar(req.body, REGRAS_AULA, true);
  if (erro) return res.status(400).json({ erro });

  await atualizar('aulas', id, dados);
  res.json(await db.um(`SELECT ${CAMPOS_AULA} FROM aulas WHERE id = ?`, [id]));
});

// DELETE /admin/aulas/:id
router.delete('/aulas/:id', async (req, res) => {
  const apagadas = await db.executar('DELETE FROM aulas WHERE id = ?', [Number(req.params.id)]);
  if (apagadas === 0) return res.status(404).json({ erro: 'Aula não encontrada.' });
  res.status(204).send();
});

export default router;
