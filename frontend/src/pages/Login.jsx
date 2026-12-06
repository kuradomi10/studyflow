import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../contexts/useAuth.js';
import { chamarApi } from '../services/api.js';
import PaginaAuth from '../components/PaginaAuth.jsx';

export default function Login() {
  const { entrar } = useAuth();
  const navegar = useNavigate();

  // ESTADO: cada campo do formulário é guardado pelo React.
  // Quando o estado muda, o React redesenha a tela sozinho.
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [faltaConfirmar, setFaltaConfirmar] = useState(false);
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function aoEnviar(evento) {
    evento.preventDefault(); // impede o navegador de recarregar a página
    setErro('');
    setAviso('');
    setFaltaConfirmar(false);
    setEnviando(true);
    try {
      await entrar(email, senha);
      navegar('/');
    } catch (e) {
      setErro(e.message); // a mensagem amigável que veio da API
      setFaltaConfirmar(e.codigo === 'EMAIL_NAO_CONFIRMADO');
    } finally {
      setEnviando(false);
    }
  }

  async function reenviar() {
    try {
      const resposta = await chamarApi('/auth/reenviar-confirmacao', { metodo: 'POST', corpo: { email } });
      setErro('');
      setFaltaConfirmar(false);
      setAviso(resposta.mensagem);
    } catch (e) {
      setErro(e.message);
    }
  }

  return (
    <PaginaAuth subtitulo="Entre para organizar seus estudos" aoEnviar={aoEnviar}>
      <label>
        E-mail
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
      </label>

      <label>
        Senha
        <input
          type="password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          autoComplete="current-password"
          required
        />
        <Link to="/esqueci-senha" className="link-discreto">
          Esqueci minha senha
        </Link>
      </label>

      {erro && (
        <p className="erro" role="alert">
          {erro}
          {faltaConfirmar && (
            <>
              {' '}
              <button type="button" className="botao-link" onClick={reenviar}>
                Reenviar e-mail de confirmação
              </button>
            </>
          )}
        </p>
      )}
      {aviso && (
        <p className="aviso-sucesso" role="status">
          {aviso}
        </p>
      )}

      <button type="submit" disabled={enviando}>
        {enviando ? 'Entrando…' : 'Entrar'}
      </button>

      <p className="troca">
        Ainda não tem conta? <Link to="/cadastro">Criar conta</Link>
      </p>
    </PaginaAuth>
  );
}
