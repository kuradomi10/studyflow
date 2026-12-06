import path from 'node:path';
import pg from 'pg';
import { PGlite } from '@electric-sql/pglite';

// O StudyFlow usa PostgreSQL, de dois jeitos:
//
// - PRODUÇÃO (DATABASE_URL definida): conecta num PostgreSQL de verdade (ex: Neon),
//   usando o driver "pg" com um pool de conexões.
// - DESENVOLVIMENTO e TESTES: usa o PGlite, um PostgreSQL completo compilado para
//   WebAssembly que roda DENTRO do Node. Não precisa instalar nada no computador.
//   Os dados ficam na pasta backend/dados (no .gitignore). Nos testes,
//   BANCO_LOCAL = 'memory://': um banco na memória, vazio a cada arquivo de teste.
//
// Os dois falam o mesmo SQL, então as rotas não sabem (nem precisam saber) qual está em uso.

// Como converter alguns tipos do Postgres para JavaScript.
// Os números são os "OIDs", o código interno de cada tipo no Postgres.
const CONVERSORES = {
  1082: (valor) => valor, // DATE → fica como texto 'AAAA-MM-DD' (sem virar Date e sem problema de fuso)
  20: Number, // BIGINT (resultado de COUNT e SUM) → número
  1700: Number, // NUMERIC (resultado de ROUND) → número
};

// O Neon entrega a URL com sslmode=require. A biblioteca pg já trata isso como
// verify-full (confere o certificado do servidor), mas avisa que vai mudar.
// Deixamos explícito o modo mais seguro, que é o comportamento atual.
function urlComSslExplicito(endereco) {
  const url = new URL(endereco);
  if (['prefer', 'require', 'verify-ca'].includes(url.searchParams.get('sslmode'))) {
    url.searchParams.set('sslmode', 'verify-full');
  }
  return url.toString();
}

function criarConexao() {
  if (process.env.DATABASE_URL) {
    for (const [oid, converter] of Object.entries(CONVERSORES)) {
      pg.types.setTypeParser(Number(oid), converter);
    }
    const pool = new pg.Pool({ connectionString: urlComSslExplicito(process.env.DATABASE_URL), max: 5 });
    return {
      query: async (sql, parametros) => {
        const resultado = await pool.query(sql, parametros);
        return { rows: resultado.rows, afetadas: resultado.rowCount };
      },
      exec: (sql) => pool.query(sql),
    };
  }

  const pasta = process.env.BANCO_LOCAL || path.join(import.meta.dirname, '..', 'dados');
  const banco = new PGlite(pasta, { parsers: CONVERSORES });
  return {
    query: async (sql, parametros) => {
      const resultado = await banco.query(sql, parametros);
      return { rows: resultado.rows, afetadas: resultado.affectedRows ?? 0 };
    },
    exec: (sql) => banco.exec(sql),
  };
}

const conexao = criarConexao();

// As consultas do projeto usam "?" (mais fácil de ler e de montar filtros).
// O Postgres espera $1, $2, $3... então trocamos na hora de enviar.
// Os VALORES continuam indo separados do SQL: a proteção contra SQL Injection é a mesma.
function numerarParametros(sql) {
  let contador = 0;
  return sql.replace(/\?/g, () => `$${++contador}`);
}

// Um id inválido na URL (ex: /materias/abc) vira NaN. Mandamos null no lugar:
// "id = null" não encontra nada, e a rota responde 404 como esperado.
const limpar = (parametros) => parametros.map((p) => (Number.isNaN(p) ? null : p));

async function query(sql, parametros = []) {
  return conexao.query(numerarParametros(sql), limpar(parametros));
}

// Funções usadas pelas rotas
const db = {
  // Todas as linhas
  todos: async (sql, parametros) => (await query(sql, parametros)).rows,
  // A primeira linha (ou undefined se não houver)
  um: async (sql, parametros) => (await query(sql, parametros)).rows[0],
  // INSERT/UPDATE/DELETE: devolve quantas linhas foram afetadas
  executar: async (sql, parametros) => (await query(sql, parametros)).afetadas,
};

