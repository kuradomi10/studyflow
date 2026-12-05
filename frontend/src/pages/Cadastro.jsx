import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../contexts/useAuth.js';

const TAMANHO_MINIMO_SENHA = 8;

export default function Cadastro() {
  const { cadastrar } = useAuth();
  const navegar = useNavigate();

  // Um objeto só para todos os campos, em vez de um useState por campo
  const [campos, setCampos] = useState({ nome: '', email: '', senha: '', confirmacao: '' });
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  // Atualiza só o campo que mudou, mantendo os outros (...campos)
  function aoDigitar(evento) {
    const { name, value } = evento.target;
    setCampos({ ...campos, [name]: value });
  }

  async function aoEnviar(evento) {
    evento.preventDefault();
    setErro('');

    // Validação no front: só para avisar o aluno MAIS RÁPIDO.
    // A API valida tudo de novo, porque o front pode ser burlado (lembra da questão 1?).
    if (campos.senha !== campos.confirmacao) {
      setErro('As senhas não são iguais.');
      return;
    }

    setEnviando(true);
    try {
      await cadastrar(campos.nome, campos.email, campos.senha);
      navegar('/');
    } catch (e) {
      setErro(e.message);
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
        <p className="subtitulo">Crie sua conta gratuita</p>

        <label>
          Nome
          <input name="nome" value={campos.nome} onChange={aoDigitar} autoComplete="name" required />
        </label>

        <label>
          E-mail
          <input
            name="email"
            type="email"
            value={campos.email}
            onChange={aoDigitar}
            autoComplete="email"
            required
          />
        </label>

        <label>
          Senha
          <input
            name="senha"
            type="password"
            value={campos.senha}
            onChange={aoDigitar}
            autoComplete="new-password"
            minLength={TAMANHO_MINIMO_SENHA}
            required
          />
          <small>Pelo menos {TAMANHO_MINIMO_SENHA} caracteres</small>
        </label>

        <label>
          Confirme a senha
          <input
            name="confirmacao"
            type="password"
            value={campos.confirmacao}
            onChange={aoDigitar}
            autoComplete="new-password"
            required
          />
        </label>

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        <button type="submit" disabled={enviando}>
          {enviando ? 'Criando conta…' : 'Criar conta'}
        </button>

        <p className="troca">
          Já tem conta? <Link to="/login">Entrar</Link>
        </p>
      </form>
    </main>
  );
}
