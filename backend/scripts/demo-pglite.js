// Demonstração: um PostgreSQL de verdade rodando DENTRO do Node, sem instalar nada.
// Uso:  npm run demo-banco
//
// Parte 1 cria um banco novo na memória.
// Parte 2 abre uma CÓPIA dos dados do StudyFlow (backend/dados), para não
// atrapalhar a API, que pode estar usando a pasta original nesse momento.
import { PGlite } from '@electric-sql/pglite';
import { cpSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const titulo = (texto) => console.log(`\n\x1b[1;35m━━ ${texto} ━━\x1b[0m`);
const nota = (texto) => console.log(`\x1b[2m${texto}\x1b[0m`);

// ---------------------------------------------------------------------------
titulo('1. Ligando um PostgreSQL dentro deste processo do Node');
let inicio = performance.now();
const db = new PGlite(); // sem caminho = banco na memória
await db.waitReady;
nota(`Pronto em ${Math.round(performance.now() - inicio)} ms. Nenhum servidor, nenhuma porta, nenhuma instalação.`);

const { rows: versao } = await db.query('SELECT version()');
console.log(versao[0].version);

// ---------------------------------------------------------------------------
titulo('2. É Postgres de verdade: recursos que o SQLite não tem');

await db.exec(`
  CREATE TABLE provas (
    id    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome  TEXT NOT NULL,
    data  DATE NOT NULL,
    feita BOOLEAN NOT NULL DEFAULT false
  );
  INSERT INTO provas (nome, data) VALUES
    ('ENEM 2027',     '2027-11-07'),
    ('Fuvest 1ª fase', '2027-11-22'),
    ('Unicamp',        '2027-10-17');
`);

nota('Conta de datas direto no SQL (DATE - DATE = dias):');
const { rows: contagem } = await db.query(`
  SELECT nome, to_char(data, 'DD/MM/YYYY') AS data, data - CURRENT_DATE AS dias_restantes
  FROM provas ORDER BY data
`);
console.table(contagem);

nota('generate_series: gera uma linha por dia (útil para gráficos sem "buracos"):');
const { rows: semana } = await db.query(`
  SELECT to_char(dia, 'DD/MM') AS dia, to_char(dia, 'TMDy') AS semana
  FROM generate_series(CURRENT_DATE - 6, CURRENT_DATE, interval '1 day') AS dia
`);
console.log(semana.map((d) => d.dia).join('  '));

nota('O banco recusa datas impossíveis sozinho:');
try {
  await db.query(`INSERT INTO provas (nome, data) VALUES ('Errada', '2027-02-30')`);
} catch (erro) {
  console.log(`  ✗ ${erro.message}`);
}
await db.close();

// ---------------------------------------------------------------------------
titulo('3. Abrindo os dados do StudyFlow (backend/dados)');
const pastaOriginal = path.join(import.meta.dirname, '..', 'dados');
if (!existsSync(pastaOriginal)) {
  console.log('A pasta backend/dados ainda não existe. Rode a API uma vez (npm run dev) e tente de novo.');
  process.exit(0);
}

const copia = mkdtempSync(path.join(tmpdir(), 'studyflow-demo-'));
cpSync(pastaOriginal, copia, { recursive: true });
nota('A pasta "dados" é um diretório de dados do PostgreSQL de verdade (o mesmo formato de um servidor):');
console.log('  ' + ['PG_VERSION', 'base/', 'global/', 'pg_wal/', '...'].join('  '));

inicio = performance.now();
const studyflow = new PGlite(copia);
await studyflow.waitReady;
nota(`Aberto em ${Math.round(performance.now() - inicio)} ms.`);

nota('\nTabelas e quantas linhas cada uma tem:');
const tabelas = ['usuarios', 'materias', 'avaliacoes', 'conteudos', 'metas', 'tarefas', 'sessoes_estudo'];
const contagens = [];
for (const tabela of tabelas) {
  const { rows } = await studyflow.query(`SELECT COUNT(*)::int AS linhas FROM ${tabela}`);
  contagens.push({ tabela, linhas: rows[0].linhas });
}
console.table(contagens);

nota('A mesma consulta da tela de Matérias (média ponderada por matéria), só da Ana de teste:');
const { rows: desempenho } = await studyflow.query(
  `SELECT m.nome AS materia,
          COUNT(a.id)::int AS avaliacoes,
          ROUND((SUM(a.valor_obtido * 100 / a.valor_maximo * a.peso) / SUM(a.peso))::numeric, 1)::float AS media
   FROM materias m
   JOIN usuarios u ON u.id = m.usuario_id
   LEFT JOIN avaliacoes a ON a.materia_id = m.id
   WHERE u.email = $1
   GROUP BY m.id
   ORDER BY m.nome`,
  ['ana@teste.com'],
);
console.table(desempenho);

nota('EXPLAIN: o Postgres mostra COMO vai executar a consulta (aqui ele usa o índice que criamos):');
await studyflow.exec('SET enable_seqscan = off'); // força o uso do índice nesta tabela pequena, só para mostrar
const { rows: plano } = await studyflow.query(
  'EXPLAIN SELECT * FROM sessoes_estudo WHERE usuario_id = 1 AND data >= CURRENT_DATE - 6',
);
plano.forEach((linha) => console.log('  ' + linha['QUERY PLAN']));

await studyflow.close();
rmSync(copia, { recursive: true, force: true });

titulo('Resumo');
console.log(`O PGlite é o código-fonte do PostgreSQL compilado para WebAssembly.
• No desenvolvimento e nos testes: roda dentro do Node, guarda os dados numa pasta.
• Em produção: a API troca para um servidor PostgreSQL de verdade (Neon),
  só mudando a variável DATABASE_URL — o SQL é exatamente o mesmo.`);
