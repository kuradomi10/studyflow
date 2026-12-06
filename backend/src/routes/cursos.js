// Rotas do ALUNO no cursinho: ver os cursos publicados, assistir às aulas
// e marcar o próprio progresso.
import { Router } from 'express';
import db from '../database.js';
import { autenticar } from '../middlewares/autenticar.js';
import { arvoreDoCurso, percentual } from '../utils/cursos.js';

const router = Router();
// Este router fica montado na raiz da API (/cursos e /aulas). Por isso o login é exigido
// em cada rota, e não com router.use: assim uma rota inexistente continua dando 404.

// GET /cursos → cursos publicados, com o progresso de quem está logado
router.get('/cursos', autenticar, async (req, res) => {
  const cursos = await db.todos(
    `SELECT c.id, c.titulo, c.descricao,
            COUNT(a.id) AS total_aulas,
            COUNT(ac.aula_id) AS aulas_concluidas
     FROM cursos c
     LEFT JOIN modulos m ON m.curso_id = c.id
     LEFT JOIN aulas a ON a.modulo_id = m.id
     LEFT JOIN aulas_concluidas ac ON ac.aula_id = a.id AND ac.usuario_id = ?
     WHERE c.publicado
     GROUP BY c.id, c.titulo, c.descricao
     ORDER BY c.titulo, c.id`,
    [req.usuario.id],
  );
  res.json(cursos.map((curso) => ({ ...curso, percentual: percentual(curso.aulas_concluidas, curso.total_aulas) })));
});

// GET /cursos/:id → o curso com módulos, aulas e o que o aluno já concluiu.
// Curso não publicado responde 404, como se não existisse.
router.get('/cursos/:id', autenticar, async (req, res) => {
  const id = Number(req.params.id);
  const curso = await db.um('SELECT id, titulo, descricao FROM cursos WHERE id = ? AND publicado', [id]);
  if (!curso) return res.status(404).json({ erro: 'Curso não encontrado.' });

  res.json({ ...curso, ...(await arvoreDoCurso(id, { usuarioId: req.usuario.id })) });
});

// Busca uma aula SÓ se o curso dela estiver publicado
function buscarAulaPublicada(id) {
  return db.um(
    `SELECT a.id, a.titulo, a.conteudo, a.youtube_id, a.duracao_minutos,
            m.id AS modulo_id, m.titulo AS modulo_titulo, c.id AS curso_id, c.titulo AS curso_titulo
     FROM aulas a
     JOIN modulos m ON m.id = a.modulo_id
     JOIN cursos c ON c.id = m.curso_id
     WHERE a.id = ? AND c.publicado`,
    [id],
  );
}

// GET /aulas/:id → a aula para assistir, com links para a anterior e a próxima
router.get('/aulas/:id', autenticar, async (req, res) => {
  const aula = await buscarAulaPublicada(Number(req.params.id));
  if (!aula) return res.status(404).json({ erro: 'Aula não encontrada.' });

  // Ordem do curso inteiro: módulo por módulo, aula por aula
  const ordem = await db.todos(
    `SELECT a.id FROM aulas a JOIN modulos m ON m.id = a.modulo_id
     WHERE m.curso_id = ? ORDER BY m.ordem, m.id, a.ordem, a.id`,
    [aula.curso_id],
  );
  const posicao = ordem.findIndex((linha) => linha.id === aula.id);
  const concluida = await db.um('SELECT 1 FROM aulas_concluidas WHERE usuario_id = ? AND aula_id = ?', [
    req.usuario.id,
    aula.id,
  ]);

  res.json({
    ...aula,
    concluida: Boolean(concluida),
    anterior_id: ordem[posicao - 1]?.id ?? null,
    proxima_id: ordem[posicao + 1]?.id ?? null,
  });
});

// PUT /aulas/:id/concluida → marca a aula como concluída.
// PUT porque repetir não muda nada: marcar duas vezes continua uma marcação só.
router.put('/aulas/:id/concluida', autenticar, async (req, res) => {
  const aula = await buscarAulaPublicada(Number(req.params.id));
  if (!aula) return res.status(404).json({ erro: 'Aula não encontrada.' });

  await db.executar('INSERT INTO aulas_concluidas (usuario_id, aula_id) VALUES (?, ?) ON CONFLICT DO NOTHING', [
    req.usuario.id,
    aula.id,
  ]);
  res.json({ concluida: true });
});

// DELETE /aulas/:id/concluida → desmarca
router.delete('/aulas/:id/concluida', autenticar, async (req, res) => {
  const aula = await buscarAulaPublicada(Number(req.params.id));
  if (!aula) return res.status(404).json({ erro: 'Aula não encontrada.' });

  await db.executar('DELETE FROM aulas_concluidas WHERE usuario_id = ? AND aula_id = ?', [req.usuario.id, aula.id]);
  res.json({ concluida: false });
});

export default router;
