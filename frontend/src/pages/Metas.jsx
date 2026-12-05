import { useEffect, useState } from 'react';
import { chamarApi } from '../services/api.js';
import { formatarData, formatarNumero } from '../utils/formato.js';

const formularioVazio = () => ({ titulo: '', data_prova: '', curso: '', instituicao: '', nota_corte: '' });

const buscarMetas = () => chamarApi('/metas');

// Texto da contagem regressiva de cada meta
function contagem(meta) {
  if (meta.status === 'hoje') return 'É hoje! Boa prova!';
  if (meta.status === 'encerrada') return 'Prova já realizada';
  return meta.dias_restantes === 1 ? 'Falta 1 dia' : `Faltam ${meta.dias_restantes} dias`;
}

export default function Metas() {
  const [metas, setMetas] = useState(null); // null = carregando
  const [abrirFormulario, setAbrirFormulario] = useState(false);
  const [campos, setCampos] = useState(formularioVazio);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    buscarMetas()
      .then((lista) => {
        setMetas(lista);
        // Sem nenhuma meta, já abre o formulário para facilitar
        if (lista.length === 0) setAbrirFormulario(true);
      })
      .catch((e) => setErro(e.message));
  }, []);

  const carregar = async () => setMetas(await buscarMetas());

  const aoDigitar = (e) => setCampos({ ...campos, [e.target.name]: e.target.value });

  async function salvar(evento) {
    evento.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      await chamarApi('/metas', {
        metodo: 'POST',
        corpo: {
          titulo: campos.titulo,
          data_prova: campos.data_prova,
          // Campos opcionais vazios vão como null ("não informado")
          curso: campos.curso.trim() || null,
          instituicao: campos.instituicao.trim() || null,
          nota_corte: campos.nota_corte === '' ? null : Number(campos.nota_corte),
        },
      });
      setCampos(formularioVazio());
      setAbrirFormulario(false);
      await carregar();
    } catch (e) {
      setErro(e.message);
    } finally {
      setEnviando(false);
    }
  }

  async function apagar(meta) {
    if (!window.confirm(`Apagar a meta "${meta.titulo}"?`)) return;
    try {
      await chamarApi(`/metas/${meta.id}`, { metodo: 'DELETE' });
      await carregar();
    } catch (e) {
      setErro(e.message);
    }
  }

  return (
    <>
      <div className="cabecalho-pagina">
        <div>
          <h1>Metas</h1>
          <p className="subtitulo">Os vestibulares e provas que você quer conquistar.</p>
        </div>
        {!abrirFormulario && <button onClick={() => setAbrirFormulario(true)}>Nova meta</button>}
      </div>

      {abrirFormulario && (
        <form className="cartao formulario-grade formulario-meta" onSubmit={salvar}>
          <label className="largo">
            Prova
            <input name="titulo" value={campos.titulo} onChange={aoDigitar} placeholder="ENEM 2027" required />
          </label>
          <label>
            Data da prova
            <input name="data_prova" type="date" value={campos.data_prova} onChange={aoDigitar} required />
          </label>
          <label className="largo-2">
            Curso <span className="sec">(opcional)</span>
            <input name="curso" value={campos.curso} onChange={aoDigitar} placeholder="Medicina" />
          </label>
          <label>
            Instituição <span className="sec">(opcional)</span>
            <input name="instituicao" value={campos.instituicao} onChange={aoDigitar} placeholder="USP" />
          </label>
          <label>
            Nota de corte <span className="sec">(opcional)</span>
            <input name="nota_corte" type="number" min="0" step="any" value={campos.nota_corte} onChange={aoDigitar} placeholder="780" />
          </label>
          <div className="acoes">
            {metas?.length > 0 && (
              <button type="button" className="secundario" onClick={() => setAbrirFormulario(false)}>
                Cancelar
              </button>
            )}
            <button type="submit" disabled={enviando}>
              Salvar meta
            </button>
          </div>
        </form>
      )}

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      {metas === null && !erro && <p className="sec">Carregando…</p>}

      <div className="grade-cartoes">
        {metas?.map((m) => (
          <article key={m.id} className={`cartao cartao-meta ${m.status}`}>
            <div className="cartao-topo">
              <strong>{m.titulo}</strong>
              <button className="botao-icone" onClick={() => apagar(m)} aria-label={`Apagar ${m.titulo}`}>
                ×
              </button>
            </div>
            <p className="contagem-meta">
              {m.status === 'futura' ? (
                <>
                  <span className="numero-grande">{m.dias_restantes}</span> {m.dias_restantes === 1 ? 'dia' : 'dias'}
                </>
              ) : (
                contagem(m)
              )}
            </p>
            <p className="sec pequeno">{formatarData(m.data_prova)}</p>
            {(m.curso || m.instituicao) && <p className="pequeno">{[m.curso, m.instituicao].filter(Boolean).join(' · ')}</p>}
            {m.nota_corte !== null && <p className="sec pequeno">Nota de corte: {formatarNumero(m.nota_corte)}</p>}
          </article>
        ))}
      </div>
    </>
  );
}
