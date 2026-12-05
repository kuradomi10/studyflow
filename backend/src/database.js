import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

// O banco SQLite é um único arquivo: backend/studyflow.db
// (ele está no .gitignore, porque dados não vão para o GitHub)
const caminhoDoBanco = path.join(import.meta.dirname, '..', 'studyflow.db');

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

export default db;
