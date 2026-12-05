import { useEffect, useState } from 'react';
import { chamarApi } from '../services/api.js';
import { formatarData, formatarMinutos, hojeISO } from '../utils/formato.js';

// Atalhos de duração comuns (25 = um pomodoro)
const ATALHOS = [25, 50, 90];

const NOMES_DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

// "2026-12-05" → "sáb" (o T12:00 evita que o fuso horário mude o dia)
const diaDaSemana = (iso) => NOMES_DIAS[new Date(`${iso}T12:00:00`).getDay()];

const formularioVazio = () => ({ materia_id: '', duracao_minutos: '', data: hojeISO(), observacao: '' });

// Resumo dos últimos 7 dias + as últimas sessões, juntos
async function buscarDados() {
  const [resumo, sessoes] = await Promise.all([chamarApi('/sessoes/resumo'), chamarApi('/sessoes')]);
  return { resumo, sessoes: sessoes.slice(0, 15) };
}

export default function Estudo() {
  const [dados, setDados] = useState(null); // null = carregando
  const [materias, setMaterias] = useState([]);
  const [campos, setCampos] = useState(formularioVazio);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    buscarDados()
      .then(setDados)
      .catch((e) => setErro(e.message));
    chamarApi('/materias')
      .then(setMaterias)
      .catch(() => {});
  }, []);

  const carregar = async () => setDados(await buscarDados());

  const aoDigitar = (e) => setCampos({ ...campos, [e.target.name]: e.target.value });

  async function registrar(evento) {
    evento.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      await chamarApi('/sessoes', {
        metodo: 'POST',
        corpo: {
          duracao_minutos: Number(campos.duracao_minutos),
          data: campos.data,
          materia_id: campos.materia_id ? Number(campos.materia_id) : null,
          observacao: campos.observacao.trim() || null,
        },
      });
      // Mantém a matéria escolhida: é comum registrar várias seguidas da mesma
      setCampos({ ...formularioVazio(), materia_id: campos.materia_id });
      await carregar();
    } catch (e) {
      setErro(e.message);
    } finally {
      setEnviando(false);
    }
  }

  async function apagar(sessao) {
    if (!window.confirm(`Apagar a sessão de ${sessao.duracao_formatada} em ${formatarData(sessao.data)}?`)) return;
    try {
      await chamarApi(`/sessoes/${sessao.id}`, { metodo: 'DELETE' });
      await carregar();
    } catch (e) {
      setErro(e.message);
    }
  }

  const resumo = dados?.resumo;
  // O dia com mais estudo vira 100% da altura; os outros ficam proporcionais
  const maiorDia = resumo ? Math.max(...resumo.por_dia.map((d) => d.minutos), 1) : 1;

  return (
    <>
      <h1>Estudo</h1>
      <p className="subtitulo">Registre o tempo que você estudou e acompanhe sua constância.</p>

      <form className="cartao formulario-grade formulario-estudo" onSubmit={registrar}>
        <label className="largo-2">
          Matéria
          <select name="materia_id" value={campos.materia_id} onChange={aoDigitar}>
            <option value="">Nenhuma</option>
            {materias.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Minutos
          <input
            name="duracao_minutos"
            type="number"
            min="1"
            max="1440"
            step="1"
            value={campos.duracao_minutos}
            onChange={aoDigitar}
            required
          />
        </label>
        <label>
          Data
          <input name="data" type="date" max={hojeISO()} value={campos.data} onChange={aoDigitar} required />
        </label>
        <div className="atalhos largo-2">
          {ATALHOS.map((min) => (
            <button
              key={min}
              type="button"
              className={`secundario ${Number(campos.duracao_minutos) === min ? 'ativo' : ''}`}
              onClick={() => setCampos({ ...campos, duracao_minutos: String(min) })}
            >
              {formatarMinutos(min)}
            </button>
          ))}
        </div>
        <label className="largo-2">
          <span className="sr-only">Observação</span>
          <input name="observacao" value={campos.observacao} onChange={aoDigitar} placeholder="O que você estudou? (opcional)" />
        </label>
        <div className="acoes">
          <button type="submit" disabled={enviando}>
            Registrar estudo
          </button>
        </div>
      </form>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      {!dados && !erro && <p className="sec">Carregando…</p>}

      {resumo && (
        <>
          <div className="numeros">
            <div className="cartao">
              <h2>Últimos 7 dias</h2>
              <p className="numero-grande">{resumo.total_formatado}</p>
            </div>
            <div className="cartao">
              <h2>Dias estudados</h2>
              <p className="numero-grande">{resumo.dias_estudados} de 7</p>
            </div>
            <div className="cartao">
              <h2>Média por dia</h2>
              <p className="numero-grande">{formatarMinutos(resumo.media_diaria_minutos)}</p>
            </div>
          </div>

          <section className="cartao">
            <h2>Minutos por dia</h2>
            {/* Gráfico de barras feito só com CSS: a altura de cada barra é proporcional */}
            <div className="grafico-dias">
              {resumo.por_dia.map((d) => (
                <div key={d.data} className="coluna-dia" title={`${formatarData(d.data)}: ${formatarMinutos(d.minutos)}`}>
                  <span className="pequeno sec">{d.minutos > 0 ? formatarMinutos(d.minutos) : ''}</span>
                  <div className="trilho">
                    <div style={{ height: `${(d.minutos / maiorDia) * 100}%` }} />
                  </div>
                  <span className="pequeno sec">{diaDaSemana(d.data)}</span>
                </div>
              ))}
            </div>
          </section>

          {resumo.por_materia.length > 0 && (
            <section className="cartao">
              <h2>Por matéria</h2>
              <ul className="lista">
                {resumo.por_materia.map((m) => (
                  <li key={m.materia_id ?? 'sem'} className="linha-materia">
                    <span className="lista-principal">{m.materia}</span>
                    <div className="barra">
                      <div style={{ width: `${m.percentual}%`, background: 'var(--cor-principal)' }} />
                    </div>
                    <span className="nota">{m.formatado}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="cartao">
            <h2>Sessões recentes</h2>
            {dados.sessoes.length === 0 && <p className="sec">Nenhuma sessão registrada ainda.</p>}
            <ul className="lista">
              {dados.sessoes.map((s) => (
                <li key={s.id}>
                  <span className="sec pequeno">{formatarData(s.data)}</span>
                  <span className="lista-principal">
                    {s.materia ?? 'Sem matéria'}
                    {s.observacao && <span className="sec pequeno"> · {s.observacao}</span>}
                  </span>
                  <span className="nota">{s.duracao_formatada}</span>
                  <button className="botao-icone" onClick={() => apagar(s)} aria-label={`Apagar sessão de ${formatarData(s.data)}`}>
                    ×
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
