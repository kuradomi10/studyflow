import { Router } from 'express';
import db from '../database.js';
import { autenticar } from '../middlewares/autenticar.js';
import { materiaEhDoUsuario } from '../utils/permissoes.js';
import { ehDataValida, hojeNoFuso, somarDias, diasEntre } from '../utils/datas.js';

const router = Router();
router.use(autenticar);

const PRIORIDADES = ['baixa', 'media', 'alta'];
const PERIODOS = ['atrasadas', 'hoje', 'semana'];

// LEFT JOIN: a tarefa pode não ter matéria, e mesmo assim deve aparecer
const SELECT_TAREFAS = `
  SELECT t.id, t.materia_id, m.nome AS materia, t.titulo, t.descricao, t.prazo,
         t.prioridade, t.concluida, t.concluida_em
  FROM tarefas t
  LEFT JOIN materias m ON m.id = t.materia_id
`;

// Ordem da lista:
// 1. pendentes antes das concluídas
// 2. com prazo antes das sem prazo; prazo mais próximo primeiro
// 3. no mesmo prazo, prioridade alta → média → baixa
// O CASE transforma o texto da prioridade num número que dá para ordenar.
const ORDEM = `
  ORDER BY t.concluida,
           t.prazo IS NULL, t.prazo,
           CASE t.prioridade WHEN 'alta' THEN 0 WHEN 'media' THEN 1 ELSE 2 END,
           t.id
`;

// Converte 0/1 em true/false e acrescenta os campos calculados
function formatar(tarefa, hoje = hojeNoFuso()) {
  if (!tarefa) return tarefa;
  const concluida = tarefa.concluida === 1;
  const diasParaPrazo = tarefa.prazo ? diasEntre(hoje, tarefa.prazo) : null;

  return {
    ...tarefa,
    concluida,
    dias_para_prazo: diasParaPrazo,
    atrasada: !concluida && diasParaPrazo !== null && diasParaPrazo < 0,
  };
}

function textoOpcionalEhValido(valor) {
  return valor === null || (typeof valor === 'string' && valor.trim() !== '');
}

// parcial = false (POST): título obrigatório; o resto tem valor padrão
// parcial = true (PATCH): confere só o que veio
function validarTarefa(corpo, parcial) {
  const entrada = corpo ?? {};
  const dados = {};

  if (entrada.titulo !== undefined || !parcial) {
    if (typeof entrada.titulo !== 'string' || entrada.titulo.trim() === '') {
      return { erro: 'O título da tarefa é obrigatório.' };
    }
    dados.titulo = entrada.titulo.trim();
  }

  if (entrada.descricao !== undefined) {
    if (!textoOpcionalEhValido(entrada.descricao)) {
      return { erro: 'A descrição deve ser um texto preenchido ou null.' };
    }
    dados.descricao = entrada.descricao === null ? null : entrada.descricao.trim();
  }

  if (entrada.prazo !== undefined) {
    if (entrada.prazo !== null && !ehDataValida(entrada.prazo)) {
      return { erro: 'O prazo deve estar no formato AAAA-MM-DD (ou null para sem prazo).' };
    }
    dados.prazo = entrada.prazo;
  }

  if (entrada.prioridade !== undefined) {
    if (!PRIORIDADES.includes(entrada.prioridade)) {
      return { erro: `A prioridade deve ser: ${PRIORIDADES.join(', ')}.` };
    }
    dados.prioridade = entrada.prioridade;
  }

  if (entrada.materia_id !== undefined) {
    if (entrada.materia_id !== null && !Number.isInteger(entrada.materia_id)) {
      return { erro: 'materia_id deve ser o número de uma matéria, ou null.' };
    }
    dados.materia_id = entrada.materia_id;
  }

  if (entrada.concluida !== undefined) {
    if (typeof entrada.concluida !== 'boolean') {
      return { erro: '"concluida" deve ser true ou false.' };
    }
    dados.concluida = entrada.concluida;
  }

  if (parcial && Object.keys(dados).length === 0) {
    return { erro: 'Envie pelo menos um campo para atualizar.' };
  }
  return { dados };
}

function buscarTarefaDoUsuario(id, usuarioId) {
  return db.prepare(`${SELECT_TAREFAS} WHERE t.id = ? AND t.usuario_id = ?`).get(id, usuarioId);
}

