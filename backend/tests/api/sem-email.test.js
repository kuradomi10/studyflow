// Produção SEM serviço de e-mail configurado (sem BREVO_API_KEY):
// o site não pode travar ninguém do lado de fora esperando um e-mail que nunca chega.
import { describe, it, expect, beforeAll, vi } from 'vitest';
import request from 'supertest';

let app;

beforeAll(async () => {
  // O modo de e-mail é decidido quando o módulo carrega, então mudamos o ambiente ANTES
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('BREVO_API_KEY', '');
  ({ default: app } = await import('../../src/app.js'));
});

describe('produção sem serviço de e-mail', () => {
  it('a conta já nasce confirmada e o login funciona na hora', async () => {
    const conta = { nome: 'Caio', email: 'caio@teste.com', senha: 'senhaforte1' };
    const cadastro = await request(app).post('/api/auth/cadastro').send(conta).expect(201);
    expect(cadastro.body.precisa_confirmar).toBe(false);

    await request(app).post('/api/auth/login').send(conta).expect(200);
  });

  it('avisa que a redefinição de senha por e-mail não está disponível', async () => {
    await request(app).post('/api/auth/esqueci-senha').send({ email: 'caio@teste.com' }).expect(503);
  });
});
