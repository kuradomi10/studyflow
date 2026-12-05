import { useState } from 'react';
import { chamarApi } from '../../services/api.js';

// Checklist de conteúdos de uma matéria: adicionar, marcar como revisado e apagar.
export default function SecaoConteudos({ materiaId, conteudos, aoMudar }) {
  const [novoTitulo, setNovoTitulo] = useState('');
  const [erro, setErro] = useState('');

  const revisados = conteudos.filter((c) => c.revisado).length;
  const progresso = conteudos.length ? Math.round((revisados / conteudos.length) * 100) : 0;

  // Envolve cada ação: limpa o erro, executa e recarrega a página
  async function executar(acao) {
    setErro('');
    try {
      await acao();
      await aoMudar();
    } catch (e) {
      setErro(e.message);
    }
  }

  function adicionar(evento) {
    evento.preventDefault();
    executar(async () => {
      await chamarApi('/conteudos', { metodo: 'POST', corpo: { materia_id: materiaId, titulo: novoTitulo } });
      setNovoTitulo('');
    });
  }

  // PATCH: manda só o campo que mudou
  const alternar = (conteudo) =>
    executar(() =>
      chamarApi(`/conteudos/${conteudo.id}`, { metodo: 'PATCH', corpo: { revisado: !conteudo.revisado } }),
    );

  const apagar = (conteudo) =>
    executar(() => chamarApi(`/conteudos/${conteudo.id}`, { metodo: 'DELETE' }));

  return (
    <section className="cartao">
      <div className="cartao-topo">
        <h2>Conteúdos</h2>
        {conteudos.length > 0 && (
          <span className="sec pequeno">
            {revisados} de {conteudos.length} revisados
          </span>
        )}
      </div>

      {conteudos.length > 0 && (
        <div className="barra" style={{ marginBottom: '0.75rem' }}>
          <div style={{ width: `${progresso}%`, background: 'var(--cor-sucesso)' }} />
        </div>
      )}

      <ul className="lista checklist">
        {conteudos.map((c) => (
          <li key={c.id}>
            <label className={c.revisado ? 'feito' : ''}>
              <input type="checkbox" checked={c.revisado} onChange={() => alternar(c)} />
              {c.titulo}
            </label>
            <button className="botao-icone" onClick={() => apagar(c)} aria-label={`Apagar ${c.titulo}`}>
              ×
            </button>
          </li>
        ))}
      </ul>

      <form className="linha-form" onSubmit={adicionar}>
        <input
          value={novoTitulo}
          onChange={(e) => setNovoTitulo(e.target.value)}
          placeholder="Novo conteúdo, como Logaritmos"
          aria-label="Novo conteúdo"
          required
        />
        <button type="submit" className="secundario">
          Adicionar
        </button>
      </form>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
    </section>
  );
}