// GET /tarefas
// Filtros opcionais (podem ser combinados):
//   ?materia_id=1  ?concluida=true|false  ?prioridade=alta
//   ?periodo=atrasadas | hoje | semana (hoje + 6 dias)
router.get('/', (req, res) => {
  const hoje = hojeNoFuso();
  const condicoes = ['t.usuario_id = ?'];
  const parametros = [req.usuario.id];
  const { materia_id, concluida, prioridade, periodo } = req.query;

  if (materia_id !== undefined) {
    condicoes.push('t.materia_id = ?');
    parametros.push(Number(materia_id));
  }
  if (concluida === 'true' || concluida === 'false') {
    condicoes.push('t.concluida = ?');
    parametros.push(concluida === 'true' ? 1 : 0);
  }
  if (prioridade !== undefined) {
    if (!PRIORIDADES.includes(prioridade)) {
      return res.status(400).json({ erro: `A prioridade deve ser: ${PRIORIDADES.join(', ')}.` });
    }
    condicoes.push('t.prioridade = ?');
    parametros.push(prioridade);
  }
  if (periodo !== undefined) {
    if (!PERIODOS.includes(periodo)) {
      return res.status(400).json({ erro: `O período deve ser: ${PERIODOS.join(', ')}.` });
    }
    if (periodo === 'atrasadas') {
      condicoes.push('t.concluida = 0 AND t.prazo < ?');
      parametros.push(hoje);
    } else if (periodo === 'hoje') {
      condicoes.push('t.prazo = ?');
      parametros.push(hoje);
    } else {
      condicoes.push('t.prazo BETWEEN ? AND ?');
      parametros.push(hoje, somarDias(hoje, 6));
    }
  }

  // As condições são textos FIXOS escritos aqui no código; os valores do usuário
  // vão sempre nos "?" — por isso montar o SQL assim continua seguro.
  const sql = `${SELECT_TAREFAS} WHERE ${condicoes.join(' AND ')} ${ORDEM}`;
  res.json(db.prepare(sql).all(...parametros).map((t) => formatar(t, hoje)));
});

// POST /tarefas  { titulo, descricao?, prazo?, prioridade?, materia_id? }
router.post('/', (req, res) => {
  const { erro, dados } = validarTarefa(req.body, false);
  if (erro) return res.status(400).json({ erro });

  if (dados.materia_id != null && !materiaEhDoUsuario(dados.materia_id, req.usuario.id)) {
    return res.status(404).json({ erro: 'Matéria não encontrada.' });
  }

  const concluida = dados.concluida ?? false;
  const resultado = db
    .prepare(
      `INSERT INTO tarefas (usuario_id, materia_id, titulo, descricao, prazo, prioridade, concluida, concluida_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      req.usuario.id,
      dados.materia_id ?? null,
      dados.titulo,
      dados.descricao ?? null,
      dados.prazo ?? null,
      dados.prioridade ?? 'media',
      concluida ? 1 : 0,
      concluida ? hojeNoFuso() : null,
    );

  res.status(201).json(formatar(buscarTarefaDoUsuario(resultado.lastInsertRowid, req.usuario.id)));
});

// PATCH /tarefas/:id → atualiza só os campos enviados
// Ex: marcar como feita → { "concluida": true }
router.patch('/:id', (req, res) => {
  const id = Number(req.params.id);
  const atual = formatar(buscarTarefaDoUsuario(id, req.usuario.id));
  if (!atual) return res.status(404).json({ erro: 'Tarefa não encontrada.' });

  const { erro, dados } = validarTarefa(req.body, true);
  if (erro) return res.status(400).json({ erro });

  if (dados.materia_id != null && !materiaEhDoUsuario(dados.materia_id, req.usuario.id)) {
    return res.status(404).json({ erro: 'Matéria não encontrada.' });
  }

  const tarefa = { ...atual, ...dados };

  // concluida_em: data de hoje ao concluir; mantém se já estava; limpa ao reabrir
  let concluidaEm = null;
  if (tarefa.concluida) {
    concluidaEm = atual.concluida ? atual.concluida_em : hojeNoFuso();
  }

  db.prepare(
    `UPDATE tarefas
     SET materia_id = ?, titulo = ?, descricao = ?, prazo = ?, prioridade = ?, concluida = ?, concluida_em = ?
     WHERE id = ?`,
  ).run(
    tarefa.materia_id,
    tarefa.titulo,
    tarefa.descricao,
    tarefa.prazo,
    tarefa.prioridade,
    tarefa.concluida ? 1 : 0,
    concluidaEm,
    id,
  );

  res.json(formatar(buscarTarefaDoUsuario(id, req.usuario.id)));
});

// DELETE /tarefas/:id
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const resultado = db
    .prepare('DELETE FROM tarefas WHERE id = ? AND usuario_id = ?')
    .run(id, req.usuario.id);

  if (resultado.changes === 0) return res.status(404).json({ erro: 'Tarefa não encontrada.' });
  res.status(204).send();
});

export default router;