// ---------- Criação das tabelas ----------
//
// Diferenças em relação à versão SQLite do projeto:
// - id: GENERATED ALWAYS AS IDENTITY (o jeito moderno do Postgres de numerar sozinho)
// - datas: tipo DATE de verdade (o banco recusa '2026-02-30')
// - verdadeiro/falso: tipo BOOLEAN (no SQLite era 0/1)
// - números com vírgula: DOUBLE PRECISION
//
// Comentários sobre cada tabela:
// - usuarios: email UNIQUE; senha_hash (nunca a senha); papel 'aluno' ou 'admin' (Fase 2)
// - materias / metas / tarefas / sessoes_estudo pertencem ao usuário (ON DELETE CASCADE)
// - avaliacoes e conteudos pertencem à matéria (CASCADE: sem matéria não fazem sentido)
// - tarefas e sessoes_estudo têm matéria OPCIONAL (ON DELETE SET NULL: continuam existindo)
// - avaliacoes: formato genérico "valor_obtido de valor_maximo" (prova 7,5/10, simulado 30/45,
//   redação 840/1000), com peso para a média ponderada; os CHECKs recusam valores impossíveis
// - campos calculados (dias restantes, atrasada, percentual) NÃO são guardados
await conexao.exec(`
  CREATE TABLE IF NOT EXISTS usuarios (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome       TEXT NOT NULL,
    email      TEXT NOT NULL UNIQUE,
    senha_hash TEXT NOT NULL,
    papel      TEXT NOT NULL DEFAULT 'aluno' CHECK (papel IN ('aluno', 'admin')),
    criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS materias (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome       TEXT NOT NULL,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS avaliacoes (
    id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    materia_id   INTEGER NOT NULL REFERENCES materias(id) ON DELETE CASCADE,
    tipo         TEXT NOT NULL CHECK (tipo IN ('prova', 'trabalho', 'simulado', 'redacao')),
    titulo       TEXT NOT NULL,
    valor_obtido DOUBLE PRECISION NOT NULL,
    valor_maximo DOUBLE PRECISION NOT NULL CHECK (valor_maximo > 0),
    peso         DOUBLE PRECISION NOT NULL DEFAULT 1 CHECK (peso > 0),
    data         DATE NOT NULL,
    CHECK (valor_obtido >= 0 AND valor_obtido <= valor_maximo)
  );

  CREATE TABLE IF NOT EXISTS conteudos (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    materia_id  INTEGER NOT NULL REFERENCES materias(id) ON DELETE CASCADE,
    titulo      TEXT NOT NULL,
    revisado    BOOLEAN NOT NULL DEFAULT false,
    revisado_em DATE
  );

  CREATE TABLE IF NOT EXISTS metas (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    titulo      TEXT NOT NULL,
    data_prova  DATE NOT NULL,
    curso       TEXT,
    instituicao TEXT,
    nota_corte  DOUBLE PRECISION CHECK (nota_corte IS NULL OR nota_corte >= 0)
  );

  CREATE TABLE IF NOT EXISTS tarefas (
    id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id   INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    materia_id   INTEGER REFERENCES materias(id) ON DELETE SET NULL,
    titulo       TEXT NOT NULL,
    descricao    TEXT,
    prazo        DATE,
    prioridade   TEXT NOT NULL DEFAULT 'media' CHECK (prioridade IN ('baixa', 'media', 'alta')),
    concluida    BOOLEAN NOT NULL DEFAULT false,
    concluida_em DATE
  );

  CREATE TABLE IF NOT EXISTS sessoes_estudo (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id      INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    materia_id      INTEGER REFERENCES materias(id) ON DELETE SET NULL,
    data            DATE NOT NULL,
    duracao_minutos INTEGER NOT NULL CHECK (duracao_minutos BETWEEN 1 AND 1440),
    observacao      TEXT
  );

  -- ---------- Confirmação de e-mail e redefinição de senha ----------
  -- "Migração": ALTER TABLE ... IF NOT EXISTS acrescenta colunas num banco que já existe.
  --
  -- email_confirmado_em: quando o aluno clicou no link de confirmação (null = ainda não).
  --   O DEFAULT now() só vale no momento em que a coluna é criada: assim as contas que JÁ
  --   existiam ficam confirmadas (não trancamos ninguém para fora). Logo em seguida o
  --   default é removido, e as contas novas nascem sem confirmação.
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS email_confirmado_em TIMESTAMPTZ DEFAULT now();
  ALTER TABLE usuarios ALTER COLUMN email_confirmado_em DROP DEFAULT;

  -- versao_token: vai dentro do token de login (JWT). Ao trocar a senha, a versão sobe
  -- e todos os logins antigos (em outros aparelhos, por exemplo) deixam de valer.
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS versao_token INTEGER NOT NULL DEFAULT 0;

  -- Tokens dos links enviados por e-mail. Guardamos só o hash (ver utils/tokens.js).
  -- Cada token vale para um tipo, expira e só pode ser usado uma vez (usado_em).
  CREATE TABLE IF NOT EXISTS tokens_email (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    tipo       TEXT NOT NULL CHECK (tipo IN ('confirmacao', 'redefinicao')),
    token_hash TEXT NOT NULL UNIQUE,
    expira_em  TIMESTAMPTZ NOT NULL,
    usado_em   TIMESTAMPTZ,
    criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  -- ---------- Fase 2: cursinho ----------
  -- Hierarquia: curso → módulos → aulas. Só o administrador cria e edita.
  -- O aluno só enxerga cursos com publicado = true.
  -- ordem: posição do módulo no curso (e da aula no módulo); empates saem pelo id.
  -- youtube_id: guardamos só o código do vídeo (11 caracteres), nunca um link qualquer.
  --   O site monta o player a partir dele, então ninguém consegue embutir outra página.
  CREATE TABLE IF NOT EXISTS cursos (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    titulo     TEXT NOT NULL,
    descricao  TEXT,
    publicado  BOOLEAN NOT NULL DEFAULT false,
    criado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS modulos (
    id       INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    curso_id INTEGER NOT NULL REFERENCES cursos(id) ON DELETE CASCADE,
    titulo   TEXT NOT NULL,
    ordem    INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS aulas (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    modulo_id       INTEGER NOT NULL REFERENCES modulos(id) ON DELETE CASCADE,
    titulo          TEXT NOT NULL,
    conteudo        TEXT,
    youtube_id      TEXT CHECK (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
    duracao_minutos INTEGER CHECK (duracao_minutos BETWEEN 1 AND 1440),
    ordem           INTEGER NOT NULL DEFAULT 0
  );

  -- Progresso: uma linha por aula que o aluno marcou como concluída.
  -- A chave primária dupla impede marcar a mesma aula duas vezes.
  CREATE TABLE IF NOT EXISTS aulas_concluidas (
    usuario_id   INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    aula_id      INTEGER NOT NULL REFERENCES aulas(id) ON DELETE CASCADE,
    concluida_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (usuario_id, aula_id)
  );

  -- Índices nas colunas usadas para filtrar por dono: deixam as buscas rápidas
  -- mesmo com muitos usuários
  CREATE INDEX IF NOT EXISTS idx_materias_usuario ON materias (usuario_id);
  CREATE INDEX IF NOT EXISTS idx_avaliacoes_materia ON avaliacoes (materia_id);
  CREATE INDEX IF NOT EXISTS idx_conteudos_materia ON conteudos (materia_id);
  CREATE INDEX IF NOT EXISTS idx_metas_usuario ON metas (usuario_id);
  CREATE INDEX IF NOT EXISTS idx_tarefas_usuario ON tarefas (usuario_id);
  CREATE INDEX IF NOT EXISTS idx_sessoes_usuario_data ON sessoes_estudo (usuario_id, data);
  CREATE INDEX IF NOT EXISTS idx_tokens_usuario ON tokens_email (usuario_id, tipo);
  CREATE INDEX IF NOT EXISTS idx_modulos_curso ON modulos (curso_id);
  CREATE INDEX IF NOT EXISTS idx_aulas_modulo ON aulas (modulo_id);
  CREATE INDEX IF NOT EXISTS idx_aulas_concluidas_aula ON aulas_concluidas (aula_id);
`);

export default db;
