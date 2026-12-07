import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router';
import { AuthProvider } from './contexts/AuthContext.jsx';
import { RotaProtegida, RotaPublica, RotaAdmin } from './components/Rotas.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Cadastro from './pages/Cadastro.jsx';

// LAZY LOADING: cada página vira um arquivo JavaScript separado, baixado só
// quando o aluno abre aquela página. Assim a primeira visita (tela de login)
// não precisa baixar o código dos gráficos (Recharts), que é grande.
// O <Suspense> que mostra "Carregando…" enquanto isso fica no Layout.
const Painel = lazy(() => import('./pages/Painel.jsx'));
const Materias = lazy(() => import('./pages/Materias.jsx'));
const MateriaDetalhe = lazy(() => import('./pages/MateriaDetalhe.jsx'));
const Tarefas = lazy(() => import('./pages/Tarefas.jsx'));
const Estudo = lazy(() => import('./pages/Estudo.jsx'));
const Metas = lazy(() => import('./pages/Metas.jsx'));
const Calendario = lazy(() => import('./pages/Calendario.jsx'));
const ConfirmarEmail = lazy(() => import('./pages/ConfirmarEmail.jsx'));
const EsqueciSenha = lazy(() => import('./pages/EsqueciSenha.jsx'));
const RedefinirSenha = lazy(() => import('./pages/RedefinirSenha.jsx'));
const Cursos = lazy(() => import('./pages/cursos/Cursos.jsx'));
const Curso = lazy(() => import('./pages/cursos/Curso.jsx'));
const Aula = lazy(() => import('./pages/cursos/Aula.jsx'));
const AdminCursos = lazy(() => import('./pages/admin/AdminCursos.jsx'));
const AdminCurso = lazy(() => import('./pages/admin/AdminCurso.jsx'));

// Páginas lazy fora do Layout precisam do próprio Suspense
const Carregar = ({ children }) => <Suspense fallback={<p className="carregando">Carregando…</p>}>{children}</Suspense>;

// ROTEAMENTO: cada endereço (URL) mostra uma página diferente,
// sem recarregar o site (isso é uma SPA: Single Page Application).
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<RotaPublica><Login /></RotaPublica>} />
          <Route path="/cadastro" element={<RotaPublica><Cadastro /></RotaPublica>} />
          <Route path="/esqueci-senha" element={<RotaPublica><Carregar><EsqueciSenha /></Carregar></RotaPublica>} />
          {/* Abertas pelos links do e-mail: funcionam logado ou não */}
          <Route path="/confirmar-email" element={<Carregar><ConfirmarEmail /></Carregar>} />
          <Route path="/redefinir-senha" element={<Carregar><RedefinirSenha /></Carregar>} />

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
            <Route path="/cursos" element={<Cursos />} />
            <Route path="/cursos/:id" element={<Curso />} />
            <Route path="/aulas/:id" element={<Aula />} />
            <Route path="/admin/cursos" element={<RotaAdmin><AdminCursos /></RotaAdmin>} />
            <Route path="/admin/cursos/:id" element={<RotaAdmin><AdminCurso /></RotaAdmin>} />
          </Route>

          {/* Qualquer outro endereço volta para o início */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
