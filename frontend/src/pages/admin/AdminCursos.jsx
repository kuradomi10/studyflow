import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { chamarApi } from '../../services/api.js';

const buscarCursos = () => chamarApi('/admin/cursos');

const plural = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;

// Lista de TODOS os cursos (rascunhos e publicados) para o administrador
export default function AdminCursos() {
  const navegar = useNavigate();
  const [cursos, setCursos] = useState(null); // null = carregando
  const [titulo, setTitulo] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    buscarCursos()
      .then(setCursos)
      .catch((e) => setErro(e.message));
  }, []);

  // Cria o curso (como rascunho) e já abre o editor dele
  async function criar(evento) {
    evento.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      const curso = await chamarApi('/admin/cursos', { metodo: 'POST', corpo: { titulo } });
      navegar(`/admin/cursos/${curso.id}`);
    } catch (e) {
      setErro(e.message);
      setEnviando(false);
    }
  }

  return (
    <>
      <h1>Cursos do cursinho</h1>
      <p className="subtitulo">Monte os cursos com módulos e aulas. Só os publicados aparecem para os alunos.</p>

      <form className="linha-form" onSubmit={criar}>
        <input
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder="Novo curso, como Matemática para o ENEM"
          aria-label="Título do novo curso"
          maxLength={200}
          required
        />
        <button type="submit" disabled={enviando}>
          Criar curso
        </button>
      </form>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {cursos === null && !erro && <p className="sec">Carregando…</p>}

      {cursos?.length === 0 && (
        <div className="cartao vazio">
          <h2>Nenhum curso ainda</h2>
          <p>Crie o primeiro curso acima. Ele começa como rascunho, e você publica quando estiver pronto.</p>
        </div>
      )}

      <div className="grade-cartoes">
        {cursos?.map((c) => (
          <Link key={c.id} to={`/admin/cursos/${c.id}`} className="cartao cartao-link">
            <div className="cartao-topo">
              <strong>{c.titulo}</strong>
              <span className={`etiqueta ${c.publicado ? 'etiqueta-publicado' : 'etiqueta-rascunho'}`}>
                {c.publicado ? 'Publicado' : 'Rascunho'}
              </span>
            </div>
            {c.descricao && <p className="sec pequeno resumo-curso">{c.descricao}</p>}
            <p className="pequeno">
              {plural(c.total_modulos, 'módulo', 'módulos')} · {plural(c.total_aulas, 'aula', 'aulas')}
            </p>
            <p className="sec pequeno">{plural(c.total_alunos, 'aluno começou', 'alunos começaram')}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
