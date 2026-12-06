import db from '../database.js';

// Diz se a matéria existe E pertence ao usuário.
// Usada pelas rotas de itens ligados a uma matéria (avaliações, conteúdos, tarefas e sessões).
export async function materiaEhDoUsuario(materiaId, usuarioId) {
  return Boolean(await db.um('SELECT 1 FROM materias WHERE id = ? AND usuario_id = ?', [materiaId, usuarioId]));
}
