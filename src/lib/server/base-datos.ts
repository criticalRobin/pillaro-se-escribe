import { createClient } from '@supabase/supabase-js';
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from 'astro:env/server';

/**
 * Acceso a la base. Todo pasa por funciones SQL (ver supabase/migrations), que resuelven
 * en una sola transacción lo que desde aquí serían varias consultas.
 */
export interface BaseDatos {
  llamar<T>(funcion: string, parametros: Record<string, unknown>): Promise<T>;
}

/** Lleva solo el código del error: el detalle de Postgres puede incluir datos personales. */
export class ErrorBaseDatos extends Error {
  constructor(funcion: string, codigo: string) {
    super(`Falló ${funcion} (${codigo})`);
    this.name = 'ErrorBaseDatos';
  }
}

export function conectarSupabase(): BaseDatos {
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return {
    async llamar(funcion, parametros) {
      const { data, error } = await supabase.rpc(funcion, parametros);
      if (error) throw new ErrorBaseDatos(funcion, error.code);
      return data;
    },
  };
}
