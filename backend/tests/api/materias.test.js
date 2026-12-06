import { describe, it, expect, beforeAll } from 'vitest';
import { api, criarUsuarioLogado } from './ajuda.js';

let ana;
let bruno;

// beforeAll: roda UMA vez antes dos testes deste arquivo
beforeAll(async () => {
  ana = await criarUsuarioLogado('Ana');
  bruno = await criarUsuarioLogado('Bruno');
});

describe('CRUD de matérias', () => {
  it('exige login', async () => {
    await api().get('/api/materias').expect(401);
  });

  it('cria, lista, renomeia e apaga', async () => {
    const criada = await api().post('/api/materias').set(ana.auth).send({ nome: '  História  ' }).expect(201);
    expect(criada.body.nome).toBe('História'); // espaços removidos

    const id = criada.body.id;
    const lista = await api().get('/api/materias').set(ana.auth).expect(200);
    expect(lista.body).toEqual([{ id, nome: 'História' }]);

    const renomeada = await api().put(`/api/materias/${id}`).set(ana.auth).send({ nome: 'História do Brasil' });
    expect(renomeada.body.nome).toBe('História do Brasil');

    const uma = await api().get(`/api/materias/${id}`).set(ana.auth).expect(200);
    expect(uma.body).toEqual({ id, nome: 'História do Brasil' });

    await api().delete(`/api/materias/${id}`).set(ana.auth).expect(204);
    await api().delete(`/api/materias/${id}`).set(ana.auth).expect(404);
  });

  it('recusa nome vazio, ausente ou que não é texto', async () => {
    for (const corpo of [{ nome: '' }, {}, { nome: 123 }]) {
      await api().post('/api/materias').set(ana.auth).send(corpo).expect(400);
    }
  });

  it('guarda texto malicioso como texto comum (proteção contra SQL Injection)', async () => {
    const ataque = "x'); DROP TABLE materias; --";
    const criada = await api().post('/api/materias').set(ana.auth).send({ nome: ataque }).expect(201);
    expect(criada.body.nome).toBe(ataque);

    // a tabela continua existindo e funcionando
    await api().get('/api/materias').set(ana.auth).expect(200);
  });
});

describe('isolamento entre usuários', () => {
  it('um usuário não vê, não altera e não apaga matérias de outro', async () => {
    const daAna = await api().post('/api/materias').set(ana.auth).send({ nome: 'Química' });
    const id = daAna.body.id;

    const listaBruno = await api().get('/api/materias').set(bruno.auth);
    expect(listaBruno.body.find((m) => m.id === id)).toBeUndefined();

    await api().get(`/api/materias/${id}`).set(bruno.auth).expect(404);
    await api().put(`/api/materias/${id}`).set(bruno.auth).send({ nome: 'hackeado' }).expect(404);
    await api().delete(`/api/materias/${id}`).set(bruno.auth).expect(404);

    const listaAna = await api().get('/api/materias').set(ana.auth);
    expect(listaAna.body.find((m) => m.id === id).nome).toBe('Química');
  });

  it('trata ids inválidos na URL sem erro interno', async () => {
    await api().get('/api/materias/abc').set(ana.auth).expect(404); // não é número
    await api().get('/api/materias/99999999999').set(ana.auth).expect(400); // maior que um INTEGER
  });
});
