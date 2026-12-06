import { randomBytes, createHash } from 'node:crypto';

// Token dos links de e-mail (confirmar conta, redefinir senha).
//
// - 32 bytes aleatórios do gerador criptográfico: impossível de adivinhar.
// - No banco guardamos só o HASH SHA-256 do token, nunca o token em si.
//   Assim, mesmo quem conseguisse ler o banco não teria links válidos
//   (é a mesma ideia da senha guardada como hash).
export function gerarToken() {
  const token = randomBytes(32).toString('base64url'); // seguro para usar em URL
  return { token, hash: hashDoToken(token) };
}

export function hashDoToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}
