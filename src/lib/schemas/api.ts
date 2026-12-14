/** Contrato entre el formulario y los endpoints de /api/postulaciones. */
import type { Errores } from './postulacion';

export type ErrorIniciar =
  'datos' | 'cerrada' | 'verificacion' | 'limite' | 'repetida' | 'servidor';

export type RespuestaIniciar =
  | {
      ok: true;
      id: string;
      /** Secreto que demuestra que quien confirma es quien inició. */
      token: string;
      subida: { url: string; campos: Record<string, string> };
    }
  | { ok: false; error: ErrorIniciar; errores?: Errores };

/** `sin_archivo`: el PDF no llegó a S3. `vencida`: la postulación ya no está pendiente. */
export type ErrorConfirmar =
  | 'sin_archivo'
  | 'vencida'
  | 'repetida'
  | 'no_pdf'
  | 'ilegible'
  | 'excede'
  | 'excede_paginas'
  | 'servidor';

export type RespuestaConfirmar =
  | { ok: true; codigo: string; confirmadoEn: string; correoEnviado: boolean }
  | { ok: false; error: ErrorConfirmar };
