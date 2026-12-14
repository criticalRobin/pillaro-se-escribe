/** Base de datos para los tests: Postgres embebido con las migraciones reales. */
import { readdir, readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import type { BaseDatos } from '../base-datos';

export interface BasePrueba extends BaseDatos {
  pg: PGlite;
}

export async function crearBasePrueba(): Promise<BasePrueba> {
  const pg = await PGlite.create({ extensions: { pg_trgm } });
  // Roles que Supabase trae creados, con sus permisos abiertos por defecto.
  await pg.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
  `);
  const carpeta = new URL('../../../../supabase/migrations/', import.meta.url);
  for (const archivo of (await readdir(carpeta)).sort()) {
    await pg.exec(await readFile(new URL(archivo, carpeta), 'utf8'));
  }
  await pg.exec('grant usage on schema extensions to service_role; set role service_role;');

  return {
    pg,
    async llamar(funcion, parametros) {
      const nombres = Object.keys(parametros);
      const argumentos = nombres.map((nombre, i) => `${nombre} => $${i + 1}`).join(', ');
      const { rows } = await pg.query<{ valor: never }>(
        `select public.${funcion}(${argumentos}) as valor`,
        Object.values(parametros),
      );
      return rows[0]?.valor ?? (null as never);
    },
  };
}
