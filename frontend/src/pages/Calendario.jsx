import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { chamarApi } from '../services/api.js';
import { formatarData, hojeISO } from '../utils/formato.js';

const DIAS_DA_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const TIPOS = {
  meta: { nome: 'Prova', link: '/metas' },
  avaliacao: { nome: 'Avaliação', link: '/materias' },
  tarefa: { nome: 'Tarefa', link: '/tarefas' },
  estudo: { nome: 'Estudo', link: '/estudo' },
};

const MAXIMO_NA_CELULA = 3;

// "2026-12" + 1 → "2027-01"
function somarMeses(mes, quantidade) {
  const [ano, numero] = mes.split('-').map(Number);
  const data = new Date(ano, numero - 1 + quantidade, 1);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
}

// "2026-12" → "dezembro de 2026"
function nomeDoMes(mes) {
  const [ano, numero] = mes.split('-').map(Number);
  const texto = new Date(ano, numero - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return texto.charAt(0).toUpperCase() + texto.slice(1); // só a primeira letra maiúscula
}

// Monta as células da grade: espaços vazios até o dia da semana do dia 1, depois os dias do mês
function montarGrade(mes) {
  const [ano, numero] = mes.split('-').map(Number);
  const primeiroDiaDaSemana = new Date(ano, numero - 1, 1).getDay(); // 0 = domingo
  const diasNoMes = new Date(ano, numero, 0).getDate(); // dia 0 do mês seguinte = último dia deste
  const celulas = Array(primeiroDiaDaSemana).fill(null);
  for (let dia = 1; dia <= diasNoMes; dia++) {
    celulas.push(`${mes}-${String(dia).padStart(2, '0')}`);
  }
  return celulas;
}

export default function Calendario() {
  const hoje = hojeISO();
  const [parametros, setParametros] = useSearchParams();
  const mesDaUrl = parametros.get('mes');
  const mes = /^\d{4}-(0[1-9]|1[0-2])$/.test(mesDaUrl ?? '') ? mesDaUrl : hoje.slice(0, 7);

  const [calendario, setCalendario] = useState(null);
  const [diaEscolhido, setDiaEscolhido] = useState(hoje);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let ignorar = false;
    chamarApi(`/calendario?mes=${mes}`)
      .then((resposta) => !ignorar && setCalendario(resposta))
      .catch((e) => !ignorar && setErro(e.message));
    return () => {
      ignorar = true;
    };
  }, [mes]);

  function irPara(novoMes) {
    setCalendario(null);
    setParametros(novoMes === hoje.slice(0, 7) ? {} : { mes: novoMes });
    // Ao trocar de mês, seleciona o dia 1 (ou hoje, se for o mês atual)
    setDiaEscolhido(novoMes === hoje.slice(0, 7) ? hoje : `${novoMes}-01`);
  }

  // Agrupa os eventos por data: { "2026-12-05": [evento, evento], ... }
  const eventosPorDia = {};
  for (const evento of calendario?.eventos ?? []) {
    (eventosPorDia[evento.data] ??= []).push(evento);
  }
  const eventosDoDia = eventosPorDia[diaEscolhido] ?? [];

  return (
    <>
      <div className="cabecalho-pagina">
        <div>
          <h1>Calendário</h1>
          <p className="subtitulo">Provas, avaliações, prazos e dias de estudo em um só lugar.</p>
        </div>
      </div>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <section className="cartao">
        <div className="cartao-topo navegacao-mes">
          <button className="secundario" onClick={() => irPara(somarMeses(mes, -1))} aria-label="Mês anterior">
            ←
          </button>
          <strong className="nome-mes">{nomeDoMes(mes)}</strong>
          <div className="acoes">
            {mes !== hoje.slice(0, 7) && (
              <button className="secundario" onClick={() => irPara(hoje.slice(0, 7))}>
                Hoje
              </button>
            )}
            <button className="secundario" onClick={() => irPara(somarMeses(mes, 1))} aria-label="Próximo mês">
              →
            </button>
          </div>
        </div>

        <div className="grade-calendario" aria-busy={!calendario}>
          {DIAS_DA_SEMANA.map((d) => (
            <div key={d} className="cabecalho-dia">
              {d}
            </div>
          ))}
          {montarGrade(mes).map((data, i) => {
            if (!data) return <div key={`vazio-${i}`} />;
            const eventos = eventosPorDia[data] ?? [];
            const classes = ['dia', data === hoje && 'hoje', data === diaEscolhido && 'escolhido'].filter(Boolean).join(' ');
            return (
              <button
                key={data}
                className={classes}
                onClick={() => setDiaEscolhido(data)}
                aria-label={`${formatarData(data)}: ${eventos.length} eventos`}
                aria-pressed={data === diaEscolhido}
              >
                <span className="numero-dia">{Number(data.slice(8))}</span>
                {eventos.slice(0, MAXIMO_NA_CELULA).map((e, j) => (
                  <span key={j} className={`marcador marcador-${e.tipo} ${e.concluida ? 'feito' : ''}`}>
                    {e.titulo}
                  </span>
                ))}
                {eventos.length > MAXIMO_NA_CELULA && (
                  <span className="mais pequeno">+{eventos.length - MAXIMO_NA_CELULA}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="legenda-calendario pequeno">
          {Object.entries(TIPOS).map(([tipo, { nome }]) => (
            <span key={tipo}>
              <i className={`bolinha marcador-${tipo}`} /> {nome}
            </span>
          ))}
        </div>
      </section>

      <section className="cartao">
        <h2>{formatarData(diaEscolhido)}</h2>
        {eventosDoDia.length === 0 && <p className="sec">Nada marcado para este dia.</p>}
        <ul className="lista">
          {eventosDoDia.map((e, i) => (
            <li key={i}>
              <span className={`etiqueta marcador-${e.tipo}`}>{TIPOS[e.tipo].nome}</span>
              <span className={`lista-principal ${e.concluida ? 'riscado' : ''}`}>
                {e.titulo}
                {e.materia && <span className="sec pequeno"> · {e.materia}</span>}
              </span>
              {e.detalhe && <span className="sec pequeno">{e.detalhe}</span>}
              <Link to={TIPOS[e.tipo].link} className="pequeno">
                abrir
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
