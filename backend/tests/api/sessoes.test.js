import { describe, it, expect, beforeAll } from 'vitest';
import { api, criarUsuarioLogado, criarMateria } from './ajuda.js';
import { hojeNoFuso, somarDias } from '../../src/utils/datas.js';

let ana;
let bruno;
let matematica;
let historia;
const hoje = hojeNoFuso();

beforeAll(async () => {
  ana = await criarUsuarioLogado('Ana');
  bruno = await criarUsuarioLogado('Bruno');
  matematica = await criarMateria(ana.auth, 'Matemática');
  historia = await criarMateria(ana.auth, 'História');

  const sessoes = [
    { duracao_minutos: 50, materia_id: matematica }, // sem data → hoje
    { duracao_minutos: 40, materia_id: historia },
    { duracao_minutos: 90, materia_id: matematica, data: somarDias(hoje, -1) },
    { duracao_minutos: 30, data: somarDias(hoje, -3) }, // sem matéria
    { duracao_minutos: 60, materia_id: matematica, data: somarDias(hoje, -20) }, // fora dos 7 dias
  ];
  for (const sessao of sessoes) {
    await api().post('/api/sessoes').set(ana.auth).send(sessao).expect(201);
  }
});

describe('sessões de estudo', () => {
  it('usa a data de hoje quando ela não é enviada', async () => {
    const lista = await api().get(`/api/sessoes?de=${hoje}`).set(ana.auth);
    expect(lista.body).toHaveLength(2);
    expect(lista.body.every((s) => s.data === hoje)).toBe(true);
  });

  it('resume os últimos 7 dias, com zero nos dias sem estudo', async () => {
    const { body } = await api().get('/api/sessoes/resumo').set(ana.auth).expect(200);

    expect(body).toMatchObject({
      de: somarDias(hoje, -6),
      ate: hoje,
      total_minutos: 210,
      total_formatado: '3h 30min',
      dias_estudados: 3,
      media_diaria_minutos: 30,
    });
    expect(body.por_materia).toEqual([
      { materia_id: matematica, materia: 'Matemática', minutos: 140, formatado: '2h 20min', percentual: 66.7 },
      { materia_id: historia, materia: 'História', minutos: 40, formatado: '40min', percentual: 19 },
      { materia_id: null, materia: 'Sem matéria', minutos: 30, formatado: '30min', percentual: 14.3 },
    ]);

    expect(body.por_dia).toHaveLength(7);
    expect(body.por_dia.map((d) => d.minutos)).toEqual([0, 0, 0, 30, 0, 90, 90]);
  });

  it('valida duração, data e período', async () => {
    for (const duracao_minutos of [0, 1441, 50.5, '50']) {
      await api().post('/api/sessoes').set(ana.auth).send({ duracao_minutos }).expect(400);
    }
    await api().post('/api/sessoes').set(ana.auth).send({ duracao_minutos: 30, data: somarDias(hoje, 1) }).expect(400);
    await api().get(`/api/sessoes/resumo?de=${hoje}&ate=${somarDias(hoje, -3)}`).set(ana.auth).expect(400);
    await api().get(`/api/sessoes/resumo?de=${somarDias(hoje, -400)}&ate=${hoje}`).set(ana.auth).expect(400);
  });

  it('isola as sessões entre usuários', async () => {
    const resumo = await api().get('/api/sessoes/resumo').set(bruno.auth);
    expect(resumo.body.total_minutos).toBe(0);
    expect(resumo.body.por_dia).toHaveLength(7);

    const lista = await api().get('/api/sessoes').set(ana.auth);
    await api().patch(`/api/sessoes/${lista.body[0].id}`).set(bruno.auth).send({ duracao_minutos: 1 }).expect(404);
    await api().delete(`/api/sessoes/${lista.body[0].id}`).set(bruno.auth).expect(404);
    await api().post('/api/sessoes').set(bruno.auth).send({ duracao_minutos: 10, materia_id: matematica }).expect(404);
  });
});
