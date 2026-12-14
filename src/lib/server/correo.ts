import { GMAIL_APP_PASSWORD, GMAIL_USER } from 'astro:env/server';
import { createTransport } from 'nodemailer';
import textos from '../../content/correos.json';
import type { Mensaje } from './correos/confirmacion';

export interface Correo {
  /** Falla con `ErrorCorreo` si el mensaje no sale. */
  enviar(para: string, mensaje: Mensaje): Promise<void>;
}

/** Lleva solo códigos: el detalle del servidor de correo puede incluir la dirección. */
export class ErrorCorreo extends Error {
  constructor(readonly codigo: string) {
    super(`No salió el correo (${codigo})`);
    this.name = 'ErrorCorreo';
  }
}

const ESPERA_MS = 10_000;

/** Envía con la cuenta de Gmail del concurso. Sin cuenta configurada, cada envío falla y se anota. */
export function conectarGmail(): Correo {
  if (!GMAIL_USER || !GMAIL_APP_PASSWORD) {
    return { enviar: () => Promise.reject(new ErrorCorreo('SIN_CUENTA')) };
  }
  const transporte = createTransport({
    service: 'gmail',
    // Google muestra la contraseña de aplicación en grupos de 4 letras separados por espacios.
    auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD.replace(/\s/g, '') },
    connectionTimeout: ESPERA_MS,
    greetingTimeout: ESPERA_MS,
    socketTimeout: ESPERA_MS,
  });
  const from = { name: textos.marca, address: GMAIL_USER };

  return {
    async enviar(para, { asunto, html, texto, imagenes }) {
      try {
        await transporte.sendMail({
          from,
          to: para,
          subject: asunto,
          html,
          text: texto,
          attachments: imagenes.map(({ nombre, cid, datos }) => ({
            filename: nombre,
            cid,
            path: datos,
          })),
        });
      } catch (error) {
        const { code = 'DESCONOCIDO', responseCode = '' } = error as {
          code?: string;
          responseCode?: number;
        };
        throw new ErrorCorreo(`${code} ${responseCode}`.trim());
      }
    },
  };
}
