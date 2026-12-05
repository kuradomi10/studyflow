import jwt from 'jsonwebtoken';

// Middleware de autenticação: roda ANTES das rotas protegidas.
// O cliente precisa enviar o cabeçalho:  Authorization: Bearer <token>
export function autenticar(req, res, next) {
  const cabecalho = req.headers.authorization ?? '';
  const [tipo, token] = cabecalho.split(' ');

  if (tipo !== 'Bearer' || !token) {
    return res.status(401).json({ erro: 'Faça login para continuar.' });
  }

  try {
    // verify confere a assinatura e a validade. Se o token foi alterado
    // ou expirou, ele lança um erro e caímos no catch.
    const dados = jwt.verify(token, process.env.JWT_SECRET);
    req.usuario = { id: dados.id, papel: dados.papel };
    next(); // tudo certo: segue para a rota
  } catch {
    return res.status(401).json({ erro: 'Sessão inválida ou expirada. Faça login novamente.' });
  }
}
