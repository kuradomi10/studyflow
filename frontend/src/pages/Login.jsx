import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../contexts/useAuth.js';

export default function Login() {
  const { entrar } = useAuth();
  const navegar = useNavigate();

  // ESTADO: cada campo do formulário é guardado pelo React.
  // Quando o estado muda, o React redesenha a tela sozinho.
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function aoEnviar(evento) {
    evento.preventDefault(); // impede o navegador de recarregar a página
    setErro('');
    setEnviando(true);
    try {
      await entrar(email, senha);
      navegar('/');
    } catch (e) {
      setErro(e.message); // a mensagem amigável que veio da API
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="pagina-auth">
      <form className="cartao-auth" onSubmit={aoEnviar}>
        <div className="marca">
          <img src="/favicon.svg" alt="" width="40" height="40" />
          <h1>StudyFlow</h1>
        </div>
        <p className="subtitulo">Entre para organizar seus estudos</p>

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
        </label>

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        <button type="submit" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>

        <p className="troca">
          Ainda não tem conta? <Link to="/cadastro">Criar conta</Link>
        </p>
      </form>
    </main>
  );
}
