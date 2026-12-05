import db from '../database.js';

// Diz se a matéria existe E pertence ao usuário.
// Usada por todas as rotas de itens que ficam "dentro" de uma matéria
// (avaliações, conteúdos e, mais adiante, tarefas e sessões de estudo).
export function materiaEhDoUsuario(materiaId, usuarioId) {
  return Boolean(
    db.prepare('SELECT 1 FROM materias WHERE id = ? AND usuario_id = ?').get(materiaId, usuarioId),
  );
}
