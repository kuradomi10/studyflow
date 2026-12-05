// 95 → "1h 35min" · 120 → "2h" · 40 → "40min"
export function formatarMinutos(total) {
  const horas = Math.floor(total / 60);
  const minutos = total % 60;
  if (horas === 0) return `${minutos}min`;
  if (minutos === 0) return `${horas}h`;
  return `${horas}h ${minutos}min`;
}
