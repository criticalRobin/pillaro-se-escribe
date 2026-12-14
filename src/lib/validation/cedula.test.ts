import { describe, expect, it } from 'vitest';
import { cedulaValida, ocultarCedula } from './cedula';

/** Completa 9 dígitos con su verificador, calculado aparte de la función que se prueba. */
function conVerificador(nueve: string): string {
  const valida = Array.from({ length: 10 }, (_, d) => `${nueve}${d}`).filter((cedula) => {
    let suma = 0;
    for (let i = 0; i < 9; i++) {
      const digito = Number(cedula[i]);
      suma += i % 2 ? digito : [0, 2, 4, 6, 8, 1, 3, 5, 7, 9][digito]!;
    }
    return (suma + Number(cedula[9])) % 10 === 0;
  });
  expect(valida).toHaveLength(1);
  return valida[0]!;
}

describe('cedulaValida', () => {
  it('acepta un número conocido', () => {
    expect(cedulaValida('1710034065')).toBe(true);
  });

  it('acepta las provincias 01, 24 y 30', () => {
    for (const provincia of ['01', '18', '24', '30']) {
      expect(cedulaValida(conVerificador(`${provincia}0512345`))).toBe(true);
    }
  });

  it('rechaza las demás provincias aunque el verificador cuadre', () => {
    for (const provincia of ['00', '25', '29', '31', '99']) {
      expect(cedulaValida(conVerificador(`${provincia}0512345`))).toBe(false);
    }
  });

  it('acepta un verificador cero', () => {
    const conCero = Array.from({ length: 100 }, (_, i) =>
      conVerificador(`1805123${String(i).padStart(2, '0')}`),
    ).filter((cedula) => cedula.endsWith('0'));
    expect(conCero.length).toBeGreaterThan(0);
    expect(conCero.every(cedulaValida)).toBe(true);
  });

  it('rechaza verificador, longitud o formato incorrectos', () => {
    expect(cedulaValida('1710034066')).toBe(false);
    expect(cedulaValida('171003406')).toBe(false);
    expect(cedulaValida('17100340655')).toBe(false);
    expect(cedulaValida('17100340a5')).toBe(false);
    expect(cedulaValida('')).toBe(false);
  });
});

it('ocultarCedula deja ver solo los 4 últimos dígitos', () => {
  expect(ocultarCedula('1805123456')).toBe('******3456');
});
