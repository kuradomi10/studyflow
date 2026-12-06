// Copia os dados do antigo banco SQLite (backend/studyflow.db) para o PostgreSQL.
// Uso (com o servidor DESLIGADO):  npm run migrar-sqlite
//
// - Mantém os mesmos ids, para as ligações entre tabelas continuarem certas.
// - Só roda se o banco novo estiver vazio, para não duplicar nada.
// - O arquivo studyflow.db não é apagado.
import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import path from 'node:path';
import db from '../src/database.js';

const arquivo = path.join(import.meta.dirname, '..', 'studyflow.db');
if (!existsSync(arquivo)) {
  console.log('Nenhum studyflow.db encontrado: nada para migrar.');
  process.exit(0);
}

const { total } = await db.um('SELECT COUNT(*) AS total FROM usuarios');
if (total > 0) {
  console.log('O banco PostgreSQL já tem usuários. Migração cancelada para não duplicar dados.');
  process.exit(1);
}

const sqlite = new DatabaseSync(arquivo, { readOnly: true });

// Ordem importa: primeiro quem é referenciado (usuarios), depois quem referencia
const TABELAS = {
  usuarios: ['id', 'nome', 'email', 'senha_hash', 'papel', 'criado_em'],
  materias: ['id', 'nome', 'usuario_id'],
  avaliacoes: ['id', 'materia_id', 'tipo', 'titulo', 'valor_obtido', 'valor_maximo', 'peso', 'data'],
  conteudos: ['id', 'materia_id', 'titulo', 'revisado', 'revisado_em'],
  metas: ['id', 'usuario_id', 'titulo', 'data_prova', 'curso', 'instituicao', 'nota_corte'],
  tarefas: ['id', 'usuario_id', 'materia_id', 'titulo', 'descricao', 'prazo', 'prioridade', 'concluida', 'concluida_em'],
  sessoes_estudo: ['id', 'usuario_id', 'materia_id', 'data', 'duracao_minutos', 'observacao'],
};
const BOOLEANOS = ['revisado', 'concluida']; // eram 0/1 no SQLite

for (const [tabela, colunas] of Object.entries(TABELAS)) {
  const linhas = sqlite.prepare(`SELECT ${colunas.join(', ')} FROM ${tabela}`).all();

  for (const linha of linhas) {
    const valores = colunas.map((c) => {
      if (BOOLEANOS.includes(c)) return linha[c] === 1;
      if (c === 'criado_em') return `${linha[c]}Z`; // o SQLite guardava em UTC, sem fuso
      return linha[c];
    });
    // OVERRIDING SYSTEM VALUE: deixa gravar o id antigo numa coluna que normalmente se numera sozinha
    await db.executar(
      `INSERT INTO ${tabela} (${colunas.join(', ')}) OVERRIDING SYSTEM VALUE
       VALUES (${colunas.map(() => '?').join(', ')})`,
      valores,
    );
  }

  // Ajusta o contador para o próximo id continuar depois do maior id copiado
  await db.um(
    `SELECT setval(pg_get_serial_sequence('${tabela}', 'id'), COALESCE((SELECT MAX(id) FROM ${tabela}), 0) + 1, false)`,
  );
  console.log(`${tabela}: ${linhas.length} linha(s) copiada(s)`);
}

// Quem já tinha conta antes da confirmação por e-mail existir continua podendo entrar
await db.executar('UPDATE usuarios SET email_confirmado_em = criado_em WHERE email_confirmado_em IS NULL');

console.log('Migração concluída.');
process.exit(0);
