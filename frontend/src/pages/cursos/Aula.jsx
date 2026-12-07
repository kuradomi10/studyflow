import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { chamarApi } from '../../services/api.js';
import { formatarMinutos } from '../../utils/formato.js';

// Confere o código do vídeo de novo antes de montar o player.
// A API já só guarda códigos válidos; aqui é uma segunda camada de proteção.
const ehIdDoYoutube = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(id);

// Player do YouTube no modo "nocookie": o YouTube só grava cookies se o aluno der play
function Video({ id, titulo }) {
  if (!ehIdDoYoutube(id)) return null;
  return (
    <div className="video">
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${id}?rel=0`}
        title={`Vídeo: ${titulo}`}
        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
    </div>
  );
}

// Página de UMA aula: vídeo, texto, marcar como concluída e navegar entre aulas.
// A "key" faz o React montar a página do zero a cada aula nova (ao clicar em
// "Próxima"), então nenhum estado da aula anterior (erro, carregando...) sobra.
export default function Aula() {
  const { id } = useParams();
  return <PaginaDaAula key={id} aulaId={Number(id)} />;
}

function PaginaDaAula({ aulaId }) {
  const navegar = useNavigate();

  const [aula, setAula] = useState(null); // null = carregando
  const [naoEncontrada, setNaoEncontrada] = useState(false);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ignorar = false;
    chamarApi(`/aulas/${aulaId}`)
      .then((a) => !ignorar && setAula(a))
      .catch((e) => !ignorar && (e.status === 404 ? setNaoEncontrada(true) : setErro(e.message)));
    // Ao trocar de aula, volta para o topo da página
    window.scrollTo(0, 0);
    return () => {
      ignorar = true;
    };
  }, [aulaId]);

  // Marca ou desmarca; com "irParaProxima", já abre a aula seguinte
  async function alternarConclusao({ irParaProxima = false } = {}) {
    setErro('');
    setSalvando(true);
    try {
      const resposta = await chamarApi(`/aulas/${aulaId}/concluida`, { metodo: aula.concluida ? 'DELETE' : 'PUT' });
      setAula({ ...aula, concluida: resposta.concluida });
      if (irParaProxima && aula.proxima_id) navegar(`/aulas/${aula.proxima_id}`);
    } catch (e) {
      setErro(e.message);
    } finally {
      setSalvando(false);
    }
  }

  if (naoEncontrada) {
    return (
      <div className="cartao vazio">
        <h2>Aula não encontrada</h2>
        <p>Ela pode ter sido removida ou o curso saiu do ar.</p>
        <Link to="/cursos">Ver os cursos disponíveis</Link>
      </div>
    );
  }
  if (!aula) return erro ? <p className="erro">{erro}</p> : <p className="sec">Carregando…</p>;

  return (
    <article className="pagina-aula">
      <nav className="trilha sec pequeno" aria-label="Você está em">
        <Link to="/cursos">Cursos</Link> › <Link to={`/cursos/${aula.curso_id}`}>{aula.curso_titulo}</Link> › {aula.modulo_titulo}
      </nav>

      <div className="cabecalho-pagina">
        <h1>{aula.titulo}</h1>
        {aula.concluida && <span className="etiqueta etiqueta-publicado">Concluída ✓</span>}
      </div>
      {aula.duracao_minutos && <p className="sec pequeno">Duração: {formatarMinutos(aula.duracao_minutos)}</p>}

      <Video id={aula.youtube_id} titulo={aula.titulo} />

      {/* Texto puro: o React mostra exatamente o que foi digitado, sem interpretar HTML */}
      {aula.conteudo && <div className="cartao texto-aula">{aula.conteudo}</div>}

      {!aula.youtube_id && !aula.conteudo && <p className="sec">Esta aula ainda não tem vídeo nem texto.</p>}

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <div className="barra-aula">
        {aula.anterior_id ? (
          <Link to={`/aulas/${aula.anterior_id}`} className="botao secundario">
            ← Anterior
          </Link>
        ) : (
          <span />
        )}

        <div className="acoes">
          {aula.concluida ? (
            <button className="secundario" onClick={() => alternarConclusao()} disabled={salvando}>
              Desmarcar
            </button>
          ) : (
            <button onClick={() => alternarConclusao({ irParaProxima: true })} disabled={salvando}>
              {aula.proxima_id ? 'Concluir e ir para a próxima →' : 'Concluir aula ✓'}
            </button>
          )}
          {aula.proxima_id ? (
            <Link to={`/aulas/${aula.proxima_id}`} className="botao secundario">
              Próxima →
            </Link>
          ) : (
            aula.concluida && (
              <Link to={`/cursos/${aula.curso_id}`} className="botao secundario">
                Voltar ao curso
              </Link>
            )
          )}
        </div>
      </div>
    </article>
  );
}
