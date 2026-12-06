import { describe, it, expect, beforeAll } from 'vitest';
import { api, criarUsuarioLogado, criarMateria } from './ajuda.js';

let ana;
let bruno;
let matematica;

const avaliacao = (extra) => ({
  tipo: 'prova',
  titulo: 'Prova 1',
  valor_obtido: 8,
  valor_maximo: 10,
  data: '2026-11-10',
  ...extra,
});

beforeAll(async () => {
  ana = await criarUsuarioLogado('Ana');
  bruno = await criarUsuarioLogado('Bruno');
  matematica = await criarMateria(ana.auth, 'Matemática');
});

describe('avaliações', () => {
  it('calcula o percentual de cada tipo de avaliação', async () => {
    const casos = [
      [avaliacao({ materia_id: matematica, valor_obtido: 30, valor_maximo: 45, tipo: 'simulado' }), 66.7],
      [avaliacao({ materia_id: matematica, valor_obtido: 840, valor_maximo: 1000, tipo: 'redacao' }), 84],
    ];
    for (const [corpo, esperado] of casos) {
      const resposta = await api().post('/api/avaliacoes').set(ana.auth).send(corpo).expect(201);
      expect(resposta.body.percentual).toBe(esperado);
      expect(resposta.body.peso).toBe(1); // peso padrão
      await api().delete(`/api/avaliacoes/${resposta.body.id}`).set(ana.auth).expect(204);
    }
  });

  it('recusa valores impossíveis', async () => {
    const invalidos = [
      avaliacao({ materia_id: matematica, valor_obtido: 12 }), // 12 de 10
      avaliacao({ materia_id: matematica, valor_obtido: '8' }), // texto
      avaliacao({ materia_id: matematica, tipo: 'quiz' }),
      avaliacao({ materia_id: matematica, data: '2026-02-30' }),
      avaliacao({ materia_id: matematica, valor_maximo: 0 }),
      avaliacao({ materia_id: matematica, peso: -1 }),
      avaliacao({}), // sem matéria
    ];
    for (const corpo of invalidos) {
      await api().post('/api/avaliacoes').set(ana.auth).send(corpo).expect(400);
    }
  });

  it('não deixa usar nem mexer em dados de outro usuário', async () => {
    const materiaBruno = await criarMateria(bruno.auth, 'Física');
    await api().post('/api/avaliacoes').set(ana.auth).send(avaliacao({ materia_id: materiaBruno })).expect(404);

    const daAna = await api().post('/api/avaliacoes').set(ana.auth).send(avaliacao({ materia_id: matematica }));
    await api().delete(`/api/avaliacoes/${daAna.body.id}`).set(bruno.auth).expect(404);
    // Ana também não pode "mover" a avaliação para a matéria do Bruno
    await api()
      .put(`/api/avaliacoes/${daAna.body.id}`)
      .set(ana.auth)
      .send(avaliacao({ materia_id: materiaBruno }))
      .expect(404);

    await api().delete(`/api/avaliacoes/${daAna.body.id}`).set(ana.auth).expect(204);
  });
});

describe('GET /desempenho', () => {
  it('calcula a média ponderada sem multiplicar linhas com os conteúdos', async () => {
    const historia = await criarMateria(ana.auth, 'História');

    // 90% com peso 2, 50% com peso 1, 66,7% com peso 1 → (180 + 50 + 66,7) / 4 = 74,2%
    const notas = [
      avaliacao({ materia_id: historia, valor_obtido: 9, peso: 2 }),
      avaliacao({ materia_id: historia, valor_obtido: 5, tipo: 'trabalho' }),
      avaliacao({ materia_id: historia, valor_obtido: 30, valor_maximo: 45, tipo: 'simulado' }),
    ];
    for (const corpo of notas) {
      await api().post('/api/avaliacoes').set(ana.auth).send(corpo).expect(201);
    }

    // 4 conteúdos, 1 revisado → 25%
    for (const titulo of ['A', 'B', 'C', 'D']) {
      await api().post('/api/conteudos').set(ana.auth).send({ materia_id: historia, titulo }).expect(201);
    }
    const conteudos = await api().get(`/api/conteudos?materia_id=${historia}`).set(ana.auth);
    await api().patch(`/api/conteudos/${conteudos.body[0].id}`).set(ana.auth).send({ revisado: true }).expect(200);

    const resposta = await api().get('/api/desempenho').set(ana.auth).expect(200);
    const linha = resposta.body.find((m) => m.materia_id === historia);

    expect(linha).toMatchObject({
      total_avaliacoes: 3, // seria 12 se o JOIN multiplicasse as linhas
      media_percentual: 74.2,
      melhor_percentual: 90,
      pior_percentual: 50,
      total_conteudos: 4,
      conteudos_revisados: 1,
      progresso_conteudos: 25,
    });
  });

  it('apagar a matéria apaga as avaliações dela (CASCADE)', async () => {
    const temporaria = await criarMateria(ana.auth, 'Temporária');
    await api().post('/api/avaliacoes').set(ana.auth).send(avaliacao({ materia_id: temporaria })).expect(201);

    await api().delete(`/api/materias/${temporaria}`).set(ana.auth).expect(204);

    const lista = await api().get('/api/avaliacoes').set(ana.auth);
    expect(lista.body.some((a) => a.materia_id === temporaria)).toBe(false);
  });
});
