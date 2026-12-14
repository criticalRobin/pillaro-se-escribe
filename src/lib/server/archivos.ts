import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { S3_ACCESS_KEY_ID, S3_BUCKET, S3_REGION, S3_SECRET_ACCESS_KEY } from 'astro:env/server';
import { ARCHIVO_MAX_BYTES, SUBIDA_MINUTOS } from '../../config/concurso';

export interface Archivos {
  /** Permiso temporal para que el navegador suba un PDF directo a S3 con esa clave exacta. */
  permitirSubida(clave: string): Promise<{ url: string; campos: Record<string, string> }>;
  /** Contenido del archivo, o `null` si no existe o pesa más de lo permitido. */
  leer(clave: string): Promise<Uint8Array | null>;
  guardar(clave: string, datos: Uint8Array): Promise<void>;
  borrar(clave: string): Promise<void>;
}

const TIPO = 'application/pdf';

export function conectarS3(): Archivos {
  const s3 = new S3Client({
    region: S3_REGION,
    credentials: { accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY },
  });
  const Bucket = S3_BUCKET;

  return {
    async permitirSubida(clave) {
      const { url, fields } = await createPresignedPost(s3, {
        Bucket,
        Key: clave,
        Fields: { 'Content-Type': TIPO },
        Conditions: [
          ['content-length-range', 1, ARCHIVO_MAX_BYTES],
          ['eq', '$Content-Type', TIPO],
        ],
        Expires: SUBIDA_MINUTOS * 60,
      });
      return { url, campos: fields };
    },

    async leer(clave) {
      try {
        const { Body, ContentLength } = await s3.send(new GetObjectCommand({ Bucket, Key: clave }));
        if (!Body || (ContentLength ?? 0) > ARCHIVO_MAX_BYTES) return null;
        return await Body.transformToByteArray();
      } catch (error) {
        // Sin permiso para listar el bucket, S3 responde 403 cuando el objeto no existe.
        const estado =
          error instanceof S3ServiceException ? error.$metadata.httpStatusCode : undefined;
        if (estado === 404 || estado === 403) return null;
        throw error;
      }
    },

    async guardar(clave, datos) {
      await s3.send(new PutObjectCommand({ Bucket, Key: clave, Body: datos, ContentType: TIPO }));
    },

    async borrar(clave) {
      await s3.send(new DeleteObjectCommand({ Bucket, Key: clave }));
    },
  };
}
