import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** Hash con clave: sin ella, nadie puede probar cédulas o IP hasta dar con la original. */
export function hashConClave(clave: string): (valor: string) => string {
  return (valor) => createHmac('sha256', clave).update(valor).digest('hex');
}

export const sha256 = (datos: Uint8Array): string =>
  createHash('sha256').update(datos).digest('hex');

export const crearToken = (): string => randomBytes(32).toString('base64url');

/** Compara sin revelar, por el tiempo que tarda, cuántos caracteres coinciden. */
export function sonIguales(a: string, b: string): boolean {
  const [x, y] = [a, b].map((valor) => createHash('sha256').update(valor).digest());
  return x !== undefined && y !== undefined && timingSafeEqual(x, y);
}
