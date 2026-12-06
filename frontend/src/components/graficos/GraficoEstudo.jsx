import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CORES } from '../../utils/cores.js';
import { formatarData, formatarMinutos } from '../../utils/formato.js';

const NOMES_DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const diaDaSemana = (iso) => NOMES_DIAS[new Date(`${iso}T12:00:00`).getDay()];

// Barras com os minutos estudados em cada dia (dados de GET /sessoes/resumo)
export default function GraficoEstudo({ porDia }) {
  return (
    // ResponsiveContainer faz o gráfico ocupar a largura do cartão
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={porDia} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={CORES.borda} />
        <XAxis dataKey="data" tickFormatter={diaDaSemana} tickLine={false} axisLine={false} />
        <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip
          cursor={{ fill: '#f5f6fb' }}
          labelFormatter={formatarData}
          formatter={(minutos) => [formatarMinutos(minutos), 'Estudo']}
        />
        <Bar dataKey="minutos" fill={CORES.principal} radius={[6, 6, 0, 0]} maxBarSize={40} />
      </BarChart>
    </ResponsiveContainer>
  );
}
