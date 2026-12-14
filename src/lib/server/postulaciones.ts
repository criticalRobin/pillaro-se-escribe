/** Reglas de la postulación en el servidor. Los servicios externos llegan como parámetro. */
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  CIERRE_POSTULACIONES,
  LIMITE_POR_CEDULA,
  LIMITE_POR_IP,
  PARECIDO_MINIMO,
  PENDIENTE_HORAS,
  VERSION_BASES,
  type IdCategoria,
} from '../../config/concurso';
import type { ErrorConfirmar, RespuestaConfirmar, RespuestaIniciar } from '../schemas/api';
import { DECLARACIONES, validarPostulacion } from '../schemas/postulacion';
import { contarPalabras, evaluarExtension } from '../validation/extension';
import { textoRevelaNombre } from '../validation/nombres';
import type { Archivos } from './archivos';
import type { BaseDatos } from './base-datos';
import type { Correo } from './correo';
import { avisarRecepcion } from './correos/avisar';
import { empiezaComoPdf, leerPdf } from './pdf';
import { crearToken, sha256 } from './secretos';

export interface Servicios {
  base: BaseDatos;
  archivos: Archivos;
  correo: Correo;
  /** Dirección del sitio publicado, para los enlaces de los correos. */
  sitio: string | null;
  esHumano(codigo: string, ip: string): Promise<boolean>;
  hash(valor: string): string;
  ahora(): number;
}

const entradaIniciar = z.looseObject({ verificacion: z.string().min(1).max(4096) });
const entradaConfirmar = z.object({ id: z.uuid(), token: z.string().min(20).max(100) });

export async function iniciar(
  entrada: unknown,
  ip: string,
  { base, archivos, esHumano, hash, ahora }: Servicios,
): Promise<RespuestaIniciar> {
  const momento = ahora();
  if (momento > Date.parse(CIERRE_POSTULACIONES)) return { ok: false, error: 'cerrada' };

  const validada = validarPostulacion(entrada, momento);
  if (!validada.ok) return { ok: false, error: 'datos', errores: validada.errores };

  const { data } = entradaIniciar.safeParse(entrada);
  if (!data || !(await esHumano(data.verificacion, ip))) {
    return { ok: false, error: 'verificacion' };
  }

  const { categoria, edad, datos, representante, obra, archivo } = validada.postulacion;
  const permitido = await base.llamar<boolean>('registrar_intento', {
    p_ip_hash: hash(ip),
    p_cedula_hash: hash(datos.cedula),
    p_limite_ip: LIMITE_POR_IP,
    p_limite_cedula: LIMITE_POR_CEDULA,
  });
  if (!permitido) return { ok: false, error: 'limite' };

  const id = randomUUID();
  const token = crearToken();
  const clave = `pendientes/${id}.pdf`;
  const aceptadasEn = new Date(momento).toISOString();

  const { resultado, archivo_anterior: anterior } = await base.llamar<{
    resultado: 'ok' | 'repetida';
    archivo_anterior?: string | null;
  }>('iniciar_postulacion', {
    p_postulacion: {
      id,
      categoria,
      nombres: datos.nombres,
      apellidos: datos.apellidos,
      cedula: datos.cedula,
      fecha_nacimiento: datos.nacimiento,
      edad_al_envio: edad,
      correo: datos.correo,
      celular: datos.celular,
      institucion: datos.institucion,
      titulo: obra.titulo,
      seudonimo: obra.seudonimo,
      archivo_key: clave,
      archivo_bytes: archivo.bytes,
      archivo_sha256: archivo.sha256,
      declaraciones: Object.fromEntries(DECLARACIONES.map((nombre) => [nombre, aceptadasEn])),
      version_bases: VERSION_BASES,
      token_hash: hash(token),
    },
    p_representante: representante && {
      nombres: representante.nombres,
      cedula: representante.cedula,
      parentesco: representante.parentesco,
      celular: representante.celular,
      correo: representante.correo,
    },
  });
  if (resultado === 'repetida') return { ok: false, error: 'repetida' };

  if (anterior) await borrarSinFallar(archivos, anterior);
  return { ok: true, id, token, subida: await archivos.permitirSubida(clave) };
}

