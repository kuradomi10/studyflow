import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { chamarApi } from '../../services/api.js';
import EditorModulo from '../../components/admin/EditorModulo.jsx';

// Troca o item de lugar com o vizinho e salva as novas posições.
// Só manda para a API os itens cuja posição mudou de verdade.
async function reordenar(itens, indice, direcao, rota) {
  const nova = [...itens];
  const destino = indice + direcao;
  [nova[indice], nova[destino]] = [nova[destino], nova[indice]];
  await Promise.all(
    nova.map((item, i) =>
      item.ordem === i + 1 ? null : chamarApi(`${rota}/${item.id}`, { metodo: 'PATCH', corpo: { ordem: i + 1 } }),
    ),
  );
}

const formatarDataHora = (iso) => new Date(iso).toLocaleDateString('pt-BR');

// Editor de UM curso: dados, publicação, módulos e aulas, e o progresso dos alunos
export default function AdminCurso() {
  const { id } = useParams();
  const cursoId = Number(id);
  const navegar = useNavigate();

  const [curso, setCurso] = useState(null); // null = carregando
  const [naoEncontrado, setNaoEncontrado] = useState(false);
  const [erro, setErro] = useState('');
  const [aba, setAba] = useState('conteudo'); // 'conteudo' | 'alunos'
  const [alunos, setAlunos] = useState(null);
  const [editandoDados, setEditandoDados] = useState(false);
  const [dados, setDados] = useState({ titulo: '', descricao: '' });
  const [novoModulo, setNovoModulo] = useState('');

  useEffect(() => {
    let ignorar = false;
    chamarApi(`/admin/cursos/${cursoId}`)
      .then((c) => !ignorar && setCurso(c))
      .catch((e) => !ignorar && (e.status === 404 ? setNaoEncontrado(true) : setErro(e.message)));
    return () => {
      ignorar = true;
    };
  }, [cursoId]);

  const carregar = async () => setCurso(await chamarApi(`/admin/cursos/${cursoId}`));

  // Executa uma ação, recarrega, e mostra o erro no topo se algo falhar
  async function executar(acao) {
    setErro('');
    try {
      await acao();
      await carregar();
    } catch (e) {
      setErro(e.message);
    }
  }

  async function abrirAlunos() {
    setAba('alunos');
    try {
      setAlunos(await chamarApi(`/admin/cursos/${cursoId}/alunos`));
    } catch (e) {
      setErro(e.message);
    }
  }

  function comecarEdicao() {
    setDados({ titulo: curso.titulo, descricao: curso.descricao ?? '' });
    setEditandoDados(true);
  }

  async function salvarDados(evento) {
    evento.preventDefault();
    await executar(() =>
      chamarApi(`/admin/cursos/${cursoId}`, {
        metodo: 'PATCH',
        corpo: { titulo: dados.titulo, descricao: dados.descricao.trim() || null },
      }),
    );
    setEditandoDados(false);
  }

  function alternarPublicacao() {
    if (!curso.publicado && curso.total_aulas === 0) {
      if (!window.confirm('O curso ainda não tem aulas. Publicar mesmo assim?')) return;
    }
    if (curso.publicado && !window.confirm('Voltar para rascunho? Os alunos deixam de ver o curso (o progresso deles fica guardado).')) {
      return;
    }
    executar(() => chamarApi(`/admin/cursos/${cursoId}`, { metodo: 'PATCH', corpo: { publicado: !curso.publicado } }));
  }

  async function apagarCurso() {
    if (!window.confirm(`Apagar o curso "${curso.titulo}" com todos os módulos, aulas e o progresso dos alunos? Não dá para desfazer.`)) return;
    try {
      await chamarApi(`/admin/cursos/${cursoId}`, { metodo: 'DELETE' });
      navegar('/admin/cursos');
    } catch (e) {
      setErro(e.message);
    }
  }

  async function criarModulo(evento) {
    evento.preventDefault();
    await executar(() => chamarApi(`/admin/cursos/${cursoId}/modulos`, { metodo: 'POST', corpo: { titulo: novoModulo } }));
    setNovoModulo('');
  }

  if (naoEncontrado) {
    return (
      <div className="cartao vazio">
        <h2>Curso não encontrado</h2>
        <Link to="/admin/cursos">Voltar para os cursos</Link>
      </div>
    );
  }
  if (!curso) return erro ? <p className="erro">{erro}</p> : <p className="sec">Carregando…</p>;

  return (
    <>
      <Link to="/admin/cursos" className="voltar">
        ← Cursos
      </Link>

      {editandoDados ? (
        <form className="cartao formulario-curso" onSubmit={salvarDados}>
          <label>
            Título do curso
            <input value={dados.titulo} onChange={(e) => setDados({ ...dados, titulo: e.target.value })} maxLength={200} required autoFocus />
          </label>
          <label>
            Descrição <span className="sec">(opcional, aparece para os alunos)</span>
            <textarea value={dados.descricao} onChange={(e) => setDados({ ...dados, descricao: e.target.value })} rows={3} maxLength={2000} />
          </label>
          <div className="acoes">
            <button type="button" className="secundario" onClick={() => setEditandoDados(false)}>
              Cancelar
            </button>
            <button type="submit">Salvar</button>
          </div>
        </form>
      ) : (
        <div className="cabecalho-pagina">
          <div>
            <h1>
              {curso.titulo}{' '}
              <span className={`etiqueta ${curso.publicado ? 'etiqueta-publicado' : 'etiqueta-rascunho'}`}>
                {curso.publicado ? 'Publicado' : 'Rascunho'}
              </span>
            </h1>
            <p className="subtitulo">{curso.descricao || 'Sem descrição.'}</p>
          </div>
          <div className="acoes">
            <button className="secundario" onClick={comecarEdicao}>
              Editar dados
            </button>
            <button onClick={alternarPublicacao} className={curso.publicado ? 'secundario' : ''}>
              {curso.publicado ? 'Voltar para rascunho' : 'Publicar curso'}
            </button>
          </div>
        </div>
      )}

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <div className="abas" role="tablist">
        <button role="tab" aria-selected={aba === 'conteudo'} className={aba === 'conteudo' ? 'ativa' : ''} onClick={() => setAba('conteudo')}>
          Módulos e aulas ({curso.total_aulas})
        </button>
        <button role="tab" aria-selected={aba === 'alunos'} className={aba === 'alunos' ? 'ativa' : ''} onClick={abrirAlunos}>
          Alunos
        </button>
      </div>

      {aba === 'conteudo' && (
        <>
          {curso.modulos.length === 0 && (
            <div className="cartao vazio">
              <h2>Comece pelo primeiro módulo</h2>
              <p>Módulos separam o curso em partes (ex: "Frações", "Porcentagem"). Depois, adicione as aulas em cada um.</p>
            </div>
          )}

          {curso.modulos.map((modulo, indice) => (
            <EditorModulo
              key={modulo.id}
              modulo={modulo}
              posicao={{ indice, total: curso.modulos.length }}
              mover={(direcao) => executar(() => reordenar(curso.modulos, indice, direcao, '/admin/modulos'))}
              reordenarAulas={(aulas, i, direcao) => reordenar(aulas, i, direcao, '/admin/aulas')}
              aoMudar={carregar}
              aoErro={setErro}
            />
          ))}

          <form className="linha-form" onSubmit={criarModulo}>
            <input
              value={novoModulo}
              onChange={(e) => setNovoModulo(e.target.value)}
              placeholder="Novo módulo, como Porcentagem"
              aria-label="Nome do novo módulo"
              maxLength={200}
              required
            />
            <button type="submit">Adicionar módulo</button>
          </form>

          <div className="zona-perigo">
            <button className="perigo" onClick={apagarCurso}>
              Apagar curso
            </button>
          </div>
        </>
      )}

      {aba === 'alunos' && (
        <section className="cartao">
          {alunos === null && <p className="sec">Carregando…</p>}
          {alunos?.length === 0 && <p className="sec">Nenhum aluno concluiu aulas deste curso ainda.</p>}
          {alunos?.length > 0 && (
            <ul className="lista">
              {alunos.map((aluno) => (
                <li key={aluno.id}>
                  <div className="lista-principal">
                    <strong>{aluno.nome}</strong>
                    <div className="sec pequeno">
                      {aluno.email} · última aula em {formatarDataHora(aluno.ultima_atividade)}
                    </div>
                  </div>
                  <div className="progresso-aluno">
                    <div className="barra" aria-hidden="true">
                      <div style={{ width: `${aluno.percentual}%`, background: 'var(--cor-principal)' }} />
                    </div>
                    <span className="pequeno">
                      {aluno.aulas_concluidas}/{curso.total_aulas} · {aluno.percentual}%
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
