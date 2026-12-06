import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../contexts/useAuth.js';
import { chamarApi } from '../services/api.js';
import { REGRA_SENHA, senhaEhForte } from '../utils/senha.js';
import PaginaAuth from '../components/PaginaAuth.jsx';

export default function Cadastro() {
  const { cadastrar } = useAuth();
  const navegar = useNavigate();

  // Um objeto só para todos os campos, em vez de um useState por campo
  const [campos, setCampos] = useState({ nome: '', email: '', senha: '', confirmacao: '' });
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [contaCriada, setContaCriada] = useState(null); // preenchido quando falta confirmar o e-mail
  const [aviso, setAviso] = useState('');

  // Atualiza só o campo que mudou, mantendo os outros (...campos)
  function aoDigitar(evento) {
    const { name, value } = evento.target;
    setCampos({ ...campos, [name]: value });
  }

  async function aoEnviar(evento) {
    evento.preventDefault();
    setErro('');

    // Validação no front: só para avisar o aluno MAIS RÁPIDO.
    // A API valida tudo de novo, porque o front pode ser burlado.
    if (!senhaEhForte(campos.senha)) {
      setErro(`Senha fraca. ${REGRA_SENHA}`);
      return;
    }
    if (campos.senha !== campos.confirmacao) {
      setErro('As senhas não são iguais.');
      return;
    }

    setEnviando(true);
    try {
      const conta = await cadastrar(campos.nome, campos.email, campos.senha);
      if (conta.precisa_confirmar) setContaCriada(conta);
      else navegar('/');
    } catch (e) {
      setErro(e.message);
    } finally {
      setEnviando(false);
    }
  }

  async function reenviar() {
    try {
      const resposta = await chamarApi('/auth/reenviar-confirmacao', {
        metodo: 'POST',
        corpo: { email: contaCriada.email },
      });
      setAviso(resposta.mensagem);
    } catch (e) {
      setAviso(e.message);
    }
  }

  // Depois de criar a conta: pede para o aluno abrir o e-mail
  if (contaCriada) {
    return (
      <PaginaAuth subtitulo="Falta só confirmar seu e-mail">
        <div className="icone-grande" aria-hidden="true">
          📬
        </div>
        <p>
          {contaCriada.email_enviado ? 'Enviamos um link de confirmação para ' : 'Não conseguimos enviar o e-mail para '}
          <strong>{contaCriada.email}</strong>.
        </p>
        <p className="sec pequeno">
          {contaCriada.email_enviado
            ? 'Abra a mensagem e clique em "Confirmar meu e-mail". O link vale por 24 horas. Não chegou? Confira o spam.'
            : 'Tente reenviar daqui a pouco.'}
        </p>
        {aviso && (
          <p className="aviso-sucesso" role="status">
            {aviso}
          </p>
        )}
        <button type="button" className="secundario" onClick={reenviar}>
          Reenviar e-mail
        </button>
        <p className="troca">
          Já confirmou? <Link to="/login">Entrar</Link>
        </p>
      </PaginaAuth>
    );
  }

  return (
    <PaginaAuth subtitulo="Crie sua conta gratuita" aoEnviar={aoEnviar}>
      <label>
        Nome
        <input name="nome" value={campos.nome} onChange={aoDigitar} autoComplete="name" maxLength={100} required />
      </label>

      <label>
        E-mail
        <input name="email" type="email" value={campos.email} onChange={aoDigitar} autoComplete="email" required />
        <small>Vamos enviar um link para confirmar que o e-mail é seu.</small>
      </label>

      <label>
        Senha
        <input
          name="senha"
          type="password"
          value={campos.senha}
          onChange={aoDigitar}
          autoComplete="new-password"
          minLength={8}
          required
        />
        <small className={campos.senha && senhaEhForte(campos.senha) ? 'ok' : ''}>
          {campos.senha && senhaEhForte(campos.senha) ? '✓ Senha forte' : REGRA_SENHA}
        </small>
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
    </PaginaAuth>
  );
}
