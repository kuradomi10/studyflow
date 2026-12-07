// Situação do aluno no curso, para a etiqueta do cartão
export function situacao({ aulas_concluidas, total_aulas }) {
  if (total_aulas > 0 && aulas_concluidas === total_aulas) return { texto: 'Concluído ✓', classe: 'etiqueta-publicado' };
  if (aulas_concluidas > 0) return { texto: 'Em andamento', classe: 'etiqueta-andamento' };
  return { texto: 'Não iniciado', classe: 'etiqueta-rascunho' };
}
