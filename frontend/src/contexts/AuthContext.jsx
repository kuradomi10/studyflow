import { useEffect, useState } from 'react';
import { AuthContext } from './useAuth.js';
import {
  chamarApi,
  lerToken,
  salvarToken,
  apagarToken,
  EVENTO_SESSAO_EXPIRADA,
} from '../services/api.js';

// Guarda quem está logado e oferece entrar, cadastrar e sair para o app inteiro.
export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  // Só começa "carregando" se já existe um token salvo: nesse caso
  // precisamos perguntar à API de quem ele é antes de decidir qual tela mostrar.
  const [carregando, setCarregando] = useState(() => Boolean(lerToken()));

  // useEffect com [] roda UMA vez, quando o app abre
  useEffect(() => {
    if (!lerToken()) return;
    chamarApi('/auth/eu')
      .then(setUsuario)
      .catch(() => apagarToken()) // token vencido ou inválido: descarta
      .finally(() => setCarregando(false));
  }, []);

  // Se qualquer pedido descobrir que a sessão venceu, desloga na hora
  useEffect(() => {
    const aoExpirar = () => setUsuario(null);
    window.addEventListener(EVENTO_SESSAO_EXPIRADA, aoExpirar);
    return () => window.removeEventListener(EVENTO_SESSAO_EXPIRADA, aoExpirar); // "limpeza" ao desmontar
  }, []);

  async function entrar(email, senha) {
    const resposta = await chamarApi('/auth/login', { metodo: 'POST', corpo: { email, senha } });
    salvarToken(resposta.token);
    setUsuario(resposta.usuario);
  }

  async function cadastrar(nome, email, senha) {
    await chamarApi('/auth/cadastro', { metodo: 'POST', corpo: { nome, email, senha } });
    await entrar(email, senha); // já entra direto depois de criar a conta
  }

  function sair() {
    apagarToken();
    setUsuario(null);
  }

  return (
    <AuthContext value={{ usuario, carregando, entrar, cadastrar, sair }}>
      {children}
    </AuthContext>
  );
}
