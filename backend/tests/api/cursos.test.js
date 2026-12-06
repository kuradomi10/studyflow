import { describe, it, expect, beforeAll } from 'vitest';
import { api, criarUsuarioLogado, tornarAdmin } from './ajuda.js';

let admin;
let aluno;
let outroAluno;

beforeAll(async () => {
  admin = await criarUsuarioLogado('Admin');
  await tornarAdmin(admin.usuario);
  aluno = await criarUsuarioLogado('Aluno');
  outroAluno = await criarUsuarioLogado('Outro');
});

// Atalhos para o administrador montar um curso
const adminPost = (rota, corpo) => api().post(`/api/admin${rota}`).set(admin.auth).send(corpo);
const adminPatch = (rota, corpo) => api().patch(`/api/admin${rota}`).set(admin.auth).send(corpo);

async function montarCurso(titulo = 'Matemática Básica') {
  const curso = (await adminPost('/cursos', { titulo, descricao: 'Do zero ao ENEM' }).expect(201)).body;
  const m1 = (await adminPost(`/cursos/${curso.id}/modulos`, { titulo: 'Frações' }).expect(201)).body;
  const m2 = (await adminPost(`/cursos/${curso.id}/modulos`, { titulo: 'Porcentagem' }).expect(201)).body;
  const a1 = (
    await adminPost(`/modulos/${m1.id}/aulas`, {
      titulo: 'O que é fração',
      video: 'https://youtu.be/dQw4w9WgXcQ',
      duracao_minutos: 12,
    }).expect(201)
  ).body;
  const a2 = (await adminPost(`/modulos/${m1.id}/aulas`, { titulo: 'Somando frações', conteudo: 'Texto' }).expect(201)).body;
  const a3 = (await adminPost(`/modulos/${m2.id}/aulas`, { titulo: 'Regra de três' }).expect(201)).body;
  return { curso, modulos: [m1, m2], aulas: [a1, a2, a3] };
}

describe('permissões do administrador', () => {
  it('aluno recebe 403 nas rotas de admin; sem login, 401', async () => {
    await api().get('/api/admin/cursos').set(aluno.auth).expect(403);
    await api().post('/api/admin/cursos').set(aluno.auth).send({ titulo: 'Hack' }).expect(403);
    await api().get('/api/admin/cursos').expect(401);
    await api().get('/api/cursos').expect(401);
  });

  it('o papel é lido do banco: rebaixar o admin corta o acesso na hora', async () => {
    const temporario = await criarUsuarioLogado('Temp');
    await tornarAdmin(temporario.usuario);
    await api().get('/api/admin/cursos').set(temporario.auth).expect(200);

    const { default: db } = await import('../../src/database.js');
    await db.executar("UPDATE usuarios SET papel = 'aluno' WHERE id = ?", [temporario.usuario.id]);
    await api().get('/api/admin/cursos').set(temporario.auth).expect(403);
  });

  it('rota inexistente na API continua 404', async () => {
    await api().get('/api/nao-existe').expect(404);
  });
});

describe('administrador monta o curso', () => {
  it('cria curso como rascunho, com módulos e aulas em ordem', async () => {
    const { curso, modulos, aulas } = await montarCurso();
    expect(curso.publicado).toBe(false);
    expect(modulos.map((m) => m.ordem)).toEqual([1, 2]);
    expect(aulas[0]).toMatchObject({ youtube_id: 'dQw4w9WgXcQ', duracao_minutos: 12, ordem: 1 });
    expect(aulas[1].ordem).toBe(2);
    expect(aulas[2].ordem).toBe(1); // primeira do segundo módulo

    const arvore = (await api().get(`/api/admin/cursos/${curso.id}`).set(admin.auth).expect(200)).body;
    expect(arvore.total_aulas).toBe(3);
    expect(arvore.modulos.map((m) => m.titulo)).toEqual(['Frações', 'Porcentagem']);
    expect(arvore.modulos[0].aulas.map((a) => a.titulo)).toEqual(['O que é fração', 'Somando frações']);
    expect(arvore.modulos[0].aulas[1].conteudo).toBe('Texto');

    const lista = (await api().get('/api/admin/cursos').set(admin.auth).expect(200)).body;
    expect(lista.find((c) => c.id === curso.id)).toMatchObject({ total_modulos: 2, total_aulas: 3, total_alunos: 0 });
  });

  it('reordena módulos e edita aulas (null apaga o vídeo)', async () => {
    const { curso, modulos, aulas } = await montarCurso('Reordenar');
    await adminPatch(`/modulos/${modulos[0].id}`, { ordem: 5 }).expect(200);
    const arvore = (await api().get(`/api/admin/cursos/${curso.id}`).set(admin.auth)).body;
    expect(arvore.modulos.map((m) => m.titulo)).toEqual(['Porcentagem', 'Frações']);

    const editada = (await adminPatch(`/aulas/${aulas[0].id}`, { video: null, titulo: 'Novo título' }).expect(200)).body;
    expect(editada).toMatchObject({ youtube_id: null, titulo: 'Novo título', duracao_minutos: 12 });
  });

  it('valida os dados', async () => {
    const { curso, modulos } = await montarCurso('Validação');
    await adminPost('/cursos', {}).expect(400);
    await adminPost('/cursos', { titulo: 'x'.repeat(201) }).expect(400);
    await adminPost('/cursos', { titulo: 'X', publicado: 'sim' }).expect(400);
    await adminPost(`/cursos/${curso.id}/modulos`, { titulo: '  ' }).expect(400);
    await adminPost(`/modulos/${modulos[0].id}/aulas`, { titulo: 'X', video: 'https://vimeo.com/1' }).expect(400);
    await adminPost(`/modulos/${modulos[0].id}/aulas`, { titulo: 'X', duracao_minutos: 0 }).expect(400);
    await adminPatch(`/modulos/${modulos[0].id}`, { ordem: -1 }).expect(400);
    await adminPatch(`/cursos/${curso.id}`, {}).expect(400);
    await adminPost('/cursos/999999/modulos', { titulo: 'X' }).expect(404);
    await adminPost('/modulos/999999/aulas', { titulo: 'X' }).expect(404);
  });

  it('apagar o curso apaga módulos e aulas junto', async () => {
    const { curso, aulas } = await montarCurso('Apagar');
    await api().delete(`/api/admin/cursos/${curso.id}`).set(admin.auth).expect(204);
    await api().get(`/api/admin/cursos/${curso.id}`).set(admin.auth).expect(404);
    await adminPatch(`/aulas/${aulas[0].id}`, { titulo: 'X' }).expect(404);
  });
});

