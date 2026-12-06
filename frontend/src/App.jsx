import { BrowserRouter, Routes, Route, Navigate } from 'react-router';
import { AuthProvider } from './contexts/AuthContext.jsx';
import { RotaProtegida, RotaPublica } from './components/Rotas.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Cadastro from './pages/Cadastro.jsx';
import Painel from './pages/Painel.jsx';
import Materias from './pages/Materias.jsx';
import MateriaDetalhe from './pages/MateriaDetalhe.jsx';
import Tarefas from './pages/Tarefas.jsx';
import Estudo from './pages/Estudo.jsx';
import Metas from './pages/Metas.jsx';
import Calendario from './pages/Calendario.jsx';

// ROTEAMENTO: cada endereço (URL) mostra uma página diferente,
// sem recarregar o site (isso é uma SPA: Single Page Application).
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<RotaPublica><Login /></RotaPublica>} />
          <Route path="/cadastro" element={<RotaPublica><Cadastro /></RotaPublica>} />

          {/* Rotas ANINHADAS: todas usam o mesmo Layout (menu no topo),
              e a página de cada uma aparece no lugar do <Outlet /> */}
          <Route element={<RotaProtegida><Layout /></RotaProtegida>}>
            <Route path="/" element={<Painel />} />
            <Route path="/materias" element={<Materias />} />
            <Route path="/materias/:id" element={<MateriaDetalhe />} />
            <Route path="/tarefas" element={<Tarefas />} />
            <Route path="/estudo" element={<Estudo />} />
            <Route path="/metas" element={<Metas />} />
            <Route path="/calendario" element={<Calendario />} />
          </Route>

          {/* Qualquer outro endereço volta para o início */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
