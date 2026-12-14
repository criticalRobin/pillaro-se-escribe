import type { APIRoute } from 'astro';
import { CRON_SECRET } from 'astro:env/server';
import { obtenerServicios, registrarFalla, responder } from '@/lib/server/api';
import { limpiar } from '@/lib/server/postulaciones';
import { sonIguales } from '@/lib/server/secretos';

export const prerender = false;

/** La llama Vercel cada hora, con el secreto en la cabecera Authorization. */
export const GET: APIRoute = async ({ request }) => {
  try {
    const autorizacion = request.headers.get('authorization') ?? '';
    if (!sonIguales(autorizacion, `Bearer ${CRON_SECRET}`)) return responder({ ok: false }, 401);
    return responder({ ok: true, borradas: await limpiar(obtenerServicios()) });
  } catch (error) {
    registrarFalla('limpiar', error);
    return responder({ ok: false }, 500);
  }
};
