import type { APIRoute } from 'astro';
import type { RespuestaIniciar } from '@/lib/schemas/api';
import { leerJson, obtenerServicios, registrarFalla, responder } from '@/lib/server/api';
import { iniciar } from '@/lib/server/postulaciones';

export const prerender = false;

const ESTADOS = {
  datos: 422,
  cerrada: 403,
  verificacion: 403,
  limite: 429,
  repetida: 409,
  servidor: 500,
} as const;

export const POST: APIRoute = async ({ request, clientAddress }) => {
  try {
    const respuesta = await iniciar(await leerJson(request), clientAddress, obtenerServicios());
    return responder(respuesta, respuesta.ok ? 201 : ESTADOS[respuesta.error]);
  } catch (error) {
    registrarFalla('iniciar', error);
    return responder({ ok: false, error: 'servidor' } satisfies RespuestaIniciar, 500);
  }
};
