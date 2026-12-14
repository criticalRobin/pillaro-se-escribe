import { describe, expect, it } from 'vitest';
import { seudonimoRevelaNombre, textoRevelaNombre } from './nombres';

const revela = (seudonimo: string) =>
  seudonimoRevelaNombre(seudonimo, 'Camila Andrea', 'Sánchez de la Cruz');

describe('seudonimoRevelaNombre', () => {
  it('detecta nombres y apellidos sin importar tildes ni mayúsculas', () => {
    expect(revela('camila')).toBe(true);
    expect(revela('La SANCHEZ')).toBe(true);
    expect(revela('Pluma Cruz')).toBe(true);
  });

  it('detecta nombres pegados o separados con símbolos', () => {
    expect(revela('camilasanchez')).toBe(true);
    expect(revela('Camila_10')).toBe(true);
  });

  it('permite partículas y palabras que solo se parecen', () => {
    expect(revela('Pluma de la Noche')).toBe(false);
    expect(revela('Crucero')).toBe(false);
    expect(seudonimoRevelaNombre('Mañana', 'Ana', 'Tite')).toBe(false);
  });
});

describe('textoRevelaNombre', () => {
  const busca = (texto: string) => textoRevelaNombre(texto, 'Rosa Elena', 'Flores Tite');

  it('detecta nombre y apellido juntos, en cualquier orden', () => {
    expect(busca('Autora: Rosa Elena Flores')).toBe(true);
    expect(busca('FLORES TITE ROSA')).toBe(true);
  });

  it('no se confunde con palabras sueltas del texto', () => {
    expect(busca('una rosa en la plaza, y más tarde cayeron flores')).toBe(false);
  });
});
