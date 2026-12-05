import { BrowserRouter, Routes, Route, Navigate } from 'react-router';
import { AuthProvider } from './contexts/AuthContext.jsx';
import { RotaProtegida, RotaPublica } from './components/Rotas.jsx';
import Login from './pages/Login.jsx';
import Cadastro from './pages/Cadastro.jsx';
import Painel from './pages/Painel.jsx';

// ROTEAMENTO: cada endereço (URL) mostra uma página diferente,
// sem recarregar o site (isso é uma SPA: Single Page Application).
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<RotaPublica><Login /></RotaPublica>} />
          <Route path="/cadastro" element={<RotaPublica><Cadastro /></RotaPublica>} />
          <Route path="/" element={<RotaProtegida><Painel /></RotaProtegida>} />
          {/* Qualquer outro endereço volta para o início */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
