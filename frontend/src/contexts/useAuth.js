import { createContext, useContext } from 'react';

// CONTEXTO: uma "caixa" de dados que qualquer componente pode abrir com useAuth(),
// sem precisar passar o usuário de componente em componente (props).
// O conteúdo da caixa é preenchido pelo AuthProvider (AuthContext.jsx).
export const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}
