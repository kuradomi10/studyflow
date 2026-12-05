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

// Dias até o prazo (calculado pela API) → texto amigável
// -2 → "atrasada há 2 dias", 0 → "vence hoje", 1 → "vence amanhã", 5 → "vence em 5 dias"
export function descreverPrazo(dias) {
  if (dias < -1) return `atrasada há ${-dias} dias`;
  if (dias === -1) return 'atrasada desde ontem';
  if (dias === 0) return 'vence hoje';
  if (dias === 1) return 'vence amanhã';
  return `vence em ${dias} dias`;
}

// 95 → "1h 35min" · 120 → "2h" · 40 → "40min" (mesma regra do back-end)
export function formatarMinutos(total) {
  const horas = Math.floor(total / 60);
  const minutos = total % 60;
  if (horas === 0) return `${minutos}min`;
  if (minutos === 0) return `${horas}h`;
  return `${horas}h ${minutos}min`;
}
