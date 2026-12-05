import { Router } from 'express';
import db from '../database.js';
import { autenticar } from '../middlewares/autenticar.js';
import { materiaEhDoUsuario } from '../utils/permissoes.js';
import { ehDataValida, hojeNoFuso, somarDias, diasEntre } from '../utils/datas.js';

const router = Router();
router.use(autenticar);

const MINUTOS_MAXIMOS = 24 * 60;
const DIAS_MAXIMOS_NO_RESUMO = 366;

const SELECT_SESSOES = `
  SELECT s.id, s.materia_id, m.nome AS materia, s.data, s.duracao_minutos, s.observacao
  FROM sessoes_estudo s
  LEFT JOIN materias m ON m.id = s.materia_id
`;

// 95 → "1h 35min" · 120 → "2h" · 40 → "40min"
export function formatarMinutos(total) {
  const horas = Math.floor(total / 60);
  const minutos = total % 60;
  if (horas === 0) return `${minutos}min`;
  if (minutos === 0) return `${horas}h`;
  return `${horas}h ${minutos}min`;
}

function formatar(sessao) {
  return sessao && { ...sessao, duracao_formatada: formatarMinutos(sessao.duracao_minutos) };
}

// Lê ?de=AAAA-MM-DD&ate=AAAA-MM-DD da URL.
// Se não vierem, usa o padrão (ou nenhum filtro, se padrao for null).
function lerPeriodo(query, padrao) {
  const de = query.de ?? padrao?.de;
  const ate = query.ate ?? padrao?.ate;

  if (de !== undefined && !ehDataValida(de)) return { erro: '"de" deve estar no formato AAAA-MM-DD.' };
  if (ate !== undefined && !ehDataValida(ate)) return { erro: '"ate" deve estar no formato AAAA-MM-DD.' };
  if (de !== undefined && ate !== undefined && de > ate) {
    return { erro: 'A data "de" deve ser anterior ou igual à data "ate".' };
  }
  return { de, ate };
}

// parcial = false (POST): duração obrigatória; data padrão = hoje
// parcial = true (PATCH): confere só o que veio
function validarSessao(corpo, parcial, hoje) {
  const entrada = corpo ?? {};
  const dados = {};

  if (entrada.duracao_minutos !== undefined || !parcial) {
    const minutos = entrada.duracao_minutos;
    if (!Number.isInteger(minutos) || minutos < 1 || minutos > MINUTOS_MAXIMOS) {
      return { erro: `A duração deve ser um número inteiro de minutos, entre 1 e ${MINUTOS_MAXIMOS}.` };
    }
    dados.duracao_minutos = minutos;
  }

  if (entrada.data !== undefined) {
    if (!ehDataValida(entrada.data)) return { erro: 'A data deve estar no formato AAAA-MM-DD.' };
    // Não dá para registrar um estudo que ainda não aconteceu
    if (entrada.data > hoje) return { erro: 'Não é possível registrar estudo em uma data futura.' };
    dados.data = entrada.data;
  }

  if (entrada.materia_id !== undefined) {
    if (entrada.materia_id !== null && !Number.isInteger(entrada.materia_id)) {
      return { erro: 'materia_id deve ser o número de uma matéria, ou null.' };
    }
    dados.materia_id = entrada.materia_id;
  }

  if (entrada.observacao !== undefined) {
    const obs = entrada.observacao;
    if (obs !== null && (typeof obs !== 'string' || obs.trim() === '')) {
      return { erro: 'A observação deve ser um texto preenchido ou null.' };
    }
    dados.observacao = obs === null ? null : obs.trim();
  }

  if (parcial && Object.keys(dados).length === 0) {
    return { erro: 'Envie pelo menos um campo para atualizar.' };
  }
  return { dados };
}

function buscarSessaoDoUsuario(id, usuarioId) {
  return db.prepare(`${SELECT_SESSOES} WHERE s.id = ? AND s.usuario_id = ?`).get(id, usuarioId);
}

// GET /sessoes  → filtros opcionais: ?materia_id=  ?de=  ?ate=
router.get('/', (req, res) => {
  const periodo = lerPeriodo(req.query, null);
  if (periodo.erro) return res.status(400).json({ erro: periodo.erro });

  const condicoes = ['s.usuario_id = ?'];
  const parametros = [req.usuario.id];

  if (req.query.materia_id !== undefined) {
    condicoes.push('s.materia_id = ?');
    parametros.push(Number(req.query.materia_id));
  }
  if (periodo.de) {
    condicoes.push('s.data >= ?');
    parametros.push(periodo.de);
  }
  if (periodo.ate) {
    condicoes.push('s.data <= ?');
    parametros.push(periodo.ate);
  }

  const sql = `${SELECT_SESSOES} WHERE ${condicoes.join(' AND ')} ORDER BY s.data DESC, s.id DESC`;
  res.json(db.prepare(sql).all(...parametros).map(formatar));
});

