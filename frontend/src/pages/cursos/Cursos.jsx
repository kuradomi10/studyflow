import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { chamarApi } from '../../services/api.js';
import BarraProgresso from '../../components/cursos/BarraProgresso.jsx';
import { situacao } from '../../utils/cursos.js';

// Catálogo: os cursos publicados do cursinho, com o progresso do aluno em cada um
export default function Cursos() {
  const [cursos, setCursos] = useState(null); // null = carregando
  const [erro, setErro] = useState('');

  useEffect(() => {
    chamarApi('/cursos')
      .then(setCursos)
      .catch((e) => setErro(e.message));
  }, []);

  // Os que o aluno já começou aparecem primeiro
  const ordenados = cursos && [...cursos].sort((a, b) => (b.aulas_concluidas > 0) - (a.aulas_concluidas > 0));

  return (
    <>
      <h1>Cursos</h1>
      <p className="subtitulo">Assista às aulas do cursinho e acompanhe o seu progresso.</p>

      {erro && <p className="erro">{erro}</p>}
      {cursos === null && !erro && <p className="sec">Carregando…</p>}

      {cursos?.length === 0 && (
        <div className="cartao vazio">
          <h2>Nenhum curso disponível ainda</h2>
          <p>Quando o cursinho publicar um curso, ele aparece aqui.</p>
        </div>
      )}

      <div className="grade-cartoes">
        {ordenados?.map((c) => {
          const { texto, classe } = situacao(c);
          return (
            <Link key={c.id} to={`/cursos/${c.id}`} className="cartao cartao-link">
              <div className="cartao-topo">
                <strong>{c.titulo}</strong>
                <span className={`etiqueta ${classe}`}>{texto}</span>
              </div>
              {c.descricao && <p className="sec pequeno resumo-curso">{c.descricao}</p>}
              <BarraProgresso concluidas={c.aulas_concluidas} total={c.total_aulas} percentual={c.percentual} />
            </Link>
          );
        })}
      </div>
    </>
  );
}
