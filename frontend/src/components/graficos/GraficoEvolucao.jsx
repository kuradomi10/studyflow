import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CORES } from '../../utils/cores.js';
import { formatarData, formatarPercentual } from '../../utils/formato.js';

// Caixa que aparece ao passar o mouse num ponto: mostra qual avaliação é
function Dica({ active, payload }) {
  if (!active || !payload?.length) return null;
  const a = payload[0].payload;
  return (
    <div className="dica-grafico">
      <strong>{a.titulo}</strong>
      <span>
        {a.materia} · {formatarData(a.data)}
      </span>
      <span>{formatarPercentual(a.percentual)}</span>
    </div>
  );
}

// Linha com o aproveitamento (%) de cada avaliação, em ordem de data (GET /avaliacoes)
export default function GraficoEvolucao({ avaliacoes }) {
  const dados = avaliacoes.map((a, indice) => ({ ...a, ordem: indice + 1 }));

  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={dados} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={CORES.borda} />
        <XAxis dataKey="ordem" tickFormatter={(i) => formatarData(dados[i - 1].data).slice(0, 5)} tickLine={false} axisLine={false} />
        <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tickLine={false} axisLine={false} />
        {/* Linha de referência: 60% costuma ser a média para aprovação */}
        <ReferenceLine y={60} stroke={CORES.alerta} strokeDasharray="4 4" />
        <Tooltip content={<Dica />} />
        <Line type="monotone" dataKey="percentual" stroke={CORES.principal} strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
