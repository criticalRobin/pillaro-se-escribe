import type { APIRoute } from 'astro';
import type { RespuestaConfirmar } from '@/lib/schemas/api';
import { leerJson, obtenerServicios, registrarFalla, responder } from '@/lib/server/api';
import { confirmar } from '@/lib/server/postulaciones';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const respuesta = await confirmar(await leerJson(request), obtenerServicios());
    return responder(respuesta, respuesta.ok ? 200 : 422);
  } catch (error) {
    registrarFalla('confirmar', error);
    return responder({ ok: false, error: 'servidor' } satisfies RespuestaConfirmar, 500);
  }
};
