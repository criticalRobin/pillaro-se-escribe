import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CIERRE_POSTULACIONES, FIN_CONSERVACION, INICIO_GALA } from '../config/concurso';
import { datosDocumento } from './documentos';
import { rellenar } from './texto';

const datos = datosDocumento(['Ana Ruiz', 'Eva Paz', 'Luz Mora'], 'por confirmar');
const leer = (nombre: string) =>
  readFileSync(new URL(`../content/documentos/${nombre}.md`, import.meta.url), 'utf8');

describe('textos de bases y privacidad', () => {
  it.each(['bases', 'privacidad'])('%s: todos los datos entre llaves existen', (nombre) => {
    expect(rellenar(leer(nombre), datos)).not.toMatch(/[{}]|undefined|null/);
  });

  it('toman los límites y las fechas de la configuración', () => {
    const bases = rellenar(leer('bases'), datos);
    expect(bases).toContain('de mínimo 500 y máximo 900 palabras');
    expect(bases).toContain('del 7 al 25 de diciembre de 2026, hasta las 23:59');
    expect(rellenar(leer('privacidad'), datos)).toContain('Ana Ruiz, Eva Paz y Luz Mora');
  });
});

it('los datos se conservan un año desde la gala', () => {
  const dia = (iso: string) => iso.slice(0, 10);
  expect(Number(dia(FIN_CONSERVACION).slice(0, 4))).toBe(Number(dia(INICIO_GALA).slice(0, 4)) + 1);
  expect(dia(FIN_CONSERVACION).slice(5)).toBe(dia(INICIO_GALA).slice(5));
  expect(Date.parse(CIERRE_POSTULACIONES)).toBeLessThan(Date.parse(INICIO_GALA));
});
