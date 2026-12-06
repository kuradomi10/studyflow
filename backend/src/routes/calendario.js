import { Router } from 'express';
import db from '../database.js';
import { autenticar } from '../middlewares/autenticar.js';
import { hojeNoFuso, somarDias } from '../utils/datas.js';
import { formatarMinutos } from '../utils/tempo.js';

const router = Router();
router.use(autenticar);

// Ordem dos tipos dentro do mesmo dia: o mais importante primeiro
const ORDEM_TIPOS = { meta: 0, avaliacao: 1, tarefa: 2, estudo: 3 };

// "2026-12" → { de: "2026-12-01", ate: "2026-12-31" }
function limitesDoMes(mes) {
  const [ano, numero] = mes.split('-').map(Number);
  const de = `${mes}-01`;
  // Primeiro dia do mês seguinte, menos 1 dia = último dia do mês (funciona em fevereiro e anos bissextos)
  const seguinte = numero === 12 ? `${ano + 1}-01-01` : `${ano}-${String(numero + 1).padStart(2, '0')}-01`;
  return { de, ate: somarDias(seguinte, -1) };
}

// GET /calendario?mes=AAAA-MM  → tudo o que acontece no mês, num formato único.
// Padrão: o mês atual. Junta 4 fontes: metas (provas), avaliações, tarefas e sessões de estudo.
router.get('/', (req, res) => {
  const mes = req.query.mes ?? hojeNoFuso().slice(0, 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) {
    return res.status(400).json({ erro: 'O mês deve estar no formato AAAA-MM (ex: 2026-12).' });
  }

  const { de, ate } = limitesDoMes(mes);
  const parametros = [req.usuario.id, de, ate];

  const metas = db
    .prepare(
      `SELECT id, titulo, data_prova AS data, curso
       FROM metas WHERE usuario_id = ? AND data_prova BETWEEN ? AND ?`,
    )
    .all(...parametros)
    .map((m) => ({ tipo: 'meta', id: m.id, data: m.data, titulo: m.titulo, detalhe: m.curso }));

  // Avaliações pertencem a uma matéria; a matéria é que pertence ao usuário (JOIN)
  const avaliacoes = db
    .prepare(
      `SELECT a.id, a.titulo, a.data, a.tipo, a.valor_obtido, a.valor_maximo, m.nome AS materia
       FROM avaliacoes a
       JOIN materias m ON m.id = a.materia_id
       WHERE m.usuario_id = ? AND a.data BETWEEN ? AND ?`,
    )
    .all(...parametros)
    .map((a) => ({
      tipo: 'avaliacao',
      id: a.id,
      data: a.data,
      titulo: a.titulo,
      materia: a.materia,
      detalhe: `${a.valor_obtido} / ${a.valor_maximo}`,
    }));

  const tarefas = db
    .prepare(
      `SELECT t.id, t.titulo, t.prazo AS data, t.prioridade, t.concluida, m.nome AS materia
       FROM tarefas t
       LEFT JOIN materias m ON m.id = t.materia_id
       WHERE t.usuario_id = ? AND t.prazo BETWEEN ? AND ?`,
    )
    .all(...parametros)
    .map((t) => ({
      tipo: 'tarefa',
      id: t.id,
      data: t.data,
      titulo: t.titulo,
      materia: t.materia,
      prioridade: t.prioridade,
      concluida: t.concluida === 1,
    }));

  // Sessões viram UM evento por dia, com o total estudado (senão o dia fica poluído)
  const estudo = db
    .prepare(
      `SELECT data, SUM(duracao_minutos) AS minutos, COUNT(*) AS sessoes
       FROM sessoes_estudo
       WHERE usuario_id = ? AND data BETWEEN ? AND ?
       GROUP BY data`,
    )
    .all(...parametros)
    .map((s) => ({
      tipo: 'estudo',
      data: s.data,
      titulo: `Estudou ${formatarMinutos(s.minutos)}`,
      minutos: s.minutos,
      detalhe: s.sessoes === 1 ? '1 sessão' : `${s.sessoes} sessões`,
    }));

  const eventos = [...metas, ...avaliacoes, ...tarefas, ...estudo].sort(
    (a, b) => a.data.localeCompare(b.data) || ORDEM_TIPOS[a.tipo] - ORDEM_TIPOS[b.tipo],
  );

  res.json({ mes, de, ate, eventos });
});

export default router;
