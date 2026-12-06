import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../contexts/useAuth.js';
import { chamarApi } from '../services/api.js';
import PaginaAuth from '../components/PaginaAuth.jsx';

// Página aberta pelo link do e-mail: /confirmar-email?token=...
export default function ConfirmarEmail() {
  const [parametros] = useSearchParams();
  const token = parametros.get('token');
  const { iniciarSessao } = useAuth();
  const navegar = useNavigate();
  const [erro, setErro] = useState(token ? '' : 'O link está incompleto. Copie o endereço inteiro do e-mail.');
  const [confirmado, setConfirmado] = useState(false);

  // O link só pode ser usado UMA vez. No desenvolvimento, o React (StrictMode)
  // roda os efeitos duas vezes de propósito; o useRef lembra que já enviamos.
  const jaEnviou = useRef(false);

  useEffect(() => {
    if (!token || jaEnviou.current) return;
    jaEnviou.current = true;

    chamarApi('/auth/confirmar-email', { metodo: 'POST', corpo: { token } })
      .then((login) => {
        setConfirmado(true);
        iniciarSessao(login);
        // Mostra a mensagem por um instante e vai para o painel
        setTimeout(() => navegar('/', { replace: true }), 1500);
      })
      .catch((e) => setErro(e.message));
  }, [token, iniciarSessao, navegar]);

  return (
    <PaginaAuth subtitulo="Confirmação de e-mail">
      {!erro && !confirmado && <p className="sec">Confirmando…</p>}
      {confirmado && (
        <p className="aviso-sucesso" role="status">
          ✓ E-mail confirmado! Entrando na sua conta…
        </p>
      )}
      {erro && (
        <>
          <p className="erro" role="alert">
            {erro}
          </p>
          <p className="troca">
            <Link to="/login">Ir para o login</Link>
          </p>
        </>
      )}
    </PaginaAuth>
  );
}
