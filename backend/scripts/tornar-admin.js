// Transforma uma conta já existente em ADMINISTRADOR (ou volta para aluno).
//   npm run tornar-admin -- email@exemplo.com
//   npm run tornar-admin -- email@exemplo.com --remover
//
// Não existe tela nem rota para isso de propósito: se existisse, um atacante
// poderia tentar usá-la para se promover. Só quem tem acesso ao banco consegue.
// Usa o mesmo banco da API: o PGlite local, ou o da DATABASE_URL do .env.
import db from '../src/database.js';

const email = process.argv[2]?.trim().toLowerCase();
const remover = process.argv.includes('--remover');

if (!email || !email.includes('@')) {
  console.log('Uso: npm run tornar-admin -- email@exemplo.com [--remover]');
  process.exit(1);
}

const papel = remover ? 'aluno' : 'admin';
const usuario = await db.um('UPDATE usuarios SET papel = ? WHERE email = ? RETURNING nome, email, papel', [
  papel,
  email,
]);

if (!usuario) {
  console.log(`Nenhuma conta com o e-mail ${email}. Crie a conta no site primeiro.`);
  process.exit(1);
}

console.log(`${usuario.nome} (${usuario.email}) agora é: ${usuario.papel}`);
process.exit(0);
