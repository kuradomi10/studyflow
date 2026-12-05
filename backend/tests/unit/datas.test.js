// TESTES UNITÁRIOS: testam uma função sozinha, sem servidor nem banco.
// Estrutura: describe (grupo) → it (um caso) → expect (o que deveria acontecer)
import { describe, it, expect } from 'vitest';
import { ehDataValida, diasEntre, somarDias, hojeNoFuso } from '../../src/utils/datas.js';

describe('ehDataValida', () => {
  it('aceita datas reais no formato AAAA-MM-DD', () => {
    expect(ehDataValida('2026-12-05')).toBe(true);
    expect(ehDataValida('2028-02-29')).toBe(true); // 2028 é bissexto
  });

  it('recusa datas que não existem', () => {
    expect(ehDataValida('2027-02-29')).toBe(false); // 2027 não é bissexto
    expect(ehDataValida('2026-02-30')).toBe(false);
    expect(ehDataValida('2026-13-01')).toBe(false);
  });

  it('recusa outros formatos e tipos', () => {
    expect(ehDataValida('05/12/2026')).toBe(false);
    expect(ehDataValida('2026-1-5')).toBe(false);
    expect(ehDataValida(20261205)).toBe(false);
    expect(ehDataValida(undefined)).toBe(false);
  });
});

describe('diasEntre', () => {
  it('conta os dias entre duas datas', () => {
    expect(diasEntre('2026-12-05', '2026-12-25')).toBe(20);
    expect(diasEntre('2026-12-05', '2027-11-07')).toBe(337);
  });

  it('dá zero para a mesma data e negativo para o passado', () => {
    expect(diasEntre('2026-12-05', '2026-12-05')).toBe(0);
    expect(diasEntre('2026-12-05', '2026-12-04')).toBe(-1);
  });

  it('acerta virada de ano e ano bissexto', () => {
    expect(diasEntre('2026-12-31', '2027-01-01')).toBe(1);
    expect(diasEntre('2028-02-28', '2028-03-01')).toBe(2);
    expect(diasEntre('2027-02-28', '2027-03-01')).toBe(1);
  });
});

describe('somarDias', () => {
  it('soma e subtrai dias, inclusive virando mês e ano', () => {
    expect(somarDias('2026-12-30', 3)).toBe('2027-01-02');
    expect(somarDias('2026-03-01', -1)).toBe('2026-02-28');
    expect(somarDias('2026-12-05', 0)).toBe('2026-12-05');
  });
});

describe('hojeNoFuso', () => {
  it('usa o dia do Brasil, mesmo quando em UTC já é o dia seguinte', () => {
    // 02:30 em UTC do dia 6 = 23:30 do dia 5 em São Paulo
    const momento = new Date('2026-12-06T02:30:00Z');
    expect(hojeNoFuso('America/Sao_Paulo', momento)).toBe('2026-12-05');
    expect(hojeNoFuso('UTC', momento)).toBe('2026-12-06');
  });
});
