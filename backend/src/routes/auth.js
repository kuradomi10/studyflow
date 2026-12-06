import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import db from '../database.js';
import { autenticar } from '../middlewares/autenticar.js';
import { gerarToken, hashDoToken } from '../utils/tokens.js';
import { emailAtivo, enviarConfirmacao, enviarRedefinicao, enviarAvisoSenhaAlterada } from '../servicos/email.js';

const router = Router();

const TOKEN_CONFIRMACAO_HORAS = 24;
const TOKEN_REDEFINICAO_HORAS = 1;
const ESPERA_ENTRE_EMAILS_SEGUNDOS = 60;

// Limites de tentativas por endereço IP (desligados nos testes, que fazem muitos pedidos seguidos).
// - login/cadastro: atrapalha quem tenta adivinhar senhas testando milhares de combinações
// - e-mails: impede que alguém use o site para lotar a caixa de entrada de outra pessoa
const naoLimitarNosTestes = () => process.env.NODE_ENV === 'test';
const limiteDeTentativas = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skip: naoLimitarNosTestes,
  message: { erro: 'Muitas tentativas. Espere alguns minutos e tente de novo.' },
});
const limiteDeEmails = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skip: naoLimitarNosTestes,
  message: { erro: 'Muitos pedidos de e-mail. Espere alguns minutos e tente de novo.' },
});

