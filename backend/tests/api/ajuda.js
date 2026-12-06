// Funções de apoio usadas por todos os testes de API.
import request from 'supertest';
import app from '../../src/app.js';

// O supertest faz requisições direto no app, sem ligar o servidor numa porta.
export const api = () => request(app);

let contador = 0;

// Cria um usuário novo, faz login e devolve o cabeçalho de autenticação pronto.
// Cada chamada gera um e-mail diferente, então os testes não atrapalham uns aos outros.
export async function criarUsuarioLogado(nome = 'Aluno') {
  contador++;
  const email = `${nome.toLowerCase()}${contador}@teste.com`;
  const senha = 'senha-de-teste-123';

  await api().post('/api/auth/cadastro').send({ nome, email, senha }).expect(201);
  const login = await api().post('/api/auth/login').send({ email, senha }).expect(200);

  return {
    usuario: login.body.usuario,
    auth: { Authorization: `Bearer ${login.body.token}` },
  };
}

// Atalho: cria uma matéria para o usuário e devolve o id dela
export async function criarMateria(auth, nome = 'Matemática') {
  const resposta = await api().post('/api/materias').set(auth).send({ nome }).expect(201);
  return resposta.body.id;
}
