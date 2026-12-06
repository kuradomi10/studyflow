import { Navigate } from 'react-router';
import { useAuth } from '../contexts/useAuth.js';

function Carregando() {
  return <p className="carregando">Carregando…</p>;
}

// Só deixa ver a página quem está logado; os outros vão para o login.
// (Isso melhora a experiência, mas a SEGURANÇA de verdade está na API,
// que recusa qualquer pedido sem token válido.)
export function RotaProtegida({ children }) {
  const { usuario, carregando } = useAuth();
  if (carregando) return <Carregando />;
  if (!usuario) return <Navigate to="/login" replace />;
  return children;
}

// Login e cadastro: quem JÁ está logado vai direto para o painel.
export function RotaPublica({ children }) {
  const { usuario, carregando } = useAuth();
  if (carregando) return <Carregando />;
  if (usuario) return <Navigate to="/" replace />;
  return children;
}

// Páginas do administrador: quem não é admin volta para o painel.
// De novo, isso só esconde a tela; quem barra de verdade é a API (403).
export function RotaAdmin({ children }) {
  const { usuario } = useAuth();
  if (usuario?.papel !== 'admin') return <Navigate to="/" replace />;
  return children;
}
