import { useState } from 'react';
import { Link } from 'react-router';
import { chamarApi } from '../services/api.js';
import PaginaAuth from '../components/PaginaAuth.jsx';

export default function EsqueciSenha() {
  const [email, setEmail] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function aoEnviar(evento) {
    evento.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      // A resposta é a mesma exista ou não a conta (ninguém descobre quem é cadastrado)
      const resposta = await chamarApi('/auth/esqueci-senha', { metodo: 'POST', corpo: { email } });
      setMensagem(resposta.mensagem);
    } catch (e) {
      setErro(e.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <PaginaAuth subtitulo="Esqueceu a senha? Vamos enviar um link para criar outra." aoEnviar={aoEnviar}>
      {mensagem ? (
        <p className="aviso-sucesso" role="status">
          {mensagem} O link vale por 1 hora. Confira também o spam.
        </p>
      ) : (
        <>
          <label>
            E-mail da sua conta
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </label>
          {erro && (
            <p className="erro" role="alert">
              {erro}
            </p>
          )}
          <button type="submit" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Enviar link'}
          </button>
        </>
      )}
      <p className="troca">
        Lembrou? <Link to="/login">Voltar para o login</Link>
      </p>
    </PaginaAuth>
  );
}
