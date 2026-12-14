import { describe, expect, it } from 'vitest';
import { rellenar } from './texto';

describe('rellenar', () => {
  it('reemplaza cada dato por su valor', () => {
    expect(rellenar('{min} a {max} años', { min: 12, max: 17 })).toBe('12 a 17 años');
  });

  it('deja igual un texto sin datos', () => {
    expect(rellenar('la Diablada Pillareña', {})).toBe('la Diablada Pillareña');
  });

  it('falla si falta un dato o no tiene valor', () => {
    expect(() => rellenar('{max} años', {})).toThrow('max');
    expect(() => rellenar('{max} años', { max: null })).toThrow('max');
  });
});