describe('aluno no cursinho', () => {
  it('não enxerga curso em rascunho', async () => {
    const { curso, aulas } = await montarCurso('Rascunho');
    const lista = (await api().get('/api/cursos').set(aluno.auth).expect(200)).body;
    expect(lista.some((c) => c.id === curso.id)).toBe(false);
    await api().get(`/api/cursos/${curso.id}`).set(aluno.auth).expect(404);
    await api().get(`/api/aulas/${aulas[0].id}`).set(aluno.auth).expect(404);
    await api().put(`/api/aulas/${aulas[0].id}/concluida`).set(aluno.auth).expect(404);
  });

  it('assiste às aulas em ordem e acompanha o próprio progresso', async () => {
    const { curso, aulas } = await montarCurso('Publicado');
    await adminPatch(`/cursos/${curso.id}`, { publicado: true }).expect(200);

    // Navegação: anterior / próxima atravessa os módulos
    const primeira = (await api().get(`/api/aulas/${aulas[0].id}`).set(aluno.auth).expect(200)).body;
    expect(primeira).toMatchObject({
      curso_titulo: 'Publicado',
      modulo_titulo: 'Frações',
      youtube_id: 'dQw4w9WgXcQ',
      concluida: false,
      anterior_id: null,
      proxima_id: aulas[1].id,
    });
    const segunda = (await api().get(`/api/aulas/${aulas[1].id}`).set(aluno.auth)).body;
    expect(segunda.proxima_id).toBe(aulas[2].id);

    // Marcar duas vezes conta uma vez só
    await api().put(`/api/aulas/${aulas[0].id}/concluida`).set(aluno.auth).expect(200);
    await api().put(`/api/aulas/${aulas[0].id}/concluida`).set(aluno.auth).expect(200);
    await api().put(`/api/aulas/${aulas[2].id}/concluida`).set(aluno.auth).expect(200);

    const detalhe = (await api().get(`/api/cursos/${curso.id}`).set(aluno.auth).expect(200)).body;
    expect(detalhe).toMatchObject({ total_aulas: 3, aulas_concluidas: 2, percentual: 67 });
    expect(detalhe.modulos[0].aulas.map((a) => a.concluida)).toEqual([true, false]);
    expect(detalhe.modulos[0].aulas[0]).not.toHaveProperty('conteudo');

    const lista = (await api().get('/api/cursos').set(aluno.auth)).body;
    expect(lista.find((c) => c.id === curso.id)).toMatchObject({ total_aulas: 3, aulas_concluidas: 2, percentual: 67 });

    // O progresso é de cada aluno
    const doOutro = (await api().get(`/api/cursos/${curso.id}`).set(outroAluno.auth)).body;
    expect(doOutro).toMatchObject({ aulas_concluidas: 0, percentual: 0 });

    // Desmarcar
    await api().delete(`/api/aulas/${aulas[2].id}/concluida`).set(aluno.auth).expect(200);
    expect((await api().get(`/api/cursos/${curso.id}`).set(aluno.auth)).body.percentual).toBe(33);

    // O admin vê quem está fazendo o curso
    const alunos = (await api().get(`/api/admin/cursos/${curso.id}/alunos`).set(admin.auth).expect(200)).body;
    expect(alunos).toHaveLength(1);
    expect(alunos[0]).toMatchObject({ id: aluno.usuario.id, aulas_concluidas: 1, percentual: 33 });
  });

  it('despublicar esconde o curso, mas guarda o progresso', async () => {
    const { curso, aulas } = await montarCurso('Despublicar');
    await adminPatch(`/cursos/${curso.id}`, { publicado: true });
    await api().put(`/api/aulas/${aulas[0].id}/concluida`).set(aluno.auth).expect(200);

    await adminPatch(`/cursos/${curso.id}`, { publicado: false });
    await api().get(`/api/cursos/${curso.id}`).set(aluno.auth).expect(404);

    await adminPatch(`/cursos/${curso.id}`, { publicado: true });
    expect((await api().get(`/api/cursos/${curso.id}`).set(aluno.auth)).body.aulas_concluidas).toBe(1);
  });
});
