import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../contexts/useAuth.js';
import { chamarApi } from '../services/api.js';

export default function Painel() {
  const { usuario } = useAuth();
  const [meta, setMeta] = useState(undefined); // undefined = ainda carregando

  // O token vai automaticamente no cabeçalho (ver services/api.js)
  useEffect(() => {
    chamarApi('/metas/proxima')
      .then(setMeta)
      .catch(() => setMeta(null));
  }, []);

  const primeiroNome = usuario.nome.split(' ')[0];

  return (
    <>
      <h1>Olá, {primeiroNome}! 👋</h1>
      <p className="subtitulo">Bem-vindo ao seu painel de estudos.</p>

      <section className="cartao destaque">
        <h2>Próxima prova</h2>
        {meta === undefined && <p>Carregando…</p>}
        {meta === null && (
          <p>
            Nenhuma meta cadastrada ainda. <Link to="/metas" className="link-claro">Cadastrar meta</Link>
          </p>
        )}
        {meta && (
          <>
            <p className="contagem">
              {meta.status === 'hoje' ? (
                'É hoje! Boa prova!'
              ) : (
                <>
                  <strong>{meta.dias_restantes}</strong> dias
                </>
              )}
            </p>
            <p>
              para <strong>{meta.titulo}</strong>
              {meta.curso && ` · ${meta.curso}`}
            </p>
          </>
        )}
      </section>

      <section className="cartao">
        <h2>Em breve</h2>
        <p>Tarefas, calendário e gráficos de desempenho vão aparecer aqui.</p>
      </section>
    </>
  );
}
