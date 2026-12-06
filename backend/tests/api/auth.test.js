// TESTES DE INTEGRAÇÃO: testam a API "de fora", como um cliente faria,
// passando por rotas, middlewares e banco de dados (na memória).
import { describe, it, expect, beforeAll } from 'vitest';
import { api, tokenDoUltimoEmail } from './ajuda.js';
import { emailsEnviados } from '../../src/servicos/email.js';

const ana = { nome: 'Ana', email: 'ana@teste.com', senha: 'senhaforte1' };

// Atalho: login da Ana com uma senha
const entrar = (senha = ana.senha) => api().post('/api/auth/login').send({ email: ana.email, senha });

describe('cadastro', () => {
  it('cria a conta, nunca devolve a senha e envia o e-mail de confirmação', async () => {
    const resposta = await api().post('/api/auth/cadastro').send(ana).expect(201);

    expect(resposta.body).toEqual({
      id: 1,
      nome: 'Ana',
      email: 'ana@teste.com',
      papel: 'aluno',
      precisa_confirmar: true,
      email_enviado: true,
    });
    expect(JSON.stringify(resposta.body)).not.toContain('senha');

    const email = emailsEnviados().at(-1);
    expect(email.para).toBe('ana@teste.com');
    expect(email.assunto).toContain('Confirme');
    expect(email.link).toMatch(/\/confirmar-email\?token=[\w-]{43}$/);
  });

  it('recusa e-mail repetido, mesmo com letras maiúsculas', async () => {
    await api().post('/api/auth/cadastro').send({ ...ana, email: 'ANA@teste.com' }).expect(409);
  });

  it('recusa senha fraca, e-mail inválido e nome vazio', async () => {
    const casos = [
      { ...ana, email: 'b@teste.com', senha: 'abc1' }, // curta
      { ...ana, email: 'b@teste.com', senha: 'somenteletras' }, // sem número
      { ...ana, email: 'b@teste.com', senha: '12345678' }, // sem letra
      { ...ana, email: 'b@teste.com', senha: 'a1'.repeat(40) }, // mais de 72
      { ...ana, email: 'nao-e-email' },
      { ...ana, email: 'c@teste.com', nome: '   ' },
    ];
    for (const corpo of casos) {
      const resposta = await api().post('/api/auth/cadastro').send(corpo).expect(400);
      expect(resposta.body.erro).toBeTypeOf('string');
    }
  });
});

describe('confirmação de e-mail', () => {
  it('não deixa entrar antes de confirmar (mas só avisa para quem acertou a senha)', async () => {
    const resposta = await entrar().expect(403);
    expect(resposta.body.codigo).toBe('EMAIL_NAO_CONFIRMADO');

    // Senha errada continua com a resposta genérica: não revela que a conta existe
    await entrar('errada123').expect(401);
  });

  it('recusa token inventado', async () => {
    await api().post('/api/auth/confirmar-email').send({ token: 'inventado' }).expect(400);
    await api().post('/api/auth/confirmar-email').send({}).expect(400);
  });

  it('reenviar invalida o link antigo; o link novo confirma e já entra logado', async () => {
    const linkAntigo = tokenDoUltimoEmail(ana.email);

    // O primeiro e-mail foi enviado agora há pouco: reenviar logo em seguida não manda outro
    const quantosAntes = emailsEnviados().length;
    await api().post('/api/auth/reenviar-confirmacao').send({ email: ana.email }).expect(200);
    expect(emailsEnviados()).toHaveLength(quantosAntes);

    // Simula que já passou mais de 1 minuto, para poder reenviar
    const { default: db } = await import('../../src/database.js');
    await db.executar("UPDATE tokens_email SET criado_em = now() - interval '2 minutes'");

    await api().post('/api/auth/reenviar-confirmacao').send({ email: ana.email }).expect(200);
    const linkNovo = tokenDoUltimoEmail(ana.email);
    expect(linkNovo).not.toBe(linkAntigo);

    await api().post('/api/auth/confirmar-email').send({ token: linkAntigo }).expect(400);

    const confirmacao = await api().post('/api/auth/confirmar-email').send({ token: linkNovo }).expect(200);
    expect(confirmacao.body.usuario.email).toBe(ana.email);
    await api().get('/api/auth/eu').set('Authorization', `Bearer ${confirmacao.body.token}`).expect(200);

    // O mesmo link não funciona duas vezes
    await api().post('/api/auth/confirmar-email').send({ token: linkNovo }).expect(400);
  });

  it('agora o login funciona', async () => {
    const resposta = await entrar().expect(200);
    expect(resposta.body.token).toBeTypeOf('string');
    expect(resposta.body.usuario.email).toBe('ana@teste.com');
  });

  it('reenviar dá a mesma resposta para e-mail cadastrado ou não', async () => {
    const existe = await api().post('/api/auth/reenviar-confirmacao').send({ email: ana.email }).expect(200);
    const naoExiste = await api().post('/api/auth/reenviar-confirmacao').send({ email: 'x@teste.com' }).expect(200);
    expect(existe.body).toEqual(naoExiste.body);
  });
});

