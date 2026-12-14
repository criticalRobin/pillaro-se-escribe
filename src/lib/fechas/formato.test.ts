import { describe, expect, it } from 'vitest';
import { diaYMes, fechaLarga, hora12, hora24, rangoCorto, rangoLargo, rangoMedio } from './formato';

const dic7 = '2026-12-07T00:00:00-05:00';
const dic25 = '2026-12-25T23:59:59-05:00';
const ene4 = '2027-01-04T09:30:00-05:00';

describe('formato de fechas', () => {
  it('rango corto', () => {
    expect(rangoCorto(dic7, '2026-12-07T23:59:59-05:00')).toBe('7 dic');
    expect(rangoCorto(dic7, dic25)).toBe('7 – 25 dic');
    expect(rangoCorto(dic25, ene4)).toBe('25 dic – 4 ene');
  });

  it('rango medio', () => {
    expect(rangoMedio(dic7, dic25)).toBe('7 – 25 de diciembre');
    expect(rangoMedio(dic25, ene4)).toBe('25 de diciembre – 4 de enero');
    expect(rangoMedio(ene4, ene4)).toBe('4 de enero');
  });

  it('rango largo', () => {
    expect(rangoLargo(dic7, dic25)).toBe('del 7 al 25 de diciembre de 2026');
    expect(rangoLargo('2026-11-28T00:00:00-05:00', dic25)).toBe(
      'del 28 de noviembre al 25 de diciembre de 2026',
    );
    expect(rangoLargo(dic25, ene4)).toBe('del 25 de diciembre de 2026 al 4 de enero de 2027');
  });

  it('día, fecha y hora', () => {
    expect(diaYMes(ene4)).toBe('4 de enero');
    expect(fechaLarga(ene4)).toBe('4 de enero de 2027');
    expect(hora24(dic25)).toBe('23:59');
    expect(hora12(ene4)).toBe('9:30 a. m.');
    expect(hora12('2027-01-04T12:05:00-05:00')).toBe('12:05 p. m.');
  });
});
