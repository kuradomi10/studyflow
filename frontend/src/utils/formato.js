// Pequenas funções de formatação usadas em várias telas.

// 74.2 → "74,2%" (vírgula brasileira); null → "—"
export function formatarPercentual(valor) {
  if (valor === null || valor === undefined) return '—';
  return `${valor.toLocaleString('pt-BR')}%`;
}

// 8.5 → "8,5"
export function formatarNumero(valor) {
  return valor.toLocaleString('pt-BR');
}

// "2026-12-05" → "05/12/2026"
export function formatarData(iso) {
  const [ano, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${ano}`;
}

// Data de hoje no Brasil, no formato AAAA-MM-DD (o mesmo que a API usa)
export function hojeISO() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

// Cor da média: verde (bom), azul (ok), amarelo (atenção)
export function corDaMedia(valor) {
  if (valor === null || valor === undefined) return 'var(--cor-borda)';
  if (valor >= 80) return 'var(--cor-sucesso)';
  if (valor >= 60) return 'var(--cor-principal)';
  return 'var(--cor-alerta)';
}
