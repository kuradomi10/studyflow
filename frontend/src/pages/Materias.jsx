import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { chamarApi } from '../services/api.js';
import { formatarPercentual, corDaMedia } from '../utils/formato.js';

const buscarMaterias = () => chamarApi('/desempenho');

export default function Materias() {
  const [materias, setMaterias] = useState(null); // null = carregando
  const [erroAoCarregar, setErroAoCarregar] = useState('');
  const [novoNome, setNovoNome] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  // /desempenho já traz cada matéria COM as estatísticas (média, progresso...),
  // então uma chamada só monta a tela inteira.
  useEffect(() => {
    buscarMaterias()
      .then(setMaterias)
      .catch((e) => setErroAoCarregar(e.message));
  }, []);

  const carregar = async () => setMaterias(await buscarMaterias());

  async function criar(evento) {
    evento.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      await chamarApi('/materias', { metodo: 'POST', corpo: { nome: novoNome } });
      setNovoNome('');
      await carregar(); // busca a lista de novo, já com a matéria nova
    } catch (e) {
      setErro(e.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <h1>Matérias</h1>
      <p className="subtitulo">Suas notas e o que já foi revisado em cada matéria.</p>

      <form className="linha-form" onSubmit={criar}>
        <input
          value={novoNome}
          onChange={(e) => setNovoNome(e.target.value)}
          placeholder="Nova matéria, como Química"
          aria-label="Nome da nova matéria"
          required
        />
        <button type="submit" disabled={enviando}>
          Adicionar
        </button>
      </form>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      {erroAoCarregar && <p className="erro">{erroAoCarregar}</p>}
      {materias === null && !erroAoCarregar && <p className="sec">Carregando…</p>}

      {materias?.length === 0 && (
        <div className="cartao vazio">
          <h2>Comece pela sua primeira matéria</h2>
          <p>Cadastre as matérias que você estuda para registrar notas e montar seu checklist de revisão.</p>
        </div>
      )}

      {/* .map transforma cada matéria do array num cartão na tela.
          A "key" ajuda o React a saber qual cartão é qual quando a lista muda. */}
      <div className="grade-cartoes">
        {materias?.map((m) => (
          <Link key={m.materia_id} to={`/materias/${m.materia_id}`} className="cartao cartao-link">
            <div className="cartao-topo">
              <strong>{m.materia}</strong>
              <span className="numero-grande">{formatarPercentual(m.media_percentual)}</span>
            </div>
            <p className="sec pequeno">
              {m.total_avaliacoes === 0
                ? 'Nenhuma avaliação ainda'
                : `${m.total_avaliacoes} ${m.total_avaliacoes === 1 ? 'avaliação' : 'avaliações'}`}
            </p>
            <div className="barra">
              <div style={{ width: `${m.media_percentual ?? 0}%`, background: corDaMedia(m.media_percentual) }} />
            </div>
            <p className="sec pequeno">
              {m.total_conteudos === 0
                ? 'Sem conteúdos no checklist'
                : `${m.conteudos_revisados} de ${m.total_conteudos} conteúdos revisados`}
            </p>
          </Link>
        ))}
      </div>
    </>
  );
}
