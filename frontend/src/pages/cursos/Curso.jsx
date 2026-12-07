import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { chamarApi } from '../../services/api.js';
import { formatarMinutos } from '../../utils/formato.js';
import BarraProgresso from '../../components/cursos/BarraProgresso.jsx';

// Página de UM curso: módulos e aulas em ordem, com o que o aluno já concluiu
export default function Curso() {
  const { id } = useParams();
  const cursoId = Number(id);
  const [curso, setCurso] = useState(null); // null = carregando
  const [naoEncontrado, setNaoEncontrado] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let ignorar = false;
    chamarApi(`/cursos/${cursoId}`)
      .then((c) => !ignorar && setCurso(c))
      .catch((e) => !ignorar && (e.status === 404 ? setNaoEncontrado(true) : setErro(e.message)));
    return () => {
      ignorar = true;
    };
  }, [cursoId]);

  if (naoEncontrado) {
    return (
      <div className="cartao vazio">
        <h2>Curso não encontrado</h2>
        <p>Ele pode ter sido retirado do ar pelo cursinho.</p>
        <Link to="/cursos">Ver os cursos disponíveis</Link>
      </div>
    );
  }
  if (!curso) return erro ? <p className="erro">{erro}</p> : <p className="sec">Carregando…</p>;

  // "Continuar": a primeira aula ainda não concluída (ou a primeira de todas)
  const todas = curso.modulos.flatMap((m) => m.aulas);
  const proxima = todas.find((a) => !a.concluida);
  const terminou = todas.length > 0 && !proxima;
  const duracaoTotal = todas.reduce((soma, a) => soma + (a.duracao_minutos ?? 0), 0);

  return (
    <>
      <Link to="/cursos" className="voltar">
        ← Cursos
      </Link>

      <section className="cartao cabecalho-curso">
        <h1>{curso.titulo}</h1>
        {curso.descricao && <p className="descricao-curso">{curso.descricao}</p>}
        <p className="sec pequeno">
          {curso.modulos.length} {curso.modulos.length === 1 ? 'módulo' : 'módulos'}
          {duracaoTotal > 0 && ` · ${formatarMinutos(duracaoTotal)} de aula`}
        </p>
        <BarraProgresso concluidas={curso.aulas_concluidas} total={curso.total_aulas} percentual={curso.percentual} />
        {todas.length > 0 && (
          <div>
            {terminou ? (
              <p className="aviso-sucesso">🎉 Você concluiu todas as aulas deste curso!</p>
            ) : (
              <Link to={`/aulas/${proxima.id}`} className="botao">
                {curso.aulas_concluidas === 0 ? 'Começar o curso' : 'Continuar de onde parei'} →
              </Link>
            )}
          </div>
        )}
      </section>

      {todas.length === 0 && <p className="sec">Este curso ainda não tem aulas.</p>}

      {curso.modulos.map((modulo, indice) => {
        const feitas = modulo.aulas.filter((a) => a.concluida).length;
        return (
          <section key={modulo.id} className="cartao modulo-aluno">
            <div className="cartao-topo">
              <h2>
                <span className="sec">Módulo {indice + 1} ·</span> {modulo.titulo}
              </h2>
              <span className="sec pequeno">{modulo.aulas.length === 0 ? 'Em breve' : `${feitas}/${modulo.aulas.length}`}</span>
            </div>
            <ol className="lista lista-aulas">
              {modulo.aulas.map((aula) => (
                <li key={aula.id} className={aula.concluida ? 'concluida' : ''}>
                  <span className="numero-aula" aria-label={aula.concluida ? 'Concluída' : 'Não concluída'}>
                    {aula.concluida ? '✓' : '○'}
                  </span>
                  <Link to={`/aulas/${aula.id}`} className="lista-principal link-aula">
                    {aula.titulo}
                  </Link>
                  <span className="sec pequeno detalhes-aula">
                    {aula.tem_video && <span>🎬</span>}
                    {aula.duracao_minutos && <span>{formatarMinutos(aula.duracao_minutos)}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </>
  );
}
