/** Piezas comunes de los endpoints. */
import { HASH_SECRET, VERCEL_PROJECT_PRODUCTION_URL } from 'astro:env/server';
import { conectarS3 } from './archivos';
import { conectarSupabase } from './base-datos';
import { conectarGmail } from './correo';
import type { Servicios } from './postulaciones';
import { hashConClave } from './secretos';
import { esHumano } from './turnstile';

const CUERPO_MAX = 32 * 1024;

let servicios: Servicios | null = null;

/** Las conexiones se crean en el primer pedido y se reutilizan en los siguientes. */
export function obtenerServicios(): Servicios {
  servicios ??= {
    base: conectarSupabase(),
    archivos: conectarS3(),
    correo: conectarGmail(),
    sitio: VERCEL_PROJECT_PRODUCTION_URL ? `https://${VERCEL_PROJECT_PRODUCTION_URL}` : null,
    esHumano,
    hash: hashConClave(HASH_SECRET),
    ahora: Date.now,
  };
  return servicios;
}

export function responder(cuerpo: unknown, estado = 200): Response {
  return Response.json(cuerpo, { status: estado, headers: { 'Cache-Control': 'no-store' } });
}

/** Lee el JSON del pedido. Devuelve `null` si no es JSON, pesa demasiado o está mal formado. */
export async function leerJson(pedido: Request): Promise<unknown> {
  if (!pedido.headers.get('content-type')?.startsWith('application/json')) return null;
  const texto = await pedido.text();
  if (texto.length > CUERPO_MAX) return null;
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

/** Registra una falla sin datos de la persona: solo dónde ocurrió y el tipo de error. */
export function registrarFalla(lugar: string, error: unknown): void {
  const detalle = error instanceof Error ? error.name : typeof error;
  const propio = error instanceof Error && error.name === 'ErrorBaseDatos' ? error.message : '';
  console.error(`[${lugar}] ${detalle} ${propio}`.trim());
}
