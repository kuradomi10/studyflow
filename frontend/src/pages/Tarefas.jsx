import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { chamarApi } from '../services/api.js';
import { descreverPrazo } from '../utils/formato.js';

// Cada aba vira um filtro da API (GET /tarefas?...)
const FILTROS = {
  pendentes: { nome: 'Pendentes', query: 'concluida=false' },
  atrasadas: { nome: 'Atrasadas', query: 'periodo=atrasadas' },
  hoje: { nome: 'Hoje', query: 'periodo=hoje&concluida=false' },
  semana: { nome: 'Próximos 7 dias', query: 'periodo=semana&concluida=false' },
  concluidas: { nome: 'Concluídas', query: 'concluida=true' },
  todas: { nome: 'Todas', query: '' },
};

const PRIORIDADES = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };

const MENSAGEM_VAZIA = {
  pendentes: 'Nada pendente. Crie uma tarefa para organizar seus estudos.',
  atrasadas: 'Nenhuma tarefa atrasada. Continue assim!',
  hoje: 'Nenhuma tarefa para hoje.',
  semana: 'Nenhuma tarefa para os próximos 7 dias.',
  concluidas: 'Você ainda não concluiu nenhuma tarefa.',
  todas: 'Você ainda não tem tarefas.',
};

const formularioVazio = () => ({ titulo: '', materia_id: '', prazo: '', prioridade: 'media' });

const buscarTarefas = (filtro) => chamarApi(`/tarefas?${FILTROS[filtro].query}`);

export default function Tarefas() {
  // O filtro fica na URL (/tarefas?filtro=hoje): dá para recarregar a página
  // ou mandar o link e a mesma aba continua selecionada.
  const [parametros, setParametros] = useSearchParams();
  const filtro = FILTROS[parametros.get('filtro')] ? parametros.get('filtro') : 'pendentes';

  const [tarefas, setTarefas] = useState(null); // null = carregando
  const [materias, setMaterias] = useState([]);
  const [campos, setCampos] = useState(formularioVazio);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  // Busca as tarefas sempre que o filtro muda
  useEffect(() => {
    let ignorar = false;
    buscarTarefas(filtro)
      .then((lista) => !ignorar && setTarefas(lista))
      .catch((e) => !ignorar && setErro(e.message));
    return () => {
      ignorar = true;
    };
  }, [filtro]);

  // As matérias (para o seletor do formulário) só precisam ser buscadas uma vez
  useEffect(() => {
    chamarApi('/materias')
      .then(setMaterias)
      .catch(() => {});
  }, []);

  const carregar = async () => setTarefas(await buscarTarefas(filtro));

  function trocarFiltro(novo) {
    setTarefas(null);
    setParametros(novo === 'pendentes' ? {} : { filtro: novo });
  }

  const aoDigitar = (e) => setCampos({ ...campos, [e.target.name]: e.target.value });

  // Envolve cada ação: limpa o erro, executa e recarrega a lista
  async function executar(acao) {
    setErro('');
    try {
      await acao();
      await carregar();
    } catch (e) {
      setErro(e.message);
    }
  }

  async function criar(evento) {
    evento.preventDefault();
    setEnviando(true);
    await executar(async () => {
      await chamarApi('/tarefas', {
        metodo: 'POST',
        corpo: {
          titulo: campos.titulo,
          prioridade: campos.prioridade,
          // Campo vazio no formulário = "sem matéria" / "sem prazo" (null na API)
          materia_id: campos.materia_id ? Number(campos.materia_id) : null,
          prazo: campos.prazo || null,
        },
      });
      setCampos(formularioVazio());
    });
    setEnviando(false);
  }

  const alternar = (tarefa) =>
    executar(() => chamarApi(`/tarefas/${tarefa.id}`, { metodo: 'PATCH', corpo: { concluida: !tarefa.concluida } }));

  const apagar = (tarefa) => {
    if (!window.confirm(`Apagar a tarefa "${tarefa.titulo}"?`)) return;
    executar(() => chamarApi(`/tarefas/${tarefa.id}`, { metodo: 'DELETE' }));
  };

  return (
    <>
      <h1>Tarefas</h1>
      <p className="subtitulo">O que você precisa fazer, com prazo e prioridade.</p>

      <form className="cartao formulario-tarefa" onSubmit={criar}>
        <input
          name="titulo"
          value={campos.titulo}
          onChange={aoDigitar}
          placeholder="Nova tarefa, como Lista de exercícios de funções"
          aria-label="Título da tarefa"
          required
        />
        <div className="formulario-tarefa-linha">
          <label>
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
            Prazo
            <input name="prazo" type="date" value={campos.prazo} onChange={aoDigitar} />
          </label>
          <label>
            Prioridade
            <select name="prioridade" value={campos.prioridade} onChange={aoDigitar}>
              {Object.entries(PRIORIDADES).map(([valor, nome]) => (
                <option key={valor} value={valor}>
                  {nome}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={enviando}>
            Adicionar
          </button>
        </div>
      </form>

      <nav className="abas" aria-label="Filtrar tarefas">
        {Object.entries(FILTROS).map(([chave, { nome }]) => (
          <button
            key={chave}
            className={chave === filtro ? 'ativa' : ''}
            aria-pressed={chave === filtro}
            onClick={() => trocarFiltro(chave)}
          >
            {nome}
          </button>
        ))}
      </nav>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <section className="cartao">
        {tarefas === null && <p className="sec">Carregando…</p>}
        {tarefas?.length === 0 && <p className="sec">{MENSAGEM_VAZIA[filtro]}</p>}

        <ul className="lista checklist">
          {tarefas?.map((t) => (
            <li key={t.id}>
              <label className={t.concluida ? 'feito' : ''}>
                <input type="checkbox" checked={t.concluida} onChange={() => alternar(t)} />
                <span className="lista-principal">
                  {t.titulo}
                  {t.materia && <span className="sec pequeno"> · {t.materia}</span>}
                </span>
              </label>
              {t.prazo && !t.concluida && (
                <span className={`prazo pequeno ${t.atrasada ? 'atrasada' : ''}`}>{descreverPrazo(t.dias_para_prazo)}</span>
              )}
              <span className={`etiqueta prioridade-${t.prioridade}`}>{PRIORIDADES[t.prioridade]}</span>
              <button className="botao-icone" onClick={() => apagar(t)} aria-label={`Apagar ${t.titulo}`}>
                ×
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
