import { describe, expect, it } from 'vitest';
import { ETAPAS } from '../../config/concurso';
import { avanceEtapas, estadosEtapas, etapaActual, type Etapa } from './etapas';

const en = (iso: string): number => Date.parse(iso);

const etapas: Etapa[] = [
  { id: 'a', inicio: '2026-12-07T00:00:00-05:00', fin: '2026-12-25T23:59:59-05:00' },
  { id: 'b', inicio: '2026-12-25T00:00:00-05:00', fin: '2026-12-29T23:59:59-05:00' },
  { id: 'c', inicio: null, fin: null },
  { id: 'd', inicio: '2027-01-04T00:00:00-05:00', fin: '2027-01-04T23:59:59-05:00' },
];

describe('etapaActual', () => {
  it('el día compartido manda la primera etapa hasta que termina', () => {
    expect(etapaActual(etapas, en('2026-12-25T23:59:59-05:00'))).toBe(0);
    expect(etapaActual(etapas, en('2026-12-26T00:00:00-05:00'))).toBe(1);
  });

  it('devuelve -1 antes de empezar, entre etapas y al terminar todo', () => {
    expect(etapaActual(etapas, en('2026-12-01T00:00:00-05:00'))).toBe(-1);
    expect(etapaActual(etapas, en('2026-12-31T00:00:00-05:00'))).toBe(-1);
    expect(etapaActual(etapas, en('2027-01-05T00:00:00-05:00'))).toBe(-1);
  });
});

describe('estadosEtapas', () => {
  it('no activa ni completa las etapas sin fechas mientras no quedan atrás', () => {
    expect(estadosEtapas(etapas, en('2026-12-31T00:00:00-05:00'))).toEqual([
      'hecha',
      'hecha',
      'futura',
      'futura',
    ]);
  });

  it('da por hechas las etapas sin fechas cuando empieza una posterior', () => {
    expect(estadosEtapas(etapas, en('2027-01-04T10:00:00-05:00'))).toEqual([
      'hecha',
      'hecha',
      'hecha',
      'actual',
    ]);
  });

  it('marca todo hecho al terminar y todo futuro antes de empezar', () => {
    expect(new Set(estadosEtapas(etapas, en('2027-01-05T00:00:00-05:00')))).toEqual(
      new Set(['hecha']),
    );
    expect(new Set(estadosEtapas(etapas, en('2026-12-01T00:00:00-05:00')))).toEqual(
      new Set(['futura']),
    );
  });

  it('con la configuración real coincide con el diseño durante la recepción', () => {
    expect(estadosEtapas(ETAPAS, en('2026-12-14T12:00:00-05:00'))).toEqual([
      'hecha',
      'actual',
      'futura',
      'futura',
      'futura',
      'futura',
    ]);
  });
});

describe('avanceEtapas', () => {
  it('llega a la etapa en curso, o a la última hecha si no hay ninguna', () => {
    expect(avanceEtapas(['hecha', 'actual', 'futura'])).toBe(1);
    expect(avanceEtapas(['hecha', 'hecha', 'futura'])).toBe(1);
    expect(avanceEtapas(['futura', 'futura', 'futura'])).toBe(0);
  });
});