// GET /sessoes/resumo?de=&ate=  → padrão: os últimos 7 dias (hoje e os 6 anteriores)
router.get('/resumo', (req, res) => {
  const hoje = hojeNoFuso();
  const periodo = lerPeriodo(req.query, { de: somarDias(hoje, -6), ate: hoje });
  if (periodo.erro) return res.status(400).json({ erro: periodo.erro });

  const { de, ate } = periodo;
  const quantidadeDeDias = diasEntre(de, ate) + 1;
  if (quantidadeDeDias > DIAS_MAXIMOS_NO_RESUMO) {
    return res.status(400).json({ erro: `O período pode ter no máximo ${DIAS_MAXIMOS_NO_RESUMO} dias.` });
  }

  const parametros = [req.usuario.id, de, ate];

  const porMateria = db
    .prepare(
      `SELECT s.materia_id, COALESCE(m.nome, 'Sem matéria') AS materia,
              SUM(s.duracao_minutos) AS minutos
       FROM sessoes_estudo s
       LEFT JOIN materias m ON m.id = s.materia_id
       WHERE s.usuario_id = ? AND s.data BETWEEN ? AND ?
       GROUP BY s.materia_id
       ORDER BY minutos DESC`,
    )
    .all(...parametros);

  const diasComEstudo = db
    .prepare(
      `SELECT data, SUM(duracao_minutos) AS minutos
       FROM sessoes_estudo
       WHERE usuario_id = ? AND data BETWEEN ? AND ?
       GROUP BY data`,
    )
    .all(...parametros);

  // O banco só devolve os dias EM QUE houve estudo. Para o gráfico, precisamos
  // de TODOS os dias do período, com 0 nos dias sem estudo — senão eles somem
  // do eixo e o gráfico engana. Um Map deixa a busca por data instantânea.
  const minutosPorData = new Map(diasComEstudo.map((d) => [d.data, d.minutos]));
  const porDia = [];
  for (let i = 0; i < quantidadeDeDias; i++) {
    const data = somarDias(de, i);
    porDia.push({ data, minutos: minutosPorData.get(data) ?? 0 });
  }

  const totalMinutos = porMateria.reduce((soma, item) => soma + item.minutos, 0);

  res.json({
    de,
    ate,
    total_minutos: totalMinutos,
    total_formatado: formatarMinutos(totalMinutos),
    dias_estudados: diasComEstudo.length,
    media_diaria_minutos: Math.round(totalMinutos / quantidadeDeDias),
    por_materia: porMateria.map((item) => ({
      ...item,
      formatado: formatarMinutos(item.minutos),
      percentual: totalMinutos ? Math.round((item.minutos * 1000) / totalMinutos) / 10 : 0,
    })),
    por_dia: porDia,
  });
});

// POST /sessoes  { duracao_minutos, data?, materia_id?, observacao? }
router.post('/', (req, res) => {
  const hoje = hojeNoFuso();
  const { erro, dados } = validarSessao(req.body, false, hoje);
  if (erro) return res.status(400).json({ erro });

  if (dados.materia_id != null && !materiaEhDoUsuario(dados.materia_id, req.usuario.id)) {
    return res.status(404).json({ erro: 'Matéria não encontrada.' });
  }

  const resultado = db
    .prepare(
      `INSERT INTO sessoes_estudo (usuario_id, materia_id, data, duracao_minutos, observacao)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(req.usuario.id, dados.materia_id ?? null, dados.data ?? hoje, dados.duracao_minutos, dados.observacao ?? null);

  res.status(201).json(formatar(buscarSessaoDoUsuario(resultado.lastInsertRowid, req.usuario.id)));
});

// PATCH /sessoes/:id → atualiza só os campos enviados
router.patch('/:id', (req, res) => {
  const id = Number(req.params.id);
  const atual = buscarSessaoDoUsuario(id, req.usuario.id);
  if (!atual) return res.status(404).json({ erro: 'Sessão não encontrada.' });

  const { erro, dados } = validarSessao(req.body, true, hojeNoFuso());
  if (erro) return res.status(400).json({ erro });

  if (dados.materia_id != null && !materiaEhDoUsuario(dados.materia_id, req.usuario.id)) {
    return res.status(404).json({ erro: 'Matéria não encontrada.' });
  }

  const sessao = { ...atual, ...dados };
  db.prepare(
    'UPDATE sessoes_estudo SET materia_id = ?, data = ?, duracao_minutos = ?, observacao = ? WHERE id = ?',
  ).run(sessao.materia_id, sessao.data, sessao.duracao_minutos, sessao.observacao, id);

  res.json(formatar(buscarSessaoDoUsuario(id, req.usuario.id)));
});

// DELETE /sessoes/:id
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const resultado = db
    .prepare('DELETE FROM sessoes_estudo WHERE id = ? AND usuario_id = ?')
    .run(id, req.usuario.id);

  if (resultado.changes === 0) return res.status(404).json({ erro: 'Sessão não encontrada.' });
  res.status(204).send();
});

export default router;
