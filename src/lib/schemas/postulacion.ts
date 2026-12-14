/**
 * Reglas de la postulación, compartidas entre el formulario y la API.
 * Los mensajes son códigos: el texto que ve la persona vive en src/content/postular.json.
 */
import { z } from 'zod';
import {
  ARCHIVO_MAX_BYTES,
  CATEGORIAS,
  SEUDONIMO_MAX,
  TITULO_MAX,
  type IdCategoria,
} from '../../config/concurso';
import { cedulaValida } from '../validation/cedula';
import {
  edadEn,
  edadPermitida,
  fechaEcuador,
  fechaExiste,
  requiereRepresentante,
} from '../validation/edad';
import { seudonimoRevelaNombre } from '../validation/nombres';

export const CODIGOS_ERROR = [
  'vacio',
  'corto',
  'largo',
  'cedula_digitos',
  'cedula_invalida',
  'fecha_invalida',
  'edad',
  'correo_invalido',
  'correo_distinto',
  'celular',
  'seudonimo_nombre',
  'archivo',
  'casilla',
] as const;
export type CodigoError = (typeof CODIGOS_ERROR)[number];

/** Errores por campo, con la ruta separada por puntos: `representante.cedula`. */
export type Errores = Record<string, CodigoError>;

export const PARENTESCOS = ['madre', 'padre', 'tutor', 'otro'] as const;
export const DECLARACIONES = ['original', 'sin_ia', 'sin_plagio', 'difusion', 'bases'] as const;

export const esIdCategoria = (valor: unknown): valor is IdCategoria =>
  typeof valor === 'string' && Object.hasOwn(CATEGORIAS, valor);

const codigo = (valor: CodigoError): CodigoError => valor;

const texto = (min: number, max: number) =>
  z
    .string(codigo('vacio'))
    .transform((valor) => valor.trim().replace(/\s+/g, ' '))
    .pipe(
      z
        .string()
        .min(1, { error: codigo('vacio'), abort: true })
        .min(min, codigo('corto'))
        .max(max, codigo('largo')),
    );

const cedula = z
  .string(codigo('vacio'))
  .trim()
  .min(1, { error: codigo('vacio'), abort: true })
  .regex(/^\d{10}$/, { error: codigo('cedula_digitos'), abort: true })
  .refine(cedulaValida, codigo('cedula_invalida'));

const celular = z
  .string(codigo('vacio'))
  .trim()
  .min(1, { error: codigo('vacio'), abort: true })
  .regex(/^09\d{8}$/, codigo('celular'));

const correo = z
  .string(codigo('vacio'))
  .trim()
  .toLowerCase()
  .min(1, { error: codigo('vacio'), abort: true })
  .max(254, { error: codigo('largo'), abort: true })
  .pipe(z.email(codigo('correo_invalido')));

const marcada = z.literal(true, codigo('casilla'));

export function esquemaDatos(categoria: IdCategoria, ahora: number) {
  const hoy = fechaEcuador(ahora);
  const pideInstitucion = requiereRepresentante(categoria);

  return z.object({
    nombres: texto(2, 60),
    apellidos: texto(2, 60),
    cedula,
    nacimiento: z
      .string(codigo('vacio'))
      .min(1, { error: codigo('vacio'), abort: true })
      .refine((fecha) => fechaExiste(fecha) && fecha <= hoy, {
        error: codigo('fecha_invalida'),
        abort: true,
      })
      .refine((fecha) => edadPermitida(categoria, edadEn(fecha, hoy)), codigo('edad')),
    correo,
    celular,
    institucion: pideInstitucion ? texto(3, 150) : z.null().catch(null),
  });
}

export const esquemaRepresentante = z.object({
  nombres: texto(3, 120),
  cedula,
  parentesco: z.enum(PARENTESCOS, codigo('vacio')),
  celular,
  /** Opcional. Vacío se guarda como `null`. */
  correo: z.preprocess(
    (valor) => (typeof valor === 'string' && valor.trim() === '' ? null : (valor ?? null)),
    correo.nullable(),
  ),
  consentimiento: marcada,
});

