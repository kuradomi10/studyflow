// Barra de progresso de um curso, com o texto "3 de 8 aulas · 38%"
export default function BarraProgresso({ concluidas, total, percentual }) {
  const completo = total > 0 && concluidas === total;
  return (
    <div className="progresso-curso">
      <div
        className="barra"
        role="progressbar"
        aria-valuenow={percentual}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progresso no curso"
      >
        <div style={{ width: `${percentual}%`, background: completo ? 'var(--cor-sucesso)' : 'var(--cor-principal)' }} />
      </div>
      <span className="sec pequeno">
        {concluidas} de {total} {total === 1 ? 'aula' : 'aulas'} · {percentual}%
      </span>
    </div>
  );
}

