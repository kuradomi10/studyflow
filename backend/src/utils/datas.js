// Funções de data usadas em várias rotas.
//
// Guardamos datas como texto AAAA-MM-DD (ex: "2027-11-07"), sem horário.
// Para contar dias, convertemos para UTC à meia-noite: assim o horário de verão
// e o fuso do servidor não "comem" ou "somam" um dia na conta.

const UM_DIA_EM_MS = 24 * 60 * 60 * 1000;

// O "hoje" do aluno é o do Brasil, não o do servidor (que pode estar em outro país).
export const FUSO_PADRAO = 'America/Sao_Paulo';

// Aceita só datas reais no formato AAAA-MM-DD (recusa 2026-02-30, por exemplo)
export function ehDataValida(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const data = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === texto;
}

// Data de hoje (AAAA-MM-DD) num fuso horário.
// O formato 'en-CA' do Intl já escreve a data como AAAA-MM-DD.
export function hojeNoFuso(fuso = FUSO_PADRAO, agora = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: fuso }).format(agora);
}

// Soma (ou subtrai, se negativo) dias a uma data AAAA-MM-DD.
// Ex: somarDias('2026-12-30', 3) → '2027-01-02'
export function somarDias(data, dias) {
  const ms = Date.parse(`${data}T00:00:00Z`) + dias * UM_DIA_EM_MS;
  return new Date(ms).toISOString().slice(0, 10);
}

// Quantos dias de "inicio" até "fim" (negativo se "fim" já passou).
// Ex: diasEntre('2026-12-05', '2026-12-25') → 20
export function diasEntre(inicio, fim) {
  const a = Date.parse(`${inicio}T00:00:00Z`);
  const b = Date.parse(`${fim}T00:00:00Z`);
  return Math.round((b - a) / UM_DIA_EM_MS);
}
