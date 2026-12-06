import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../contexts/useAuth.js';
import { chamarApi } from '../services/api.js';
import { descreverPrazo, formatarMinutos } from '../utils/formato.js';
import GraficoEstudo from '../components/graficos/GraficoEstudo.jsx';
import GraficoMedias from '../components/graficos/GraficoMedias.jsx';
import GraficoEvolucao from '../components/graficos/GraficoEvolucao.jsx';

// Tudo o que o painel precisa, buscado ao mesmo tempo (Promise.all)
async function buscarPainel() {
  const [meta, pendentes, estudo, desempenho, avaliacoes] = await Promise.all([
    chamarApi('/metas/proxima'),
    chamarApi('/tarefas?concluida=false'),
    chamarApi('/sessoes/resumo'),
    chamarApi('/desempenho'),
    chamarApi('/avaliacoes'),
  ]);
  // "Para hoje" = atrasadas + as que vencem hoje (a API já devolve em ordem de urgência)
  const paraHoje = pendentes.filter((t) => t.prazo && t.dias_para_prazo <= 0);
  return { meta, paraHoje, totalPendentes: pendentes.length, estudo, desempenho, avaliacoes };
}

export default function Painel() {
  const { usuario } = useAuth();
  const [dados, setDados] = useState(null); // null = carregando
  const [erro, setErro] = useState('');

  useEffect(() => {
    buscarPainel()
      .then(setDados)
      .catch((e) => setErro(e.message));
  }, []);

  async function concluir(tarefa) {
    try {
      await chamarApi(`/tarefas/${tarefa.id}`, { metodo: 'PATCH', corpo: { concluida: true } });
      setDados(await buscarPainel());
    } catch (e) {
      setErro(e.message);
    }
  }

  const primeiroNome = usuario.nome.split(' ')[0];

  if (!dados) {
    return erro ? <p className="erro">{erro}</p> : <p className="sec">Carregando seu painel…</p>;
  }

  const { meta, paraHoje, totalPendentes, estudo, desempenho, avaliacoes } = dados;
  const temNotas = desempenho.some((m) => m.media_percentual !== null);

  return (
    <>
      <h1>Olá, {primeiroNome}! 👋</h1>
      <p className="subtitulo">Este é o resumo dos seus estudos.</p>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <div className="grade-painel">
        <section className="cartao destaque">
          <h2>Próxima prova</h2>
          {meta ? (
            <>
              <p className="contagem">
                {meta.status === 'hoje' ? (
                  'É hoje! Boa prova!'
                ) : (
                  <>
                    <strong>{meta.dias_restantes}</strong> {meta.dias_restantes === 1 ? 'dia' : 'dias'}
                  </>
                )}
              </p>
              <p>
                para <strong>{meta.titulo}</strong>
                {meta.curso && ` · ${meta.curso}`}
              </p>
            </>
          ) : (
            <p>
              Nenhuma meta cadastrada ainda.{' '}
              <Link to="/metas" className="link-claro">
                Cadastrar meta
              </Link>
            </p>
          )}
        </section>

        <section className="cartao">
          <h2>Esta semana</h2>
          <p className="numero-grande">{estudo.total_formatado}</p>
          <p className="sec pequeno">
            estudados em {estudo.dias_estudados} de 7 dias · média de {formatarMinutos(estudo.media_diaria_minutos)} por dia
          </p>
          <Link to="/estudo" className="pequeno">
            Registrar estudo →
          </Link>
        </section>
      </div>

      <section className="cartao">
        <div className="cartao-topo">
          <h2>Para hoje</h2>
          <Link to="/tarefas" className="pequeno">
            Ver todas ({totalPendentes} pendentes) →
          </Link>
        </div>
        {paraHoje.length === 0 ? (
          <p className="sec">Nada atrasado nem vencendo hoje. 🎉</p>
        ) : (
          <ul className="lista checklist">
            {paraHoje.map((t) => (
              <li key={t.id}>
                <label>
                  <input type="checkbox" checked={false} onChange={() => concluir(t)} />
                  <span className="lista-principal">
                    {t.titulo}
                    {t.materia && <span className="sec pequeno"> · {t.materia}</span>}
                  </span>
                </label>
                <span className={`prazo pequeno ${t.atrasada ? 'atrasada' : ''}`}>{descreverPrazo(t.dias_para_prazo)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grade-painel">
        <section className="cartao">
          <h2>Estudo nos últimos 7 dias</h2>
          <GraficoEstudo porDia={estudo.por_dia} />
        </section>

        <section className="cartao">
          <h2>Média por matéria</h2>
          {temNotas ? (
            <GraficoMedias materias={desempenho} />
          ) : (
            <p className="sec">
              Registre notas em <Link to="/materias">Matérias</Link> para ver o gráfico.
            </p>
          )}
        </section>
      </div>

      {avaliacoes.length >= 2 && (
        <section className="cartao">
          <h2>Evolução das notas</h2>
          <p className="sec pequeno legenda">Aproveitamento de cada avaliação · a linha tracejada marca 60%</p>
          <GraficoEvolucao avaliacoes={avaliacoes} />
        </section>
      )}
    </>
  );
}
