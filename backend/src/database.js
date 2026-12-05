import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

// O banco SQLite é um único arquivo: backend/studyflow.db
// (ele está no .gitignore, porque dados não vão para o GitHub)
const caminhoDoBanco = path.join(import.meta.dirname, '..', 'studyflow.db');

const db = new DatabaseSync(caminhoDoBanco);

// Cria a tabela apenas se ela ainda não existir.
// - id: número inteiro, chave primária, gerado automaticamente pelo banco
// - nome: texto obrigatório (NOT NULL)
db.exec(`
  CREATE TABLE IF NOT EXISTS materias (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL
  )
`);

export default db;