export function esquemaObra(persona: { nombres: string; apellidos: string }) {
  return z.object({
    titulo: texto(1, TITULO_MAX),
    seudonimo: texto(2, SEUDONIMO_MAX).refine(
      (valor) => !seudonimoRevelaNombre(valor, persona.nombres, persona.apellidos),
      codigo('seudonimo_nombre'),
    ),
  });
}

export const esquemaDeclaraciones = z.object({
  original: marcada,
  sin_ia: marcada,
  sin_plagio: marcada,
  difusion: marcada,
  bases: marcada,
} satisfies Record<(typeof DECLARACIONES)[number], typeof marcada>);

export const esquemaArchivo = z.object({
  bytes: z
    .int(codigo('archivo'))
    .min(1, codigo('archivo'))
    .max(ARCHIVO_MAX_BYTES, codigo('archivo')),
  sha256: z.string(codigo('archivo')).regex(/^[0-9a-f]{64}$/, codigo('archivo')),
});

export interface Postulacion {
  categoria: IdCategoria;
  edad: number;
  datos: z.infer<ReturnType<typeof esquemaDatos>>;
  representante: z.infer<typeof esquemaRepresentante> | null;
  obra: z.infer<ReturnType<typeof esquemaObra>>;
  declaraciones: z.infer<typeof esquemaDeclaraciones>;
  archivo: z.infer<typeof esquemaArchivo>;
}

/** Convierte los problemas de Zod en un código por campo: el primero de cada uno. */
export function erroresDe(error: z.ZodError, prefijo = ''): Errores {
  const errores: Errores = {};
  for (const { path, message } of error.issues) {
    const campo = [prefijo, ...path].filter((parte) => parte !== '').join('.');
    errores[campo] ??= CODIGOS_ERROR.find((posible) => posible === message) ?? 'vacio';
  }
  return errores;
}

type Resultado = { ok: true; postulacion: Postulacion } | { ok: false; errores: Errores };

const sobre = z.object({
  categoria: z.custom<IdCategoria>(esIdCategoria, codigo('vacio')),
  datos: z.unknown().optional(),
  representante: z.unknown().optional(),
  obra: z.unknown().optional(),
  declaraciones: z.unknown().optional(),
  archivo: z.unknown().optional(),
});

/** Valida una postulación completa y junta los errores de todos los pasos. */
export function validarPostulacion(entrada: unknown, ahora: number): Resultado {
  const base = sobre.safeParse(entrada);
  if (!base.success) return { ok: false, errores: erroresDe(base.error) };

  const { categoria } = base.data;
  const datos = esquemaDatos(categoria, ahora).safeParse(base.data.datos);
  const representante = requiereRepresentante(categoria)
    ? esquemaRepresentante.safeParse(base.data.representante)
    : ({ success: true, data: null } as const);
  const obra = esquemaObra(datos.data ?? { nombres: '', apellidos: '' }).safeParse(base.data.obra);
  const declaraciones = esquemaDeclaraciones.safeParse(base.data.declaraciones);
  const archivo = esquemaArchivo.safeParse(base.data.archivo);

  if (
    datos.success &&
    representante.success &&
    obra.success &&
    declaraciones.success &&
    archivo.success
  ) {
    return {
      ok: true,
      postulacion: {
        categoria,
        edad: edadEn(datos.data.nacimiento, fechaEcuador(ahora)),
        datos: datos.data,
        representante: representante.data,
        obra: obra.data,
        declaraciones: declaraciones.data,
        archivo: archivo.data,
      },
    };
  }

  return {
    ok: false,
    errores: {
      ...(datos.error && erroresDe(datos.error, 'datos')),
      ...(!representante.success && erroresDe(representante.error, 'representante')),
      ...(obra.error && erroresDe(obra.error, 'obra')),
      ...(declaraciones.error && erroresDe(declaraciones.error, 'declaraciones')),
      ...(archivo.error && erroresDe(archivo.error, 'archivo')),
    },
  };
}
