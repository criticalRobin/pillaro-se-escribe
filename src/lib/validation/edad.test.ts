import { describe, expect, it } from 'vitest';
import { edadEn, edadPermitida, fechaEcuador, fechaExiste, requiereRepresentante } from './edad';

describe('fechaEcuador', () => {
  it('usa el día de Ecuador y no el de UTC', () => {
    expect(fechaEcuador(Date.parse('2026-12-15T04:59:59Z'))).toBe('2026-12-14');
    expect(fechaEcuador(Date.parse('2026-12-15T05:00:00Z'))).toBe('2026-12-15');
  });
});

describe('fechaExiste', () => {
  it('rechaza fechas imposibles', () => {
    expect(fechaExiste('2010-05-14')).toBe(true);
    expect(fechaExiste('2012-02-29')).toBe(true);
    expect(fechaExiste('2011-02-29')).toBe(false);
    expect(fechaExiste('2010-02-31')).toBe(false);
    expect(fechaExiste('2010-13-01')).toBe(false);
    expect(fechaExiste('14/05/2010')).toBe(false);
  });
});

describe('edadEn', () => {
  it('cambia justo el día del cumpleaños', () => {
    expect(edadEn('2008-12-15', '2026-12-14')).toBe(17);
    expect(edadEn('2008-12-15', '2026-12-15')).toBe(18);
  });

  it('quien nació un 29 de febrero cumple el 1 de marzo en años no bisiestos', () => {
    expect(edadEn('2008-02-29', '2026-02-28')).toBe(17);
    expect(edadEn('2008-02-29', '2026-03-01')).toBe(18);
  });
});

describe('edadPermitida', () => {
  it('Poesía es de 12 a 17 años', () => {
    expect([11, 12, 17, 18].map((edad) => edadPermitida('poesia', edad))).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });

  it('Cuento y Reportaje son desde los 18, sin máximo', () => {
    expect([17, 18, 95].map((edad) => edadPermitida('cuento', edad))).toEqual([false, true, true]);
    expect(edadPermitida('reportaje', 17)).toBe(false);
  });
});

it('solo Poesía pide representante', () => {
  expect(requiereRepresentante('poesia')).toBe(true);
  expect(requiereRepresentante('cuento')).toBe(false);
});
