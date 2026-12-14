import { TURNSTILE_SECRET_KEY } from 'astro:env/server';

const DIRECCION = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** Comprueba con Cloudflare el código que entregó el navegador. */
export async function esHumano(codigo: string, ip: string): Promise<boolean> {
  const respuesta = await fetch(DIRECCION, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: TURNSTILE_SECRET_KEY, response: codigo, remoteip: ip }),
    signal: AbortSignal.timeout(8000),
  });
  const { success } = (await respuesta.json()) as { success?: boolean };
  return success === true;
}
