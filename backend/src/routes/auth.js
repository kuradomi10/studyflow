import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import db from '../database.js';
import { autenticar } from '../middlewares/autenticar.js';

const router = Router();

// Limite de tentativas: no máximo 20 cadastros/logins a cada 15 minutos por endereço IP.
// Atrapalha quem tenta adivinhar senhas testando milhares de combinações.
// (Desligado nos testes, que fazem muitos logins seguidos de propósito.)
const limiteDeTentativas = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skip: () => process.env.NODE_ENV === 'test',
  message: { erro: 'Muitas tentativas. Espere alguns minutos e tente de novo.' },
});

const TAMANHO_MINIMO_SENHA = 8;

// Verificação simples de formato: algo@algo.algo, sem espaços
function emailEhValido(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Nunca devolvemos senha_hash para o cliente
function usuarioPublico(usuario) {
  return { id: usuario.id, nome: usuario.nome, email: usuario.email, papel: usuario.papel };
}

// POST /auth/cadastro  { nome, email, senha }
router.post('/cadastro', limiteDeTentativas, async (req, res) => {
  const nome = req.body?.nome;
  const email = req.body?.email?.trim().toLowerCase();
  const senha = req.body?.senha;

  if (typeof nome !== 'string' || nome.trim() === '') {
    return res.status(400).json({ erro: 'O nome é obrigatório.' });
  }
  if (!emailEhValido(email)) {
    return res.status(400).json({ erro: 'Informe um e-mail válido.' });
  }
  if (typeof senha !== 'string' || senha.length < TAMANHO_MINIMO_SENHA) {
    return res.status(400).json({ erro: `A senha precisa ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.` });
  }

  const jaExiste = await db.um('SELECT id FROM usuarios WHERE email = ?', [email]);
  if (jaExiste) {
    return res.status(409).json({ erro: 'Este e-mail já está cadastrado.' });
  }

  // hash: transforma a senha num texto embaralhado que não pode ser revertido.
  // O 10 é o "custo": quanto maior, mais lento (e mais difícil de quebrar).
  const senhaHash = await bcrypt.hash(senha, 10);

  // RETURNING: o Postgres devolve a linha criada, sem precisar de outra consulta
  const usuario = await db.um(
    'INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?) RETURNING *',
    [nome.trim(), email, senhaHash],
  );
  res.status(201).json(usuarioPublico(usuario));
});

// POST /auth/login  { email, senha }  →  { token, usuario }
router.post('/login', limiteDeTentativas, async (req, res) => {
  const email = req.body?.email?.trim().toLowerCase();
  const senha = req.body?.senha;

  const usuario = await db.um('SELECT * FROM usuarios WHERE email = ?', [email ?? '']);

  // A mesma mensagem para "e-mail não existe" e "senha errada":
  // assim um atacante não descobre quais e-mails estão cadastrados.
  if (!usuario || typeof senha !== 'string' || !(await bcrypt.compare(senha, usuario.senha_hash))) {
    return res.status(401).json({ erro: 'E-mail ou senha inválidos.' });
  }

  // O token leva o id e o papel do usuário, assinado com o segredo do .env.
  // Ele vale por 1 dia; depois disso, é preciso fazer login de novo.
  const token = jwt.sign({ id: usuario.id, papel: usuario.papel }, process.env.JWT_SECRET, {
    expiresIn: '1d',
  });

  res.json({ token, usuario: usuarioPublico(usuario) });
});

// GET /auth/eu  →  dados do usuário logado (rota protegida)
router.get('/eu', autenticar, async (req, res) => {
  const usuario = await db.um('SELECT * FROM usuarios WHERE id = ?', [req.usuario.id]);
  if (!usuario) {
    return res.status(401).json({ erro: 'Usuário não encontrado.' });
  }
  res.json(usuarioPublico(usuario));
});

export default router;
