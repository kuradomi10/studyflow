import { describe, it, expect, beforeAll } from 'vitest';
import { api, criarUsuarioLogado } from './ajuda.js';
import { hojeNoFuso, somarDias } from '../../src/utils/datas.js';

let ana;
let bruno;

// As datas são calculadas a partir de HOJE, para o teste funcionar em qualquer dia
const hoje = hojeNoFuso();

beforeAll(async () => {
  ana = await criarUsuarioLogado('Ana');
  bruno = await criarUsuarioLogado('Bruno');
});

describe('metas', () => {
  it('sem metas, a próxima é null', async () => {
    const resposta = await api().get('/api/metas/proxima').set(bruno.auth).expect(200);
    expect(resposta.body).toBeNull();
  });

  it('calcula dias restantes e status', async () => {
    const criar = (titulo, data_prova, extra) =>
      api().post('/api/metas').set(ana.auth).send({ titulo, data_prova, ...extra }).expect(201);

    const futura = await criar('ENEM', somarDias(hoje, 30), { curso: 'Medicina', nota_corte: 780.5 });
    const deHoje = await criar('Prova de hoje', hoje);
    const passada = await criar('Simulado antigo', somarDias(hoje, -10));

    expect(futura.body).toMatchObject({ dias_restantes: 30, status: 'futura', curso: 'Medicina' });
    expect(deHoje.body).toMatchObject({ dias_restantes: 0, status: 'hoje' });
    expect(passada.body).toMatchObject({ dias_restantes: 0, status: 'encerrada' });

    // a próxima é a de hoje; depois de apagá-la, passa a ser a futura
    expect((await api().get('/api/metas/proxima').set(ana.auth)).body.id).toBe(deHoje.body.id);
    await api().delete(`/api/metas/${deHoje.body.id}`).set(ana.auth).expect(204);
    expect((await api().get('/api/metas/proxima').set(ana.auth)).body.id).toBe(futura.body.id);
  });

  it('PATCH: null apaga um campo opcional; campo ausente é mantido', async () => {
    const meta = await api()
      .post('/api/metas')
      .set(ana.auth)
      .send({ titulo: 'Fuvest', data_prova: somarDias(hoje, 60), curso: 'Direito', instituicao: 'USP' });

    const atualizada = await api().patch(`/api/metas/${meta.body.id}`).set(ana.auth).send({ instituicao: null });
    expect(atualizada.body).toMatchObject({ curso: 'Direito', instituicao: null });
  });

  it('valida os dados', async () => {
    const invalidos = [
      { data_prova: hoje },
      { titulo: 'X', data_prova: '07/11/2027' },
      { titulo: 'X', data_prova: hoje, nota_corte: -5 },
      { titulo: 'X', data_prova: hoje, curso: '' },
    ];
    for (const corpo of invalidos) {
      await api().post('/api/metas').set(ana.auth).send(corpo).expect(400);
    }
  });

  it('isola as metas entre usuários', async () => {
    const meta = await api().post('/api/metas').set(ana.auth).send({ titulo: 'Da Ana', data_prova: hoje });
    await api().patch(`/api/metas/${meta.body.id}`).set(bruno.auth).send({ titulo: 'hack' }).expect(404);
    await api().delete(`/api/metas/${meta.body.id}`).set(bruno.auth).expect(404);
    expect((await api().get('/api/metas').set(bruno.auth)).body).toEqual([]);
  });
});
