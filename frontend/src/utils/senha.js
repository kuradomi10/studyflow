// A mesma regra de senha da API (backend/src/routes/auth.js).
// No front ela serve só para avisar mais rápido: quem decide é a API.
export const REGRA_SENHA = 'De 8 a 72 caracteres, com pelo menos uma letra e um número.';

export function senhaEhForte(senha) {
  return (
    senha.length >= 8 &&
    new TextEncoder().encode(senha).length <= 72 &&
    /\p{L}/u.test(senha) &&
    /\d/.test(senha)
  );
}
