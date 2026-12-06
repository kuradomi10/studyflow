import { Router } from 'express';
import db from '../database.js';
import { autenticar } from '../middlewares/autenticar.js';

const router = Router();
router.use(autenticar);

// GET /desempenho → um resumo por matéria do usuário logado.
//
// Média ponderada em porcentagem:
//   soma( percentual × peso ) ÷ soma( peso )
// Ex: prova 80% (peso 2) e trabalho 50% (peso 1) → (80×2 + 50×1) ÷ 3 = 70%
//
// - LEFT JOIN: inclui matérias SEM avaliações (a média delas vem como null)
// - GROUP BY: junta as linhas de cada matéria numa só, para calcular soma/contagem
//
// Os conteúdos são contados em SUBCONSULTAS, e não com outro JOIN.
// Motivo: juntar avaliações E conteúdos no mesmo JOIN multiplica as linhas
// (3 avaliações × 4 conteúdos = 12 linhas), e as somas e contagens sairiam erradas.
router.get('/', async (req, res) => {
  // ::numeric → o ROUND do Postgres com casas decimais precisa do tipo NUMERIC
  const resumo = await db.todos(
    `SELECT
         m.id   AS materia_id,
         m.nome AS materia,
         COUNT(a.id) AS total_avaliacoes,
         ROUND((SUM(a.valor_obtido * 100 / a.valor_maximo * a.peso) / SUM(a.peso))::numeric, 1) AS media_percentual,
         ROUND(MAX(a.valor_obtido * 100 / a.valor_maximo)::numeric, 1) AS melhor_percentual,
         ROUND(MIN(a.valor_obtido * 100 / a.valor_maximo)::numeric, 1) AS pior_percentual,
         (SELECT COUNT(*) FROM conteudos c WHERE c.materia_id = m.id) AS total_conteudos,
         (SELECT COUNT(*) FROM conteudos c WHERE c.materia_id = m.id AND c.revisado) AS conteudos_revisados,
         (SELECT ROUND(AVG(c.revisado::int) * 100, 1) FROM conteudos c WHERE c.materia_id = m.id) AS progresso_conteudos
       FROM materias m
       LEFT JOIN avaliacoes a ON a.materia_id = m.id
       WHERE m.usuario_id = ?
       GROUP BY m.id
       ORDER BY m.nome`,
    [req.usuario.id],
  );

  res.json(resumo);
});

export default router;
