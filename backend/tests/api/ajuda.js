// Funções de apoio usadas por todos os testes de API.
import request from 'supertest';
import app from '../../src/app.js';
import { emailsEnviados } from '../../src/servicos/email.js';

// O supertest faz requisições direto no app, sem ligar o servidor numa porta.
export const api = () => request(app);

let contador = 0;

// Nos testes nenhum e-mail sai de verdade: eles ficam numa caixa de saída na memória.
// Esta função acha o último e-mail enviado para um endereço e tira o token do link.
export function tokenDoUltimoEmail(para) {
  const email = emailsEnviados().findLast((e) => e.para === para);
  if (!email?.link) throw new Error(`Nenhum e-mail com link para ${para}`);
  return new URL(email.link).searchParams.get('token');
}

// Cria um usuário novo, confirma o e-mail (como se clicasse no link)
// e devolve o cabeçalho de autenticação pronto.
// Cada chamada gera um e-mail diferente, então os testes não atrapalham uns aos outros.
export async function criarUsuarioLogado(nome = 'Aluno') {
  contador++;
  const email = `${nome.toLowerCase()}${contador}@teste.com`;
  const senha = 'senha-de-teste-123';

  await api().post('/api/auth/cadastro').send({ nome, email, senha }).expect(201);
  const confirmacao = await api()
    .post('/api/auth/confirmar-email')
    .send({ token: tokenDoUltimoEmail(email) })
    .expect(200);

  return {
    usuario: confirmacao.body.usuario,
    auth: { Authorization: `Bearer ${confirmacao.body.token}` },
  };
}

// Atalho: cria uma matéria para o usuário e devolve o id dela
export async function criarMateria(auth, nome = 'Matemática') {
  const resposta = await api().post('/api/materias').set(auth).send({ nome }).expect(201);
  return resposta.body.id;
}

// Promove um usuário a administrador direto no banco (como o script tornar-admin faz)
export async function tornarAdmin(usuario) {
  const { default: db } = await import('../../src/database.js');
  await db.executar("UPDATE usuarios SET papel = 'admin' WHERE id = ?", [usuario.id]);
}
