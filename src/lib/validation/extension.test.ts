import { describe, expect, it } from 'vitest';
import { contarPalabras, evaluarExtension, maximoConMargen } from './extension';

describe('contarPalabras', () => {
  it('cuenta palabras con tildes, números y compuestas', () => {
    expect(contarPalabras('El diablo bailó, ¡y bailó! 12.500 veces físico-químico')).toBe(8);
  });

  it('ignora signos sueltos y espacios', () => {
    expect(contarPalabras('  — hola …  \n\n mundo  *  ')).toBe(2);
    expect(contarPalabras('')).toBe(0);
  });

  it('une una palabra partida al final de la línea', () => {
    expect(contarPalabras('la care-\nta del diablo')).toBe(4);
  });
});

describe('evaluarExtension', () => {
  const estado = (...args: Parameters<typeof evaluarExtension>) => evaluarExtension(...args).estado;

  it('aplica el margen del 10 %', () => {
    expect(maximoConMargen('poesia')).toBe(110);
    expect(maximoConMargen('cuento')).toBe(990);
  });

  it('Poesía: 100 entra, hasta 110 avisa y 111 bloquea', () => {
    expect(estado('poesia', 100, 1)).toBe('dentro');
    expect(estado('poesia', 110, 1)).toBe('sobre');
    expect(evaluarExtension('poesia', 110, 1).bloquea).toBe(false);
    expect(evaluarExtension('poesia', 111, 1)).toMatchObject({ estado: 'excede', bloquea: true });
  });

  it('Cuento: bajo 500 avisa, hasta 990 se puede enviar y 991 bloquea', () => {
    expect(evaluarExtension('cuento', 499, 3)).toMatchObject({ estado: 'bajo', bloquea: false });
    expect(estado('cuento', 500, 3)).toBe('dentro');
    expect(evaluarExtension('cuento', 990, 3)).toMatchObject({ estado: 'sobre', bloquea: false });
    expect(evaluarExtension('cuento', 991, 3).bloquea).toBe(true);
  });

  it('un poema de 2 páginas bloquea aunque sea corto; un cuento no tiene máximo de páginas', () => {
    expect(evaluarExtension('poesia', 84, 2)).toEqual({
      estado: 'dentro',
      excedePaginas: true,
      bloquea: true,
    });
    expect(evaluarExtension('cuento', 600, 9).bloquea).toBe(false);
  });

  it('menos de 20 palabras se trata como PDF escaneado', () => {
    expect(evaluarExtension('poesia', 19, 1)).toMatchObject({ estado: 'ilegible', bloquea: true });
    expect(estado('poesia', 20, 1)).toBe('dentro');
  });
});
