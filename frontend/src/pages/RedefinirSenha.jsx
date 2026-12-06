import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { chamarApi } from '../services/api.js';
import { REGRA_SENHA, senhaEhForte } from '../utils/senha.js';
import PaginaAuth from '../components/PaginaAuth.jsx';

// Página aberta pelo link do e-mail: /redefinir-senha?token=...
export default function RedefinirSenha() {
  const [parametros] = useSearchParams();
  const token = parametros.get('token');
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState(token ? '' : 'O link está incompleto. Copie o endereço inteiro do e-mail.');
  const [concluido, setConcluido] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function aoEnviar(evento) {
    evento.preventDefault();
    setErro('');
    if (!senhaEhForte(senha)) return setErro(`Senha fraca. ${REGRA_SENHA}`);
    if (senha !== confirmacao) return setErro('As senhas não são iguais.');

    setEnviando(true);
    try {
      const resposta = await chamarApi('/auth/redefinir-senha', { metodo: 'POST', corpo: { token, senha } });
      setConcluido(resposta.mensagem);
    } catch (e) {
      setErro(e.message);
    } finally {
      setEnviando(false);
    }
  }

  if (concluido) {
    return (
      <PaginaAuth subtitulo="Senha alterada">
        <p className="aviso-sucesso" role="status">
          ✓ {concluido}
        </p>
        <p className="sec pequeno">Por segurança, encerramos as sessões que estavam abertas em outros aparelhos.</p>
        <Link to="/login" className="botao">
          Entrar
        </Link>
      </PaginaAuth>
    );
  }

  return (
    <PaginaAuth subtitulo="Crie uma senha nova" aoEnviar={aoEnviar}>
      <label>
        Nova senha
        <input
          type="password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          autoComplete="new-password"
          minLength={8}
          required
        />
        <small className={senha && senhaEhForte(senha) ? 'ok' : ''}>
          {senha && senhaEhForte(senha) ? '✓ Senha forte' : REGRA_SENHA}
        </small>
      </label>
      <label>
        Confirme a nova senha
        <input
          type="password"
          value={confirmacao}
          onChange={(e) => setConfirmacao(e.target.value)}
          autoComplete="new-password"
          required
        />
      </label>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <button type="submit" disabled={enviando || !token}>
        {enviando ? 'Salvando…' : 'Salvar senha nova'}
      </button>
      <p className="troca">
        <Link to="/esqueci-senha">Pedir outro link</Link>
      </p>
    </PaginaAuth>
  );
}
