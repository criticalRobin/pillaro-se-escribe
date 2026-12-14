import { describe, expect, it } from 'vitest';
import { CIERRE_POSTULACIONES, INICIO_GALA } from '../../config/concurso';
import { faseConcurso, tiempoRestante } from './contador';

const fase = (iso: string) => faseConcurso(Date.parse(iso), CIERRE_POSTULACIONES, INICIO_GALA);

describe('faseConcurso', () => {
  it('sigue abierta hasta las 23:59:59 de Ecuador', () => {
    expect(fase('2026-12-25T23:59:59-05:00')).toBe('abierta');
    expect(fase('2026-12-26T04:59:59Z')).toBe('abierta');
  });

  it('cierra un segundo después', () => {
    expect(fase('2026-12-26T00:00:00-05:00')).toBe('cerrada');
  });

  it('termina cuando empieza la gala', () => {
    expect(fase('2027-01-04T09:29:59-05:00')).toBe('cerrada');
    expect(fase('2027-01-04T09:30:00-05:00')).toBe('finalizada');
  });
});

describe('tiempoRestante', () => {
  const meta = '2026-12-25T23:59:59-05:00';

  it('separa días, horas, minutos y segundos con dos cifras', () => {
    expect(tiempoRestante(Date.parse('2026-12-14T21:57:56-05:00'), meta)).toEqual({
      dias: '11',
      horas: '02',
      minutos: '02',
      segundos: '03',
    });
  });

  it('se queda en cero después de la meta', () => {
    expect(tiempoRestante(Date.parse(meta) + 5_000, meta)).toEqual({
      dias: '00',
      horas: '00',
      minutos: '00',
      segundos: '00',
    });
  });
});
