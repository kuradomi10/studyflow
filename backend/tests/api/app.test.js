import { describe, it, expect } from 'vitest';
import { api } from './ajuda.js';

describe('comportamento geral da API', () => {
  it('responde na rota raiz', async () => {
    const resposta = await api().get('/api/').expect(200);
    expect(resposta.body.mensagem).toBe('StudyFlow API funcionando!');
  });

  it('responde 404 em JSON para rotas que não existem', async () => {
    const resposta = await api().get('/api/nao-existe').expect(404);
    expect(resposta.body).toEqual({ erro: 'Rota não encontrada.' });
  });

  it('responde 400 em JSON quando o corpo não é um JSON válido', async () => {
    const resposta = await api()
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "ana@teste.com",'); // JSON cortado no meio

    expect(resposta.status).toBe(400);
    expect(resposta.body).toEqual({ erro: 'O corpo da requisição não é um JSON válido.' });
  });
});
