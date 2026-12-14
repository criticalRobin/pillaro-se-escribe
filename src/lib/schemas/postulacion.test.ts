import { describe, expect, it } from 'vitest';
import { validarPostulacion } from './postulacion';

const AHORA = Date.parse('2026-12-14T12:00:00-05:00');

const declaraciones = {
  original: true,
  sin_ia: true,
  sin_plagio: true,
  difusion: true,
  bases: true,
};

const adulto = {
  categoria: 'cuento',
  datos: {
    nombres: '  Diego   Alejandro ',
    apellidos: 'Chicaiza Mena',
    cedula: '1710034065',
    nacimiento: '1998-08-03',
    correo: ' Diego@Correo.com ',
    celular: '0991234567',
  },
  obra: { titulo: 'El último diablo de la plaza', seudonimo: 'Cuernos de Barro' },
  declaraciones,
  archivo: { bytes: 284_000, sha256: 'a'.repeat(64) },
};

const menor = {
  ...adulto,
  categoria: 'poesia',
  datos: { ...adulto.datos, nacimiento: '2010-05-14', institucion: 'Unidad Educativa Los Andes' },
  representante: {
    nombres: 'Rosa Elena Llerena Toapanta',
    cedula: '1710034065',
    parentesco: 'madre',
    celular: '0998765432',
    correo: '',
    consentimiento: true,
  },
};

function errores(entrada: unknown) {
  const resultado = validarPostulacion(entrada, AHORA);
  return resultado.ok ? {} : resultado.errores;
}

describe('validarPostulacion', () => {
  it('acepta a un adulto y limpia los textos', () => {
    const resultado = validarPostulacion(adulto, AHORA);
    expect(resultado).toMatchObject({
      ok: true,
      postulacion: {
        edad: 28,
        representante: null,
        datos: { nombres: 'Diego Alejandro', correo: 'diego@correo.com', institucion: null },
      },
    });
  });

  it('acepta a un menor con representante sin correo', () => {
    expect(validarPostulacion(menor, AHORA)).toMatchObject({
      ok: true,
      postulacion: { edad: 16, representante: { correo: null } },
    });
  });

  it('exige representante e institución en Poesía', () => {
    expect(errores({ ...menor, representante: undefined })).toHaveProperty('representante');
    expect(errores({ ...menor, datos: { ...menor.datos, institucion: ' ' } })).toEqual({
      'datos.institucion': 'vacio',
    });
  });

  it('descarta el representante y la institución que no correspondan a un adulto', () => {
    const resultado = validarPostulacion(
      {
        ...adulto,
        representante: menor.representante,
        datos: { ...adulto.datos, institucion: 'X' },
      },
      AHORA,
    );
    expect(resultado).toMatchObject({
      ok: true,
      postulacion: { representante: null, datos: { institucion: null } },
    });
  });

  it('rechaza la edad que no corresponde a la categoría', () => {
    expect(errores({ ...adulto, datos: { ...adulto.datos, nacimiento: '2010-05-14' } })).toEqual({
      'datos.nacimiento': 'edad',
    });
    expect(errores({ ...menor, datos: { ...menor.datos, nacimiento: '2005-08-03' } })).toEqual({
      'datos.nacimiento': 'edad',
    });
  });

  it('da un código por campo y junta los de todos los pasos', () => {
    expect(
      errores({
        ...adulto,
        datos: { ...adulto.datos, cedula: '180512', correo: 'diego@', celular: '8765' },
        obra: { titulo: ' ', seudonimo: 'Diego' },
        declaraciones: { ...declaraciones, sin_ia: false },
      }),
    ).toEqual({
      'datos.cedula': 'cedula_digitos',
      'datos.correo': 'correo_invalido',
      'datos.celular': 'celular',
      'obra.titulo': 'vacio',
      // Con datos inválidos no hay nombre confiable con qué comparar el seudónimo.
      'declaraciones.sin_ia': 'casilla',
    });
  });

  it('distingue una cédula incompleta de una inválida', () => {
    const con = (cedula: string) => errores({ ...adulto, datos: { ...adulto.datos, cedula } });
    expect(con('')).toEqual({ 'datos.cedula': 'vacio' });
    expect(con('1710034066')).toEqual({ 'datos.cedula': 'cedula_invalida' });
  });

  it('rechaza el seudónimo con el nombre real', () => {
    expect(errores({ ...adulto, obra: { ...adulto.obra, seudonimo: 'Diego del Valle' } })).toEqual({
      'obra.seudonimo': 'seudonimo_nombre',
    });
  });

  it('rechaza archivos vacíos, pesados o con hash mal formado', () => {
    for (const archivo of [
      { bytes: 0, sha256: 'a'.repeat(64) },
      { bytes: 5_242_881, sha256: 'a'.repeat(64) },
    ]) {
      expect(errores({ ...adulto, archivo })).toEqual({ 'archivo.bytes': 'archivo' });
    }
    expect(errores({ ...adulto, archivo: { bytes: 5_242_880, sha256: 'zz' } })).toEqual({
      'archivo.sha256': 'archivo',
    });
  });

  it('no se cae con entradas que no son un objeto', () => {
    for (const basura of [null, 'x', 3, [], {}, { categoria: 'toString' }]) {
      expect(validarPostulacion(basura, AHORA).ok).toBe(false);
    }
  });
});
