import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

// O banco SQLite é um único arquivo: backend/studyflow.db
// (ele está no .gitignore, porque dados não vão para o GitHub)
// Nos testes, DB_PATH vale ':memory:' — um banco que vive só na memória,
// começa vazio e some ao final, sem tocar nos seus dados de verdade.
const caminhoDoBanco = process.env.DB_PATH || path.join(import.meta.dirname, '..', 'studyflow.db');

const db = new DatabaseSync(caminhoDoBanco);

// O SQLite só respeita chaves estrangeiras (FOREIGN KEY) se isso for ligado.
db.exec('PRAGMA foreign_keys = ON');

// Tabela de usuários
// - email UNIQUE: o banco não deixa dois usuários com o mesmo e-mail
// - senha_hash: NUNCA guardamos a senha, só o "hash" dela (ver routes/auth.js)
// - papel: 'aluno' (padrão) ou 'admin' — usado na Fase 2 (cursinho)
db.exec(`
  CREATE TABLE IF NOT EXISTS usuarios (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    nome       TEXT NOT NULL,
    email      TEXT NOT NULL UNIQUE,
    senha_hash TEXT NOT NULL,
    papel      TEXT NOT NULL DEFAULT 'aluno' CHECK (papel IN ('aluno', 'admin')),
    criado_em  TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

// Tabela de matérias: cada matéria pertence a um usuário (usuario_id).
// - FOREIGN KEY: usuario_id precisa ser o id de um usuário que existe
// - ON DELETE CASCADE: se o usuário for apagado, as matérias dele também são
db.exec(`
  CREATE TABLE IF NOT EXISTS materias (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    nome       TEXT NOT NULL,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE
  )
`);

// Tabela de avaliações: provas, trabalhos, simulados e redações.
// O formato genérico (valor_obtido de valor_maximo) serve para todos:
//   prova 7,5 de 10 · simulado 30 de 45 · redação 840 de 1000
// - peso: usado na média ponderada (uma prova pode valer mais que um trabalho)
// - data: texto no formato AAAA-MM-DD, que o SQLite consegue ordenar e comparar
// - CHECK: o próprio banco recusa valores impossíveis (ex: 12 de 10)
db.exec(`
  CREATE TABLE IF NOT EXISTS avaliacoes (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    materia_id   INTEGER NOT NULL REFERENCES materias(id) ON DELETE CASCADE,
    tipo         TEXT NOT NULL CHECK (tipo IN ('prova', 'trabalho', 'simulado', 'redacao')),
    titulo       TEXT NOT NULL,
    valor_obtido REAL NOT NULL,
    valor_maximo REAL NOT NULL CHECK (valor_maximo > 0),
    peso         REAL NOT NULL DEFAULT 1 CHECK (peso > 0),
    data         TEXT NOT NULL,
    CHECK (valor_obtido >= 0 AND valor_obtido <= valor_maximo)
  )
`);

// Tabela de conteúdos: o checklist de tópicos de cada matéria.
// - revisado: o SQLite não tem tipo verdadeiro/falso, então usamos 0 (não) e 1 (sim)
// - revisado_em: data em que foi marcado como revisado (null se ainda não foi)
db.exec(`
  CREATE TABLE IF NOT EXISTS conteudos (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    materia_id  INTEGER NOT NULL REFERENCES materias(id) ON DELETE CASCADE,
    titulo      TEXT NOT NULL,
    revisado    INTEGER NOT NULL DEFAULT 0 CHECK (revisado IN (0, 1)),
    revisado_em TEXT
  )
`);

// Tabela de metas: o objetivo do aluno, como "ENEM 2027".
// A meta pertence ao USUÁRIO (não a uma matéria), porque vale para todas.
// - curso, instituicao e nota_corte são opcionais (podem ficar null)
// - os dias restantes NÃO são guardados: mudam todo dia, então são calculados
db.exec(`
  CREATE TABLE IF NOT EXISTS metas (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    titulo      TEXT NOT NULL,
    data_prova  TEXT NOT NULL,
    curso       TEXT,
    instituicao TEXT,
    nota_corte  REAL CHECK (nota_corte IS NULL OR nota_corte >= 0)
  )
`);

// Tabela de tarefas: "Resolver lista 3", "Ler capítulo 5"...
// - usuario_id: o dono da tarefa (direto, porque a matéria é opcional)
// - materia_id: opcional. ON DELETE SET NULL: se a matéria for apagada,
//   a tarefa continua existindo, só que sem matéria (diferente das avaliações,
//   que não fazem sentido sem a matéria e por isso usam CASCADE)
// - prazo: opcional, AAAA-MM-DD
// - "atrasada" NÃO é guardado: é calculado comparando o prazo com hoje
db.exec(`
  CREATE TABLE IF NOT EXISTS tarefas (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id   INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    materia_id   INTEGER REFERENCES materias(id) ON DELETE SET NULL,
    titulo       TEXT NOT NULL,
    descricao    TEXT,
    prazo        TEXT,
    prioridade   TEXT NOT NULL DEFAULT 'media' CHECK (prioridade IN ('baixa', 'media', 'alta')),
    concluida    INTEGER NOT NULL DEFAULT 0 CHECK (concluida IN (0, 1)),
    concluida_em TEXT
  )
`);

// Tabela de sessões de estudo: "estudei 50 minutos de Matemática hoje".
// Guardamos a DURAÇÃO em minutos (número inteiro), e não horário de início/fim:
// é mais simples de registrar e de somar. Um cronômetro no front-end pode
// medir o tempo e enviar só os minutos.
// - duracao_minutos: entre 1 e 1440 (24 horas)
// - materia_id: opcional, com SET NULL (o tempo estudado não some se a matéria for apagada)
db.exec(`
  CREATE TABLE IF NOT EXISTS sessoes_estudo (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id      INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    materia_id      INTEGER REFERENCES materias(id) ON DELETE SET NULL,
    data            TEXT NOT NULL,
    duracao_minutos INTEGER NOT NULL CHECK (duracao_minutos BETWEEN 1 AND 1440),
    observacao      TEXT
  )
`);

export default db;
