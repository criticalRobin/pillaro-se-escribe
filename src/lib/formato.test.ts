import { expect, it } from 'vitest';
import { numero, peso, tramos } from './formato';

it('numero separa los miles', () => {
  expect([84, 642, 1020, 12500].map(numero)).toEqual(['84', '642', '1\u00a0020', '12\u00a0500']);
});

it('peso usa KB bajo 1 MB y coma decimal', () => {
  expect(peso(284 * 1024)).toBe('284 KB');
  expect(peso(12)).toBe('1 KB');
  expect(peso(5 * 1024 * 1024)).toBe('5 MB');
  expect(peso(7.2 * 1024 * 1024)).toBe('7,2 MB');
});

it('tramos separa los enlaces del texto', () => {
  expect(tramos('Leí las [bases](/bases).')).toEqual([
    { texto: 'Leí las ', enlace: null },
    { texto: 'bases', enlace: '/bases' },
    { texto: '.', enlace: null },
  ]);
});