describe('login', () => {
  it('dá a MESMA resposta para senha errada e e-mail inexistente', async () => {
    const senhaErrada = await entrar('errada123');
    const emailInexistente = await api().post('/api/auth/login').send({ email: 'x@teste.com', senha: 'errada123' });

    expect(senhaErrada.status).toBe(401);
    expect(emailInexistente.status).toBe(401);
    expect(senhaErrada.body).toEqual(emailInexistente.body);
  });
});

describe('GET /auth/eu (rota protegida)', () => {
  it('funciona com token válido', async () => {
    const login = await entrar();
    const resposta = await api().get('/api/auth/eu').set('Authorization', `Bearer ${login.body.token}`).expect(200);
    expect(resposta.body.nome).toBe('Ana');
  });

  it('recusa sem token, com token adulterado e com formato errado', async () => {
    const login = await entrar();

    await api().get('/api/auth/eu').expect(401);
    await api().get('/api/auth/eu').set('Authorization', `Bearer ${login.body.token}x`).expect(401);
    await api().get('/api/auth/eu').set('Authorization', login.body.token).expect(401);
  });
});

describe('esqueci minha senha', () => {
  let loginAntigo;

  beforeAll(async () => {
    loginAntigo = (await entrar()).body.token;
  });

  it('responde igual para e-mail cadastrado ou não, e só envia para quem existe', async () => {
    const quantosAntes = emailsEnviados().length;
    const existe = await api().post('/api/auth/esqueci-senha').send({ email: 'ANA@teste.com' }).expect(200);
    const naoExiste = await api().post('/api/auth/esqueci-senha').send({ email: 'x@teste.com' }).expect(200);

    expect(existe.body).toEqual(naoExiste.body);
    expect(emailsEnviados()).toHaveLength(quantosAntes + 1);
    expect(emailsEnviados().at(-1).link).toContain('/redefinir-senha?token=');
  });

  it('senha fraca é recusada e o link continua valendo', async () => {
    const token = tokenDoUltimoEmail(ana.email);
    await api().post('/api/auth/redefinir-senha').send({ token, senha: 'fraca' }).expect(400);
    await api().post('/api/auth/redefinir-senha').send({ token: 'inventado', senha: 'novaSenha2027' }).expect(400);
  });

  it('troca a senha, avisa por e-mail e derruba os logins antigos', async () => {
    const token = tokenDoUltimoEmail(ana.email);
    await api().post('/api/auth/redefinir-senha').send({ token, senha: 'novaSenha2027' }).expect(200);

    expect(emailsEnviados().at(-1).assunto).toContain('foi alterada');

    // O login feito com a senha antiga não vale mais
    await api().get('/api/auth/eu').set('Authorization', `Bearer ${loginAntigo}`).expect(401);
    await entrar(ana.senha).expect(401);
    await entrar('novaSenha2027').expect(200);

    // O link é de uso único
    await api().post('/api/auth/redefinir-senha').send({ token, senha: 'outraSenha2027' }).expect(400);
  });

  it('o link vence depois de 1 hora', async () => {
    const { default: db } = await import('../../src/database.js');
    await db.executar("UPDATE tokens_email SET criado_em = now() - interval '2 minutes'");
    await api().post('/api/auth/esqueci-senha').send({ email: ana.email }).expect(200);
    const token = tokenDoUltimoEmail(ana.email);

    await db.executar("UPDATE tokens_email SET expira_em = now() - interval '1 second' WHERE usado_em IS NULL");
    await api().post('/api/auth/redefinir-senha').send({ token, senha: 'outraSenha2027' }).expect(400);
  });
});
