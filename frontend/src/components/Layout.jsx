import { Suspense } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useAuth } from '../contexts/useAuth.js';

// Estrutura comum a todas as páginas de quem está logado:
// barra do topo com o menu + o conteúdo da página atual (<Outlet />).
export default function Layout() {
  const { usuario, sair } = useAuth();
  // Dentro de uma aula (/aulas/3), o item "Cursos" do menu continua marcado
  const { pathname } = useLocation();
  const emCursos = pathname.startsWith('/aulas/');

  return (
    <div className="app">
      <header className="topo">
        <div className="marca pequena">
          <img src="/favicon.svg" alt="" width="28" height="28" />
          <strong>StudyFlow</strong>
        </div>

        {/* NavLink sabe se é a página atual e recebe a classe "active" */}
        <nav className="menu">
          <NavLink to="/" end>
            Painel
          </NavLink>
          <NavLink to="/materias">Matérias</NavLink>
          <NavLink to="/tarefas">Tarefas</NavLink>
          <NavLink to="/estudo">Estudo</NavLink>
          <NavLink to="/calendario">Calendário</NavLink>
          <NavLink to="/metas">Metas</NavLink>
          <NavLink to="/cursos" className={({ isActive }) => (isActive || emCursos ? 'active' : '')}>
            Cursos
          </NavLink>
          {/* O link só aparece para administradores */}
          {usuario.papel === 'admin' && <NavLink to="/admin/cursos">Admin</NavLink>}
        </nav>

        <div className="usuario">
          <span>{usuario.email}</span>
          <button className="secundario" onClick={sair}>
            Sair
          </button>
        </div>
      </header>

      <main className="conteudo">
        {/* Enquanto o arquivo da página é baixado (lazy loading), o menu continua na tela */}
        <Suspense fallback={<p className="sec">Carregando…</p>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
