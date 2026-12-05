import { describe, it, expect } from 'vitest';
import { formatarMinutos } from '../../src/utils/tempo.js';

describe('formatarMinutos', () => {
  it('mostra só minutos quando é menos de 1 hora', () => {
    expect(formatarMinutos(40)).toBe('40min');
    expect(formatarMinutos(0)).toBe('0min');
  });

  it('mostra só horas quando é hora cheia', () => {
    expect(formatarMinutos(120)).toBe('2h');
  });

  it('mostra horas e minutos', () => {
    expect(formatarMinutos(95)).toBe('1h 35min');
    expect(formatarMinutos(210)).toBe('3h 30min');
  });
});
