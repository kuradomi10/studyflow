import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { chamarApi } from '../services/api.js';
import { formatarPercentual } from '../utils/formato.js';
import SecaoAvaliacoes from '../components/materia/SecaoAvaliacoes.jsx';
import SecaoConteudos from '../components/materia/SecaoConteudos.jsx';

// Busca as 4 informações AO MESMO TEMPO com Promise.all (mais rápido que uma por vez)
async function buscarDadosDaMateria(materiaId) {
  const [materia, desempenho, avaliacoes, conteudos] = await Promise.all([
    chamarApi(`/materias/${materiaId}`),
    chamarApi('/desempenho'),
    chamarApi(`/avaliacoes?materia_id=${materiaId}`),
    chamarApi(`/conteudos?materia_id=${materiaId}`),
  ]);
  const resumo = desempenho.find((d) => d.materia_id === materiaId);
  return { materia, resumo, avaliacoes, conteudos };
}

export default function MateriaDetalhe() {
  // useParams lê o pedaço variável da URL: /materias/3 → { id: "3" }
  const { id } = useParams();
  const materiaId = Number(id);
  const navegar = useNavigate();

  const [dados, setDados] = useState(null); // null = carregando
  const [naoEncontrada, setNaoEncontrada] = useState(false);
  const [editandoNome, setEditandoNome] = useState(false);
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState('');

  const tratarErro = (e) => {
    if (e.status === 404) setNaoEncontrada(true);
    else setErro(e.message);
  };

  useEffect(() => {
    // "ignorar" evita um bug sutil: se você trocar de matéria rápido, a resposta
    // da matéria ANTERIOR pode chegar depois e sobrescrever a tela. A limpeza
    // do efeito marca a busca antiga como descartada.
    let ignorar = false;
    buscarDadosDaMateria(materiaId)
      .then((resultado) => !ignorar && setDados(resultado))
      .catch((e) => !ignorar && tratarErro(e));
    return () => {
      ignorar = true;
    };
  }, [materiaId]);

  // Recarrega depois de uma mudança (nova nota, conteúdo marcado...)
  const carregar = () => buscarDadosDaMateria(materiaId).then(setDados).catch(tratarErro);

  async function renomear(evento) {
    evento.preventDefault();
    setErro('');
    try {
      await chamarApi(`/materias/${materiaId}`, { metodo: 'PUT', corpo: { nome } });
      setEditandoNome(false);
      await carregar();
    } catch (e) {
      setErro(e.message);
    }
  }

  async function apagar() {
    const aviso = `Apagar "${dados.materia.nome}"? As avaliações e os conteúdos dela também serão apagados.`;
    if (!window.confirm(aviso)) return;
    try {
      await chamarApi(`/materias/${materiaId}`, { metodo: 'DELETE' });
      navegar('/materias');
    } catch (e) {
      setErro(e.message);
    }
  }

  if (naoEncontrada) {
    return (
      <div className="cartao vazio">
        <h2>Matéria não encontrada</h2>
        <p>
          Ela pode ter sido apagada. <Link to="/materias">Voltar para as matérias</Link>
        </p>
      </div>
    );
  }

  if (!dados) return <p className="sec">{erro || 'Carregando…'}</p>;

  const { materia, resumo, avaliacoes, conteudos } = dados;

  return (
    <>
      <Link to="/materias" className="voltar">
        ← Matérias
      </Link>

      <div className="cabecalho-pagina">
        {editandoNome ? (
          <form className="linha-form" onSubmit={renomear}>
            <input value={nome} onChange={(e) => setNome(e.target.value)} aria-label="Nome da matéria" autoFocus required />
            <button type="submit">Salvar</button>
            <button type="button" className="secundario" onClick={() => setEditandoNome(false)}>
              Cancelar
            </button>
          </form>
        ) : (
          <>
            <div>
              <h1>{materia.nome}</h1>
              <p className="subtitulo">
                Média {formatarPercentual(resumo?.media_percentual)}
                {resumo?.total_avaliacoes > 0 &&
                  ` · melhor ${formatarPercentual(resumo.melhor_percentual)} · pior ${formatarPercentual(resumo.pior_percentual)}`}
              </p>
            </div>
            <div className="acoes">
              <button
                className="secundario"
                onClick={() => {
                  setNome(materia.nome);
                  setEditandoNome(true);
                }}
              >
                Renomear
              </button>
              <button className="perigo" onClick={apagar}>
                Apagar
              </button>
            </div>
          </>
        )}
      </div>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <SecaoAvaliacoes materiaId={materiaId} avaliacoes={avaliacoes} aoMudar={carregar} />
      <SecaoConteudos materiaId={materiaId} conteudos={conteudos} aoMudar={carregar} />
    </>
  );
}
