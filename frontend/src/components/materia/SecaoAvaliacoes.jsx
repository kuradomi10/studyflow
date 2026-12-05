import { useState } from 'react';
import { chamarApi } from '../../services/api.js';
import { formatarData, formatarNumero, formatarPercentual, hojeISO } from '../../utils/formato.js';

const TIPOS = {
  prova: { nome: 'Prova', maximoPadrao: 10 },
  trabalho: { nome: 'Trabalho', maximoPadrao: 10 },
  simulado: { nome: 'Simulado', maximoPadrao: 45 },
  redacao: { nome: 'Redação', maximoPadrao: 1000 },
};

const formularioVazio = () => ({
  tipo: 'prova',
  titulo: '',
  valor_obtido: '',
  valor_maximo: '10',
  peso: '1',
  data: hojeISO(),
});

// Lista as avaliações de uma matéria e permite adicionar e apagar.
// "aoMudar" é a função da página que recarrega tudo depois de uma mudança.
export default function SecaoAvaliacoes({ materiaId, avaliacoes, aoMudar }) {
  const [abrirFormulario, setAbrirFormulario] = useState(false);
  const [campos, setCampos] = useState(formularioVazio);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  function aoDigitar(evento) {
    const { name, value } = evento.target;
    const novos = { ...campos, [name]: value };
    // Ao trocar o tipo, sugere o valor máximo mais comum (simulado 45, redação 1000...)
    if (name === 'tipo') novos.valor_maximo = String(TIPOS[value].maximoPadrao);
    setCampos(novos);
  }

  async function salvar(evento) {
    evento.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      await chamarApi('/avaliacoes', {
        metodo: 'POST',
        corpo: {
          materia_id: materiaId,
          tipo: campos.tipo,
          titulo: campos.titulo,
          // Campos de formulário sempre chegam como TEXTO: "8.5".
          // A API exige número, então convertemos com Number().
          valor_obtido: Number(campos.valor_obtido),
          valor_maximo: Number(campos.valor_maximo),
          peso: Number(campos.peso),
          data: campos.data,
        },
      });
      setCampos(formularioVazio());
      setAbrirFormulario(false);
      await aoMudar();
    } catch (e) {
      setErro(e.message);
    } finally {
      setEnviando(false);
    }
  }

  async function apagar(avaliacao) {
    if (!window.confirm(`Apagar a avaliação "${avaliacao.titulo}"?`)) return;
    try {
      await chamarApi(`/avaliacoes/${avaliacao.id}`, { metodo: 'DELETE' });
      await aoMudar();
    } catch (e) {
      setErro(e.message);
    }
  }

  return (
    <section className="cartao">
      <div className="cartao-topo">
        <h2>Avaliações</h2>
        {!abrirFormulario && (
          <button className="secundario" onClick={() => setAbrirFormulario(true)}>
            Nova avaliação
          </button>
        )}
      </div>

      {abrirFormulario && (
        <form className="formulario-grade" onSubmit={salvar}>
          <label>
            Tipo
            <select name="tipo" value={campos.tipo} onChange={aoDigitar}>
              {Object.entries(TIPOS).map(([valor, { nome }]) => (
                <option key={valor} value={valor}>
                  {nome}
                </option>
              ))}
            </select>
          </label>
          <label className="largo">
            Título
            <input name="titulo" value={campos.titulo} onChange={aoDigitar} placeholder="Prova 1" required />
          </label>
          <label>
            Nota
            <input name="valor_obtido" type="number" min="0" step="any" value={campos.valor_obtido} onChange={aoDigitar} required />
          </label>
          <label>
            De (máximo)
            <input name="valor_maximo" type="number" min="0" step="any" value={campos.valor_maximo} onChange={aoDigitar} required />
          </label>
          <label>
            Peso
            <input name="peso" type="number" min="0" step="any" value={campos.peso} onChange={aoDigitar} required />
          </label>
          <label>
            Data
            <input name="data" type="date" value={campos.data} onChange={aoDigitar} required />
          </label>
          <div className="acoes largo">
            <button type="button" className="secundario" onClick={() => setAbrirFormulario(false)}>
              Cancelar
            </button>
            <button type="submit" disabled={enviando}>
              Salvar avaliação
            </button>
          </div>
        </form>
      )}

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      {avaliacoes.length === 0 && !abrirFormulario && (
        <p className="sec">Registre provas, trabalhos, simulados e redações para acompanhar sua média.</p>
      )}

      <ul className="lista">
        {avaliacoes.map((a) => (
          <li key={a.id}>
            <span className={`etiqueta etiqueta-${a.tipo}`}>{TIPOS[a.tipo].nome}</span>
            <span className="lista-principal">
              {a.titulo}
              <span className="sec pequeno">
                {' '}
                · {formatarData(a.data)}
                {a.peso !== 1 && ` · peso ${formatarNumero(a.peso)}`}
              </span>
            </span>
            <span className="nota">
              {formatarNumero(a.valor_obtido)} / {formatarNumero(a.valor_maximo)}
            </span>
            <span className="sec pequeno percentual">{formatarPercentual(a.percentual)}</span>
            <button className="botao-icone" onClick={() => apagar(a)} aria-label={`Apagar ${a.titulo}`}>
              ×
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