interface PorConfirmar {
  categoria: IdCategoria;
  pendiente: boolean;
  codigo: string | null;
  confirmado_en: string | null;
  nombres: string;
  apellidos: string;
  archivo_key: string;
  archivo_bytes: number;
  archivo_sha256: string;
}

export async function confirmar(
  entrada: unknown,
  { base, archivos, correo, sitio, hash }: Servicios,
): Promise<RespuestaConfirmar> {
  const { data } = entradaConfirmar.safeParse(entrada);
  if (!data) return { ok: false, error: 'vencida' };
  const { id } = data;
  const tokenHash = hash(data.token);

  const fila = await base.llamar<PorConfirmar | null>('buscar_para_confirmar', {
    p_id: id,
    p_token_hash: tokenHash,
  });
  if (!fila) return { ok: false, error: 'vencida' };
  const recibida = async (codigo: string, confirmadoEn: string): Promise<RespuestaConfirmar> => ({
    ok: true,
    codigo,
    confirmadoEn: new Date(confirmadoEn).toISOString(),
    correoEnviado: await avisarRecepcion(id, { base, correo, sitio }),
  });
  if (!fila.pendiente && fila.codigo && fila.confirmado_en) {
    return recibida(fila.codigo, fila.confirmado_en);
  }

  const contenido = await archivos.leer(fila.archivo_key);
  const esElMismo =
    contenido !== null &&
    contenido.byteLength === fila.archivo_bytes &&
    sha256(contenido) === fila.archivo_sha256;
  // No llegó, o llegó otro: se puede volver a subir mientras dure el permiso.
  if (!esElMismo) return { ok: false, error: 'sin_archivo' };

  const rechazar = async (error: ErrorConfirmar): Promise<RespuestaConfirmar> => {
    await base.llamar('descartar_pendiente', { p_id: id });
    await borrarSinFallar(archivos, fila.archivo_key);
    return { ok: false, error };
  };

  if (!empiezaComoPdf(contenido)) return rechazar('no_pdf');
  const pdf = await leerPdf(contenido);
  if (!pdf) return rechazar('ilegible');

  const palabras = contarPalabras(pdf.texto);
  const { estado, excedePaginas } = evaluarExtension(fila.categoria, palabras, pdf.paginas);
  if (estado === 'ilegible' || estado === 'excede') return rechazar(estado);
  if (excedePaginas) return rechazar('excede_paginas');

  // Se guardan los bytes ya revisados. El original se pudo cambiar mientras tanto,
  // porque el permiso de subida del navegador sigue vigente unos minutos.
  const claveFinal = `obras/${fila.categoria}/${id}.pdf`;
  await archivos.guardar(claveFinal, contenido);

  const confirmada = await base.llamar<{ codigo: string; confirmado_en: string } | null>(
    'confirmar_postulacion',
    {
      p_id: id,
      p_token_hash: tokenHash,
      p_archivo_key: claveFinal,
      p_palabras: palabras,
      p_paginas: pdf.paginas,
      p_texto: pdf.texto,
      p_alertas: textoRevelaNombre(pdf.texto, fila.nombres, fila.apellidos)
        ? [{ tipo: 'nombre_en_texto' }]
        : [],
      p_parecido_minimo: PARECIDO_MINIMO,
    },
  );
  if (!confirmada) {
    await borrarSinFallar(archivos, claveFinal);
    return { ok: false, error: 'vencida' };
  }

  await borrarSinFallar(archivos, fila.archivo_key);
  return recibida(confirmada.codigo, confirmada.confirmado_en);
}

/** Borra las cargas abandonadas, junto con sus archivos. Devuelve cuántas eran. */
export async function limpiar({ base, archivos }: Servicios): Promise<number> {
  const claves = await base.llamar<string[]>('limpiar_pendientes', { p_horas: PENDIENTE_HORAS });
  await Promise.all(claves.map((clave) => borrarSinFallar(archivos, clave)));
  return claves.length;
}

/** Un archivo sobrante no debe arruinar una postulación: S3 borra `pendientes/` a diario. */
async function borrarSinFallar(archivos: Archivos, clave: string): Promise<void> {
  try {
    await archivos.borrar(clave);
  } catch {
    console.error('No se pudo borrar un archivo de S3');
  }
}
