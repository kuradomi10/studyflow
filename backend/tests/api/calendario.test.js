import { describe, it, expect, beforeAll } from 'vitest';
import { api, criarUsuarioLogado, criarMateria } from './ajuda.js';
import { hojeNoFuso } from '../../src/utils/datas.js';

let ana;
let bruno;

beforeAll(async () => {
  ana = await criarUsuarioLogado('Ana');
  bruno = await criarUsuarioLogado('Bruno');
  const matematica = await criarMateria(ana.auth, 'Matemática');

  // Tudo em fevereiro de 2028 (ano bissexto: o mês tem 29 dias)
  await api().post('/api/metas').set(ana.auth).send({ titulo: 'Simulado geral', data_prova: '2028-02-10' }).expect(201);
  await api()
    .post('/api/avaliacoes')
    .set(ana.auth)
    .send({ materia_id: matematica, tipo: 'prova', titulo: 'Prova 1', valor_obtido: 8, valor_maximo: 10, data: '2028-02-10' })
    .expect(201);
  await api()
    .post('/api/tarefas')
    .set(ana.auth)
    .send({ titulo: 'Lista 4', prazo: '2028-02-29', prioridade: 'alta', materia_id: matematica })
    .expect(201);
  // Fora do mês: não deve aparecer
  await api().post('/api/tarefas').set(ana.auth).send({ titulo: 'Março', prazo: '2028-03-01' }).expect(201);
  await api().post('/api/tarefas').set(ana.auth).send({ titulo: 'Sem prazo' }).expect(201);
});

describe('calendário', () => {
  it('junta metas, avaliações e tarefas do mês, em ordem de data e importância', async () => {
    const { body } = await api().get('/api/calendario?mes=2028-02').set(ana.auth).expect(200);

    expect(body).toMatchObject({ mes: '2028-02', de: '2028-02-01', ate: '2028-02-29' });
    expect(body.eventos.map((e) => [e.data, e.tipo, e.titulo])).toEqual([
      ['2028-02-10', 'meta', 'Simulado geral'],
      ['2028-02-10', 'avaliacao', 'Prova 1'],
      ['2028-02-29', 'tarefa', 'Lista 4'],
    ]);
    expect(body.eventos[1]).toMatchObject({ materia: 'Matemática', detalhe: '8 / 10' });
    expect(body.eventos[2]).toMatchObject({ prioridade: 'alta', concluida: false });
  });

  it('agrupa as sessões de estudo do mesmo dia em um evento só', async () => {
    const hoje = hojeNoFuso();
    await api().post('/api/sessoes').set(ana.auth).send({ duracao_minutos: 50 }).expect(201);
    await api().post('/api/sessoes').set(ana.auth).send({ duracao_minutos: 40 }).expect(201);

    // Sem ?mes → mês atual
    const { body } = await api().get('/api/calendario').set(ana.auth).expect(200);
    expect(body.mes).toBe(hoje.slice(0, 7));
    const estudo = body.eventos.filter((e) => e.tipo === 'estudo');
    expect(estudo).toEqual([
      { tipo: 'estudo', data: hoje, titulo: 'Estudou 1h 30min', minutos: 90, detalhe: '2 sessões' },
    ]);
  });

  it('calcula o fim de dezembro virando o ano', async () => {
    const { body } = await api().get('/api/calendario?mes=2027-12').set(ana.auth).expect(200);
    expect(body.ate).toBe('2027-12-31');
  });

  it('não mostra eventos de outro usuário', async () => {
    const { body } = await api().get('/api/calendario?mes=2028-02').set(bruno.auth).expect(200);
    expect(body.eventos).toEqual([]);
  });

  it('recusa mês inválido e pedido sem login', async () => {
    for (const mes of ['2028-13', '2028-2', 'fevereiro']) {
      await api().get(`/api/calendario?mes=${mes}`).set(ana.auth).expect(400);
    }
    await api().get('/api/calendario').expect(401);
  });
});
