// As mesmas cores do index.css, em hexadecimal.
// Os gráficos (SVG do Recharts) recebem a cor como valor direto, não como variável CSS.
export const CORES = {
  principal: '#4f46e5',
  sucesso: '#16a34a',
  alerta: '#d97706',
  erro: '#b42318',
  borda: '#e2e4ee',
  textoSuave: '#6b7085',
};

// Mesma regra de corDaMedia (formato.js): ≥80 verde, ≥60 azul, abaixo disso amarelo
export function corHexDaMedia(valor) {
  if (valor >= 80) return CORES.sucesso;
  if (valor >= 60) return CORES.principal;
  return CORES.alerta;
}
