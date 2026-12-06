import jwt from 'jsonwebtoken';
import db from '../database.js';

// Middleware de autenticação: roda ANTES das rotas protegidas.
// O cliente precisa enviar o cabeçalho:  Authorization: Bearer <token>
export async function autenticar(req, res, next) {
  const cabecalho = req.headers.authorization ?? '';
  const [tipo, token] = cabecalho.split(' ');

  if (tipo !== 'Bearer' || !token) {
    return res.status(401).json({ erro: 'Faça login para continuar.' });
  }

  let dados;
  try {
    // verify confere a assinatura e a validade. Se o token foi alterado
    // ou expirou, ele lança um erro e caímos no catch.
    dados = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ erro: 'Sessão inválida ou expirada. Faça login novamente.' });
  }

  // Confere a VERSÃO do token: ela muda quando a senha é trocada.
  // Assim, quem estava logado com a senha antiga (num celular perdido, por exemplo)
  // é desconectado na hora, mesmo que o token ainda não tenha vencido.
  const usuario = await db.um('SELECT papel, versao_token FROM usuarios WHERE id = ?', [dados.id]);
  if (!usuario || usuario.versao_token !== (dados.v ?? 0)) {
    return res.status(401).json({ erro: 'Sessão encerrada. Faça login novamente.' });
  }

  req.usuario = { id: dados.id, papel: usuario.papel };
  next(); // tudo certo: segue para a rota
}

// Usado DEPOIS do autenticar, nas rotas do administrador.
// 401 = não sei quem você é; 403 = sei quem você é, mas você não pode fazer isso.
export function exigirAdmin(req, res, next) {
  if (req.usuario?.papel !== 'admin') {
    return res.status(403).json({ erro: 'Apenas administradores podem fazer isso.' });
  }
  next();
}
