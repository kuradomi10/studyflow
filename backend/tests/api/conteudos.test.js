import { describe, it, expect, beforeAll } from 'vitest';
import { api, criarUsuarioLogado, criarMateria } from './ajuda.js';
import { hojeNoFuso } from '../../src/utils/datas.js';

let ana;
let bruno;
let materia;

beforeAll(async () => {
  ana = await criarUsuarioLogado('Ana');
  bruno = await criarUsuarioLogado('Bruno');
  materia = await criarMateria(ana.auth);
});

describe('conteúdos (checklist)', () => {
  it('marca, mantém a data ao renomear e desmarca', async () => {
    const criado = await api().post('/api/conteudos').set(ana.auth).send({ materia_id: materia, titulo: 'Funções' });
    expect(criado.body).toMatchObject({ revisado: false, revisado_em: null });

    const id = criado.body.id;
    const marcado = await api().patch(`/api/conteudos/${id}`).set(ana.auth).send({ revisado: true });
    expect(marcado.body).toMatchObject({ revisado: true, revisado_em: hojeNoFuso() });

    const renomeado = await api().patch(`/api/conteudos/${id}`).set(ana.auth).send({ titulo: 'Funções afins' });
    expect(renomeado.body).toMatchObject({ titulo: 'Funções afins', revisado: true, revisado_em: hojeNoFuso() });

    const desmarcado = await api().patch(`/api/conteudos/${id}`).set(ana.auth).send({ revisado: false });
    expect(desmarcado.body).toMatchObject({ revisado: false, revisado_em: null });
  });

  it('filtra o que ainda falta revisar', async () => {
    const a = await api().post('/api/conteudos').set(ana.auth).send({ materia_id: materia, titulo: 'Revisado' });
    await api().patch(`/api/conteudos/${a.body.id}`).set(ana.auth).send({ revisado: true });

    const pendentes = await api().get('/api/conteudos?revisado=false').set(ana.auth);
    expect(pendentes.body.every((c) => c.revisado === false)).toBe(true);
    expect(pendentes.body.some((c) => c.id === a.body.id)).toBe(false);
  });

  it('valida os dados do PATCH', async () => {
    const c = await api().post('/api/conteudos').set(ana.auth).send({ materia_id: materia, titulo: 'X' });
    await api().patch(`/api/conteudos/${c.body.id}`).set(ana.auth).send({ revisado: 'sim' }).expect(400);
    await api().patch(`/api/conteudos/${c.body.id}`).set(ana.auth).send({}).expect(400);
    await api().patch(`/api/conteudos/${c.body.id}`).set(ana.auth).send({ titulo: '  ' }).expect(400);
  });

  it('isola os conteúdos entre usuários', async () => {
    const c = await api().post('/api/conteudos').set(ana.auth).send({ materia_id: materia, titulo: 'Da Ana' });

    await api().post('/api/conteudos').set(bruno.auth).send({ materia_id: materia, titulo: 'invasão' }).expect(404);
    await api().patch(`/api/conteudos/${c.body.id}`).set(bruno.auth).send({ revisado: true }).expect(404);
    await api().delete(`/api/conteudos/${c.body.id}`).set(bruno.auth).expect(404);
    expect((await api().get('/api/conteudos').set(bruno.auth)).body).toEqual([]);
  });
});
