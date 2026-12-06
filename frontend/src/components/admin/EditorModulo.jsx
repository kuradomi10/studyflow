import { useState } from 'react';
import { chamarApi } from '../../services/api.js';
import { formatarMinutos } from '../../utils/formato.js';
import FormularioAula from './FormularioAula.jsx';

// Um módulo no editor do curso: renomear, mover, apagar, e a lista de aulas dele.
// - posicao: { indice, total } para saber se dá para subir/descer
// - mover(direcao): troca o módulo de lugar com o vizinho
// - reordenarAulas(aulas, indice, direcao): o mesmo para as aulas
// - aoMudar(): recarrega o curso depois de qualquer alteração
export default function EditorModulo({ modulo, posicao, mover, reordenarAulas, aoMudar, aoErro }) {
  const [renomeando, setRenomeando] = useState(false);
  const [titulo, setTitulo] = useState(modulo.titulo);
  const [novaAula, setNovaAula] = useState(false);
  const [editandoAulaId, setEditandoAulaId] = useState(null);

  // Executa uma ação e recarrega; erros aparecem no topo da página
  async function executar(acao) {
    try {
      await acao();
      await aoMudar();
    } catch (e) {
      aoErro(e.message);
    }
  }

  async function renomear(evento) {
    evento.preventDefault();
    await executar(() => chamarApi(`/admin/modulos/${modulo.id}`, { metodo: 'PATCH', corpo: { titulo } }));
    setRenomeando(false);
  }

  function apagarModulo() {
    const aviso =
      modulo.aulas.length > 0
        ? `Apagar o módulo "${modulo.titulo}" e as ${modulo.aulas.length} aula(s) dele? O progresso dos alunos nessas aulas também será apagado.`
        : `Apagar o módulo "${modulo.titulo}"?`;
    if (window.confirm(aviso)) executar(() => chamarApi(`/admin/modulos/${modulo.id}`, { metodo: 'DELETE' }));
  }

  function apagarAula(aula) {
    if (window.confirm(`Apagar a aula "${aula.titulo}"?`)) {
      executar(() => chamarApi(`/admin/aulas/${aula.id}`, { metodo: 'DELETE' }));
    }
  }

  // Lançam o erro para o FormularioAula mostrar
  async function criarAula(corpo) {
    await chamarApi(`/admin/modulos/${modulo.id}/aulas`, { metodo: 'POST', corpo });
    setNovaAula(false);
    await aoMudar();
  }

  async function salvarAula(aulaId, corpo) {
    await chamarApi(`/admin/aulas/${aulaId}`, { metodo: 'PATCH', corpo });
    setEditandoAulaId(null);
    await aoMudar();
  }

  return (
    <section className="cartao modulo-editor">
      <div className="cartao-topo">
        {renomeando ? (
          <form className="linha-form sem-margem" onSubmit={renomear}>
            <input value={titulo} onChange={(e) => setTitulo(e.target.value)} aria-label="Nome do módulo" maxLength={200} required autoFocus />
            <button type="submit">Salvar</button>
            <button type="button" className="secundario" onClick={() => setRenomeando(false)}>
              Cancelar
            </button>
          </form>
        ) : (
          <h2>
            <span className="sec">Módulo {posicao.indice + 1} ·</span> {modulo.titulo}
          </h2>
        )}
        {!renomeando && (
          <div className="botoes-item">
            <button className="botao-icone neutro" onClick={() => mover(-1)} disabled={posicao.indice === 0} aria-label="Subir módulo" title="Subir">
              ↑
            </button>
            <button
              className="botao-icone neutro"
              onClick={() => mover(1)}
              disabled={posicao.indice === posicao.total - 1}
              aria-label="Descer módulo"
              title="Descer"
            >
              ↓
            </button>
            <button className="botao-icone neutro" onClick={() => setRenomeando(true)} aria-label="Renomear módulo" title="Renomear">
              ✎
            </button>
            <button className="botao-icone" onClick={apagarModulo} aria-label={`Apagar módulo ${modulo.titulo}`} title="Apagar">
              ×
            </button>
          </div>
        )}
      </div>

      {modulo.aulas.length === 0 && !novaAula && <p className="sec pequeno">Nenhuma aula neste módulo ainda.</p>}

      <ol className="lista lista-aulas">
        {modulo.aulas.map((aula, indice) =>
          editandoAulaId === aula.id ? (
            <li key={aula.id} className="editando">
              <FormularioAula aula={aula} aoSalvar={(corpo) => salvarAula(aula.id, corpo)} aoCancelar={() => setEditandoAulaId(null)} />
            </li>
          ) : (
            <li key={aula.id}>
              <span className="numero-aula">{indice + 1}</span>
              <div className="lista-principal">
                <strong>{aula.titulo}</strong>
                <div className="sec pequeno detalhes-aula">
                  {aula.youtube_id && <span>🎬 Vídeo</span>}
                  {aula.duracao_minutos && <span>{formatarMinutos(aula.duracao_minutos)}</span>}
                  {aula.conteudo && <span>📝 Texto</span>}
                  {!aula.youtube_id && !aula.conteudo && <span className="aviso-vazio">Sem vídeo nem texto</span>}
                </div>
              </div>
              <div className="botoes-item">
                <button
                  className="botao-icone neutro"
                  onClick={() => executar(() => reordenarAulas(modulo.aulas, indice, -1))}
                  disabled={indice === 0}
                  aria-label={`Subir aula ${aula.titulo}`}
                  title="Subir"
                >
                  ↑
                </button>
                <button
                  className="botao-icone neutro"
                  onClick={() => executar(() => reordenarAulas(modulo.aulas, indice, 1))}
                  disabled={indice === modulo.aulas.length - 1}
                  aria-label={`Descer aula ${aula.titulo}`}
                  title="Descer"
                >
                  ↓
                </button>
                <button className="botao-icone neutro" onClick={() => setEditandoAulaId(aula.id)} aria-label={`Editar aula ${aula.titulo}`} title="Editar">
                  ✎
                </button>
                <button className="botao-icone" onClick={() => apagarAula(aula)} aria-label={`Apagar aula ${aula.titulo}`} title="Apagar">
                  ×
                </button>
              </div>
            </li>
          ),
        )}
      </ol>

      {novaAula ? (
        <FormularioAula aoSalvar={criarAula} aoCancelar={() => setNovaAula(false)} />
      ) : (
        <button className="secundario" onClick={() => setNovaAula(true)}>
          + Nova aula
        </button>
      )}
    </section>
  );
}
