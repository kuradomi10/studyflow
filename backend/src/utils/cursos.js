// Funções compartilhadas pelas rotas de cursos (do administrador e do aluno).
import db from '../database.js';

// ---------- YouTube ----------

const ID_DO_VIDEO = /^[A-Za-z0-9_-]{11}$/;
const SITES_DO_YOUTUBE = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'];

// Recebe um link do YouTube em qualquer formato comum e devolve só o código do vídeo:
//   https://www.youtube.com/watch?v=dQw4w9WgXcQ
//   https://youtu.be/dQw4w9WgXcQ
//   https://www.youtube.com/embed/dQw4w9WgXcQ   (ou /shorts/, /live/)
// Qualquer outra coisa devolve null. Assim o banco nunca guarda um link de outro site.
export function idDoYoutube(link) {
  if (typeof link !== 'string') return null;
  let url;
  try {
    url = new URL(link.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;

  let id = null;
  if (url.hostname === 'youtu.be') {
    id = url.pathname.slice(1);
  } else if (SITES_DO_YOUTUBE.includes(url.hostname)) {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else id = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1] ?? null;
  }
  return id && ID_DO_VIDEO.test(id) ? id : null;
}

// ---------- Validação ----------

// Confere um campo de texto. Devolve { erro } ou { valor } (já sem espaços nas pontas).
// - obrigatorio: precisa vir preenchido
// - opcional: pode vir null ou '' (vira null, para apagar o valor)
export function lerTexto(valor, { rotulo, max, obrigatorio = false }) {
  if (!obrigatorio && (valor === null || valor === '')) return { valor: null };
  if (typeof valor !== 'string' || valor.trim() === '') {
    return { erro: `${rotulo} é obrigatório.` };
  }
  if (valor.trim().length > max) {
    return { erro: `${rotulo} pode ter no máximo ${max} caracteres.` };
  }
  return { valor: valor.trim() };
}

export function lerOrdem(valor) {
  if (!Number.isInteger(valor) || valor < 0 || valor > 10000) {
    return { erro: 'A ordem deve ser um número inteiro entre 0 e 10000.' };
  }
  return { valor };
}

// ---------- Progresso ----------

export function percentual(concluidas, total) {
  return total === 0 ? 0 : Math.round((concluidas / total) * 100);
}

// Monta o curso inteiro: módulos em ordem, e as aulas de cada módulo em ordem.
// - usuarioId: marca em cada aula se ESSE aluno já concluiu (null = ninguém, para o admin)
// - completo: inclui o texto e o vídeo de cada aula (o admin precisa para editar)
export async function arvoreDoCurso(cursoId, { usuarioId = null, completo = false } = {}) {
  const modulos = await db.todos('SELECT id, titulo, ordem FROM modulos WHERE curso_id = ? ORDER BY ordem, id', [
    cursoId,
  ]);

  const camposExtras = completo ? ', a.conteudo, a.youtube_id' : '';
  const aulas = await db.todos(
    `SELECT a.id, a.modulo_id, a.titulo, a.duracao_minutos, a.ordem,
            (a.youtube_id IS NOT NULL) AS tem_video,
            (ac.aula_id IS NOT NULL) AS concluida ${camposExtras}
     FROM aulas a
     JOIN modulos m ON m.id = a.modulo_id
     LEFT JOIN aulas_concluidas ac ON ac.aula_id = a.id AND ac.usuario_id = ?
     WHERE m.curso_id = ?
     ORDER BY a.ordem, a.id`,
    [usuarioId, cursoId],
  );

  const resultado = modulos.map((modulo) => ({
    ...modulo,
    aulas: aulas.filter((aula) => aula.modulo_id === modulo.id).map(({ modulo_id: _m, ...aula }) => aula),
  }));

  const total = aulas.length;
  const concluidas = aulas.filter((aula) => aula.concluida).length;
  return { modulos: resultado, total_aulas: total, aulas_concluidas: concluidas, percentual: percentual(concluidas, total) };
}

// Próxima posição livre: o item novo entra no fim da lista
export async function proximaOrdem(tabela, colunaPai, paiId) {
  const linha = await db.um(`SELECT COALESCE(MAX(ordem), 0) + 1 AS ordem FROM ${tabela} WHERE ${colunaPai} = ?`, [
    paiId,
  ]);
  return linha.ordem;
}
