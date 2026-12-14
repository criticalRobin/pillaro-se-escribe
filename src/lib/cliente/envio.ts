/** Envío de la postulación desde el navegador: iniciar, subir el PDF a S3 y confirmar. */
import { REINTENTOS_SUBIDA } from '../../config/concurso';
import type {
  ErrorConfirmar,
  ErrorIniciar,
  RespuestaConfirmar,
  RespuestaIniciar,
} from '../schemas/api';

export type ResultadoEnvio =
  | { ok: true; codigo: string; confirmadoEn: string; correoEnviado: boolean }
  | { ok: false; error: ErrorIniciar | ErrorConfirmar | 'conexion' };

export interface Avisos {
  progreso(porcentaje: number): void;
  reintento(numero: number): void;
}

/** Piezas que tocan la red. Los tests las reemplazan. */
export interface Red {
  publicar(ruta: string, cuerpo: unknown): Promise<unknown>;
  subir(
    destino: { url: string; campos: Record<string, string> },
    archivo: Blob,
    progreso: (porcentaje: number) => void,
  ): Promise<void>;
  esperar(ms: number): Promise<void>;
}

/** Lo lanza `subir` cuando S3 responde que no: insistir con lo mismo no sirve. */
export class SubidaRechazada extends Error {}

export const red: Red = {
  async publicar(ruta, cuerpo) {
    const respuesta = await fetch(ruta, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
    });
    return respuesta.json();
  },

  // fetch no informa el avance de una subida; XMLHttpRequest sí.
  subir({ url, campos }, archivo, progreso) {
    return new Promise((resolver, rechazar) => {
      const datos = new FormData();
      for (const [nombre, valor] of Object.entries(campos)) datos.append(nombre, valor);
      datos.append('file', archivo);

      const peticion = new XMLHttpRequest();
      peticion.upload.onprogress = ({ loaded, total, lengthComputable }) => {
        if (lengthComputable) progreso(Math.round((loaded / total) * 100));
      };
      peticion.onload = () => {
        const { status } = peticion;
        if (status >= 200 && status < 300) resolver();
        else if (status >= 400 && status < 500) rechazar(new SubidaRechazada(String(status)));
        else rechazar(new Error(String(status)));
      };
      peticion.onerror = () => rechazar(new Error('red'));
      peticion.ontimeout = () => rechazar(new Error('tiempo'));
      peticion.open('POST', url);
      peticion.send(datos);
    });
  },

  esperar: (ms) => new Promise((resolver) => setTimeout(resolver, ms)),
};

/** Repite una tarea si falla la conexión: espera 1, 2 y 4 segundos entre intentos. */
async function conReintentos<T>(
  tarea: () => Promise<T>,
  { esperar }: Red,
  alReintentar: (numero: number) => void,
): Promise<T> {
  for (let intento = 0; ; intento++) {
    try {
      return await tarea();
    } catch (error) {
      if (error instanceof SubidaRechazada || intento >= REINTENTOS_SUBIDA) throw error;
      alReintentar(intento + 1);
      await esperar(1000 * 2 ** intento);
    }
  }
}

export async function enviarPostulacion(
  entrada: unknown,
  archivo: Blob,
  avisos: Avisos,
  servicios: Red = red,
): Promise<ResultadoEnvio> {
  try {
    // Sin reintento automático: el código de Turnstile sirve una sola vez.
    const inicio = (await servicios.publicar(
      '/api/postulaciones/iniciar',
      entrada,
    )) as RespuestaIniciar;
    if (!inicio.ok) return { ok: false, error: inicio.error };

    const { id, token, subida } = inicio;
    await conReintentos(
      () => servicios.subir(subida, archivo, avisos.progreso),
      servicios,
      avisos.reintento,
    );
    avisos.progreso(100);

    const fin = (await conReintentos(
      () => servicios.publicar('/api/postulaciones/confirmar', { id, token }),
      servicios,
      avisos.reintento,
    )) as RespuestaConfirmar;
    return fin;
  } catch {
    return { ok: false, error: 'conexion' };
  }
}
