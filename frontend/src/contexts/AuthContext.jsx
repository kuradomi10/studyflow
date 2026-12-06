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

  // Guarda o login recebido da API (no login normal ou ao confirmar o e-mail)
  function iniciarSessao({ token, usuario: dadosDoUsuario }) {
    salvarToken(token);
    setUsuario(dadosDoUsuario);
  }

  async function entrar(email, senha) {
    iniciarSessao(await chamarApi('/auth/login', { metodo: 'POST', corpo: { email, senha } }));
  }

  // Cria a conta. Se o site exigir confirmação por e-mail, NÃO entra ainda:
  // devolve a resposta para a tela mostrar "confira seu e-mail".
  async function cadastrar(nome, email, senha) {
    const conta = await chamarApi('/auth/cadastro', { metodo: 'POST', corpo: { nome, email, senha } });
    if (!conta.precisa_confirmar) await entrar(email, senha);
    return conta;
  }

  function sair() {
    apagarToken();
    setUsuario(null);
  }

  return (
    <AuthContext value={{ usuario, carregando, entrar, cadastrar, sair, iniciarSessao }}>
      {children}
    </AuthContext>
  );
}
