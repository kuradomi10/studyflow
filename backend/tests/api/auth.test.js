// TESTES DE INTEGRAÇÃO: testam a API "de fora", como um cliente faria,
// passando por rotas, middlewares e banco de dados (na memória).
import { describe, it, expect } from 'vitest';
import { api } from './ajuda.js';

const ana = { nome: 'Ana', email: 'ana@teste.com', senha: 'senhaforte1' };

describe('POST /auth/cadastro', () => {
  it('cadastra um usuário e nunca devolve a senha', async () => {
    const resposta = await api().post('/api/auth/cadastro').send(ana);

    expect(resposta.status).toBe(201);
    expect(resposta.body).toEqual({ id: 1, nome: 'Ana', email: 'ana@teste.com', papel: 'aluno' });
    expect(JSON.stringify(resposta.body)).not.toContain('senha');
  });

  it('recusa e-mail repetido, mesmo com letras maiúsculas', async () => {
    const resposta = await api().post('/api/auth/cadastro').send({ ...ana, email: 'ANA@teste.com' });
    expect(resposta.status).toBe(409);
  });

  it('recusa senha curta, e-mail inválido e nome vazio', async () => {
    const casos = [
      { ...ana, email: 'b@teste.com', senha: '123' },
      { ...ana, email: 'nao-e-email' },
      { ...ana, email: 'c@teste.com', nome: '   ' },
    ];
    for (const corpo of casos) {
      const resposta = await api().post('/api/auth/cadastro').send(corpo);
      expect(resposta.status).toBe(400);
      expect(resposta.body.erro).toBeTypeOf('string');
    }
  });
});

describe('POST /auth/login', () => {
  it('devolve um token com os dados certos', async () => {
    const resposta = await api().post('/api/auth/login').send({ email: ana.email, senha: ana.senha });

    expect(resposta.status).toBe(200);
    expect(resposta.body.token).toBeTypeOf('string');
    expect(resposta.body.usuario.email).toBe('ana@teste.com');
  });

  it('dá a MESMA resposta para senha errada e e-mail inexistente', async () => {
    const senhaErrada = await api().post('/api/auth/login').send({ email: ana.email, senha: 'errada123' });
    const emailInexistente = await api().post('/api/auth/login').send({ email: 'x@teste.com', senha: 'errada123' });

    expect(senhaErrada.status).toBe(401);
    expect(emailInexistente.status).toBe(401);
    expect(senhaErrada.body).toEqual(emailInexistente.body);
  });
});

describe('GET /auth/eu (rota protegida)', () => {
  it('funciona com token válido', async () => {
    const login = await api().post('/api/auth/login').send({ email: ana.email, senha: ana.senha });
    const resposta = await api().get('/api/auth/eu').set('Authorization', `Bearer ${login.body.token}`);

    expect(resposta.status).toBe(200);
    expect(resposta.body.nome).toBe('Ana');
  });

  it('recusa sem token, com token adulterado e com formato errado', async () => {
    const login = await api().post('/api/auth/login').send({ email: ana.email, senha: ana.senha });

    await api().get('/api/auth/eu').expect(401);
    await api().get('/api/auth/eu').set('Authorization', `Bearer ${login.body.token}x`).expect(401);
    await api().get('/api/auth/eu').set('Authorization', login.body.token).expect(401);
  });
});
