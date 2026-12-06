import { describe, it, expect, beforeAll } from 'vitest';
import { api, criarUsuarioLogado, criarMateria } from './ajuda.js';
import { hojeNoFuso, somarDias } from '../../src/utils/datas.js';

let ana;
let bruno;
let materia;
const hoje = hojeNoFuso();

const titulos = (resposta) => resposta.body.map((t) => t.titulo);

beforeAll(async () => {
  ana = await criarUsuarioLogado('Ana');
  bruno = await criarUsuarioLogado('Bruno');
  materia = await criarMateria(ana.auth);

  const tarefas = [
    { titulo: 'Atrasada', prazo: somarDias(hoje, -2), prioridade: 'alta', materia_id: materia },
    { titulo: 'Hoje baixa', prazo: hoje, prioridade: 'baixa' },
    { titulo: 'Hoje alta', prazo: hoje, prioridade: 'alta' },
    { titulo: 'Em 5 dias', prazo: somarDias(hoje, 5) },
    { titulo: 'Sem prazo' },
    { titulo: 'Em 15 dias', prazo: somarDias(hoje, 15) },
  ];
  for (const tarefa of tarefas) {
    await api().post('/api/tarefas').set(ana.auth).send(tarefa).expect(201);
  }
});

describe('tarefas', () => {
  it('ordena: prazo mais próximo, depois prioridade, e sem prazo no fim', async () => {
    const resposta = await api().get('/api/tarefas').set(ana.auth).expect(200);
    expect(titulos(resposta)).toEqual([
      'Atrasada',
      'Hoje alta',
      'Hoje baixa',
      'Em 5 dias',
      'Em 15 dias',
      'Sem prazo',
    ]);
    expect(resposta.body[0].atrasada).toBe(true);
    expect(resposta.body.at(-1).prioridade).toBe('media'); // prioridade padrão
  });

  it('filtra por período e prioridade', async () => {
    expect(titulos(await api().get('/api/tarefas?periodo=atrasadas').set(ana.auth))).toEqual(['Atrasada']);
    expect(titulos(await api().get('/api/tarefas?periodo=hoje').set(ana.auth))).toEqual(['Hoje alta', 'Hoje baixa']);
    expect(titulos(await api().get('/api/tarefas?periodo=semana').set(ana.auth))).toEqual([
      'Hoje alta',
      'Hoje baixa',
      'Em 5 dias',
    ]);
    expect(titulos(await api().get('/api/tarefas?prioridade=alta').set(ana.auth))).toEqual(['Atrasada', 'Hoje alta']);
    await api().get('/api/tarefas?periodo=mes').set(ana.auth).expect(400);
  });

  it('concluir tira dos atrasos e manda para o fim; reabrir volta', async () => {
    const lista = await api().get('/api/tarefas').set(ana.auth);
    const id = lista.body[0].id;

    const concluida = await api().patch(`/api/tarefas/${id}`).set(ana.auth).send({ concluida: true });
    expect(concluida.body).toMatchObject({ concluida: true, atrasada: false, concluida_em: hoje });
    expect((await api().get('/api/tarefas?periodo=atrasadas').set(ana.auth)).body).toEqual([]);
    expect((await api().get('/api/tarefas').set(ana.auth)).body.at(-1).id).toBe(id);

    const reaberta = await api().patch(`/api/tarefas/${id}`).set(ana.auth).send({ concluida: false });
    expect(reaberta.body).toMatchObject({ concluida: false, atrasada: true, concluida_em: null });
  });

  it('apagar a matéria mantém a tarefa, sem matéria (SET NULL)', async () => {
    const temporaria = await criarMateria(ana.auth, 'Temporária');
    const tarefa = await api().post('/api/tarefas').set(ana.auth).send({ titulo: 'Fica', materia_id: temporaria });

    await api().delete(`/api/materias/${temporaria}`).set(ana.auth).expect(204);

    const lista = await api().get('/api/tarefas').set(ana.auth);
    expect(lista.body.find((t) => t.id === tarefa.body.id)).toMatchObject({ materia_id: null });
  });

  it('valida os dados', async () => {
    const invalidos = [{ titulo: 'X', prioridade: 'urgente' }, { titulo: 'X', prazo: 'amanhã' }, { prazo: hoje }];
    for (const corpo of invalidos) {
      await api().post('/api/tarefas').set(ana.auth).send(corpo).expect(400);
    }
  });

  it('isola as tarefas entre usuários', async () => {
    const lista = await api().get('/api/tarefas').set(ana.auth);
    const id = lista.body[0].id;

    expect((await api().get('/api/tarefas').set(bruno.auth)).body).toEqual([]);
    await api().patch(`/api/tarefas/${id}`).set(bruno.auth).send({ concluida: true }).expect(404);
    await api().delete(`/api/tarefas/${id}`).set(bruno.auth).expect(404);
    // Bruno não pode ligar a própria tarefa a uma matéria da Ana
    await api().post('/api/tarefas').set(bruno.auth).send({ titulo: 'X', materia_id: materia }).expect(404);
  });
});
