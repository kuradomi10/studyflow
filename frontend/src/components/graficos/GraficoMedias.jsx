import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CORES, corHexDaMedia } from '../../utils/cores.js';
import { formatarPercentual } from '../../utils/formato.js';

// Barras horizontais com a média de cada matéria (dados de GET /desempenho)
export default function GraficoMedias({ materias }) {
  // Só entram matérias que já têm nota; da maior para a menor média
  const dados = materias
    .filter((m) => m.media_percentual !== null)
    .sort((a, b) => b.media_percentual - a.media_percentual);

  return (
    <ResponsiveContainer width="100%" height={Math.max(dados.length * 44, 90)}>
      <BarChart data={dados} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid horizontal={false} stroke={CORES.borda} />
        <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} tickLine={false} axisLine={false} />
        <YAxis type="category" dataKey="materia" width={100} tickLine={false} axisLine={false} />
        <Tooltip cursor={{ fill: '#f5f6fb' }} formatter={(v) => [formatarPercentual(v), 'Média']} />
        <Bar dataKey="media_percentual" radius={[0, 6, 6, 0]} maxBarSize={24}>
          {/* Cell: uma cor diferente para cada barra, conforme a média */}
          {dados.map((m) => (
            <Cell key={m.materia_id} fill={corHexDaMedia(m.media_percentual)} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