// Verificação simples de formato: algo@algo.algo, sem espaços
function emailEhValido(email) {
  return typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Senha: de 8 a 72 caracteres (o bcrypt ignora o que passa de 72 bytes), com letra e número
const REGRA_SENHA = 'A senha precisa ter de 8 a 72 caracteres, com pelo menos uma letra e um número.';
function senhaEhForte(senha) {
  return (
    typeof senha === 'string' &&
    senha.length >= 8 &&
    Buffer.byteLength(senha) <= 72 &&
    /\p{L}/u.test(senha) && // \p{L} = qualquer letra, inclusive com acento
    /\d/.test(senha)
  );
}

const lerEmail = (corpo) => (typeof corpo?.email === 'string' ? corpo.email.trim().toLowerCase() : '');

// Nunca devolvemos senha_hash nem dados internos para o cliente
function usuarioPublico(usuario) {
  return { id: usuario.id, nome: usuario.nome, email: usuario.email, papel: usuario.papel };
}

// O token de login leva o id, o papel e a VERSÃO (ver middlewares/autenticar.js)
function gerarLogin(usuario) {
  const token = jwt.sign({ id: usuario.id, papel: usuario.papel, v: usuario.versao_token }, process.env.JWT_SECRET, {
    expiresIn: '1d',
  });
  return { token, usuario: usuarioPublico(usuario) };
}

// Cria um token novo de um tipo e invalida os anteriores do mesmo tipo
// (só o link do e-mail mais recente funciona)
async function criarTokenDeEmail(usuarioId, tipo, horas) {
  await db.executar(
    'UPDATE tokens_email SET usado_em = now() WHERE usuario_id = ? AND tipo = ? AND usado_em IS NULL',
    [usuarioId, tipo],
  );
  const { token, hash } = gerarToken();
  await db.executar(
    `INSERT INTO tokens_email (usuario_id, tipo, token_hash, expira_em)
     VALUES (?, ?, ?, now() + make_interval(hours => ?))`,
    [usuarioId, tipo, hash, horas],
  );
  return token;
}

// Usa um token: só funciona se existir, for do tipo certo, não tiver vencido e não tiver sido usado.
// Tudo num UPDATE só: se dois pedidos chegarem juntos com o mesmo link, só UM consegue usá-lo.
async function usarToken(token, tipo) {
  if (typeof token !== 'string' || token.length > 100) return null;
  const linha = await db.um(
    `UPDATE tokens_email SET usado_em = now()
     WHERE token_hash = ? AND tipo = ? AND usado_em IS NULL AND expira_em > now()
     RETURNING usuario_id`,
    [hashDoToken(token), tipo],
  );
  return linha?.usuario_id ?? null;
}

// Diz se já mandamos um e-mail desse tipo há menos de 1 minuto (evita cliques repetidos)
async function enviouAgoraHaPouco(usuarioId, tipo) {
  const recente = await db.um(
    `SELECT 1 FROM tokens_email
     WHERE usuario_id = ? AND tipo = ? AND criado_em > now() - make_interval(secs => ?)`,
    [usuarioId, tipo, ESPERA_ENTRE_EMAILS_SEGUNDOS],
  );
  return Boolean(recente);
}

// Envia o e-mail sem derrubar o pedido se o serviço de e-mail falhar
async function tentarEnviar(envio) {
  try {
    await envio();
    return true;
  } catch (erro) {
    console.error('Falha ao enviar e-mail:', erro.message);
    return false;
  }
}

// POST /auth/cadastro  { nome, email, senha }
// Cria a conta AINDA NÃO CONFIRMADA e envia o e-mail com o link de confirmação.
router.post('/cadastro', limiteDeTentativas, async (req, res) => {
  const nome = typeof req.body?.nome === 'string' ? req.body.nome.trim() : '';
  const email = lerEmail(req.body);
  const senha = req.body?.senha;

  if (nome === '' || nome.length > 100) {
    return res.status(400).json({ erro: 'Informe seu nome (até 100 caracteres).' });
  }
  if (!emailEhValido(email)) {
    return res.status(400).json({ erro: 'Informe um e-mail válido.' });
  }
  if (!senhaEhForte(senha)) {
    return res.status(400).json({ erro: REGRA_SENHA });
  }

  const jaExiste = await db.um('SELECT id FROM usuarios WHERE email = ?', [email]);
  if (jaExiste) {
    return res.status(409).json({ erro: 'Este e-mail já está cadastrado. Entre ou use "Esqueci minha senha".' });
  }

  // hash: transforma a senha num texto embaralhado que não pode ser revertido.
  // O 10 é o "custo": quanto maior, mais lento (e mais difícil de quebrar).
  const senhaHash = await bcrypt.hash(senha, 10);

  // Sem serviço de e-mail configurado (produção sem Brevo), a conta já nasce confirmada
  const usuario = await db.um(
    `INSERT INTO usuarios (nome, email, senha_hash, email_confirmado_em)
     VALUES (?, ?, ?, ${emailAtivo ? 'NULL' : 'now()'}) RETURNING *`,
    [nome, email, senhaHash],
  );

  if (!emailAtivo) {
    return res.status(201).json({ ...usuarioPublico(usuario), precisa_confirmar: false });
  }

  const token = await criarTokenDeEmail(usuario.id, 'confirmacao', TOKEN_CONFIRMACAO_HORAS);
  const emailEnviado = await tentarEnviar(() => enviarConfirmacao({ para: email, nome, token }));

  res.status(201).json({ ...usuarioPublico(usuario), precisa_confirmar: true, email_enviado: emailEnviado });
});

// POST /auth/login  { email, senha }  →  { token, usuario }
router.post('/login', limiteDeTentativas, async (req, res) => {
  const email = lerEmail(req.body);
  const senha = req.body?.senha;

  const usuario = await db.um('SELECT * FROM usuarios WHERE email = ?', [email]);

  // A mesma mensagem para "e-mail não existe" e "senha errada":
  // assim um atacante não descobre quais e-mails estão cadastrados.
  if (!usuario || typeof senha !== 'string' || !(await bcrypt.compare(senha, usuario.senha_hash))) {
    return res.status(401).json({ erro: 'E-mail ou senha inválidos.' });
  }

  // Só avisamos que falta confirmar DEPOIS de conferir a senha (quem sabe a senha é o dono)
  if (!usuario.email_confirmado_em) {
    return res.status(403).json({
      erro: 'Confirme seu e-mail antes de entrar. Procure a mensagem do StudyFlow na sua caixa de entrada (e no spam).',
      codigo: 'EMAIL_NAO_CONFIRMADO',
    });
  }

  res.json(gerarLogin(usuario));
});

// POST /auth/confirmar-email  { token }  →  { token, usuario }  (já entra logado)
//
// É um POST chamado pela página do site, e não um GET direto no link do e-mail:
// alguns programas de e-mail "visitam" os links sozinhos para checar vírus,
// e isso gastaria o link antes do aluno clicar.
router.post('/confirmar-email', limiteDeTentativas, async (req, res) => {
  const usuarioId = await usarToken(req.body?.token, 'confirmacao');
  if (!usuarioId) {
    return res.status(400).json({ erro: 'Este link é inválido, já foi usado ou venceu. Peça um novo na tela de login.' });
  }

  const usuario = await db.um(
    'UPDATE usuarios SET email_confirmado_em = COALESCE(email_confirmado_em, now()) WHERE id = ? RETURNING *',
    [usuarioId],
  );
  res.json(gerarLogin(usuario));
});

// Resposta igual exista ou não a conta: ninguém descobre quais e-mails estão cadastrados
const RESPOSTA_GENERICA = { mensagem: 'Se este e-mail estiver cadastrado, você vai receber uma mensagem em instantes.' };

// POST /auth/reenviar-confirmacao  { email }
router.post('/reenviar-confirmacao', limiteDeEmails, async (req, res) => {
  const usuario = await db.um('SELECT * FROM usuarios WHERE email = ?', [lerEmail(req.body)]);

  if (emailAtivo && usuario && !usuario.email_confirmado_em && !(await enviouAgoraHaPouco(usuario.id, 'confirmacao'))) {
    const token = await criarTokenDeEmail(usuario.id, 'confirmacao', TOKEN_CONFIRMACAO_HORAS);
    await tentarEnviar(() => enviarConfirmacao({ para: usuario.email, nome: usuario.nome, token }));
  }
  res.json(RESPOSTA_GENERICA);
});

// POST /auth/esqueci-senha  { email }
router.post('/esqueci-senha', limiteDeEmails, async (req, res) => {
  if (!emailAtivo) {
    return res.status(503).json({ erro: 'A redefinição de senha por e-mail ainda não está disponível.' });
  }

  const usuario = await db.um('SELECT * FROM usuarios WHERE email = ?', [lerEmail(req.body)]);
  if (usuario && !(await enviouAgoraHaPouco(usuario.id, 'redefinicao'))) {
    const token = await criarTokenDeEmail(usuario.id, 'redefinicao', TOKEN_REDEFINICAO_HORAS);
    await tentarEnviar(() => enviarRedefinicao({ para: usuario.email, nome: usuario.nome, token }));
  }
  res.json(RESPOSTA_GENERICA);
});

// POST /auth/redefinir-senha  { token, senha }
router.post('/redefinir-senha', limiteDeTentativas, async (req, res) => {
  const senha = req.body?.senha;
  // Confere a senha ANTES de gastar o token: se ela for fraca, o link continua valendo
  if (!senhaEhForte(senha)) {
    return res.status(400).json({ erro: REGRA_SENHA });
  }

  const usuarioId = await usarToken(req.body?.token, 'redefinicao');
  if (!usuarioId) {
    return res.status(400).json({ erro: 'Este link é inválido, já foi usado ou venceu. Peça um novo em "Esqueci minha senha".' });
  }

  // versao_token + 1: derruba todos os logins abertos com a senha antiga.
  // Também confirma o e-mail: quem abriu o link provou que é dono dele.
  const usuario = await db.um(
    `UPDATE usuarios
     SET senha_hash = ?, versao_token = versao_token + 1,
         email_confirmado_em = COALESCE(email_confirmado_em, now())
     WHERE id = ? RETURNING *`,
    [await bcrypt.hash(senha, 10), usuarioId],
  );
  await tentarEnviar(() => enviarAvisoSenhaAlterada({ para: usuario.email, nome: usuario.nome }));

  res.json({ mensagem: 'Senha alterada! Agora é só entrar com a senha nova.' });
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
