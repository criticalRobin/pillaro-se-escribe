import { CATEGORIAS, ZONA_HORARIA, type IdCategoria } from '../../config/concurso';

/** Fecha de Ecuador en formato AAAA-MM-DD, sin importar dónde se ejecute. */
export function fechaEcuador(ahora: number): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_HORARIA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);
}

/** Comprueba que AAAA-MM-DD exista en el calendario. Rechaza el 31 de febrero. */
export function fechaExiste(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const leida = new Date(`${fecha}T00:00:00Z`);
  return !Number.isNaN(leida.getTime()) && leida.toISOString().slice(0, 10) === fecha;
}

/** Años cumplidos en la fecha `hoy`. Ambas fechas en formato AAAA-MM-DD. */
export function edadEn(nacimiento: string, hoy: string): number {
  const anios = Number(hoy.slice(0, 4)) - Number(nacimiento.slice(0, 4));
  return hoy.slice(5) < nacimiento.slice(5) ? anios - 1 : anios;
}

export function edadPermitida(categoria: IdCategoria, edad: number): boolean {
  const { edadMin, edadMax } = CATEGORIAS[categoria];
  return edad >= edadMin && (edadMax === null || edad <= edadMax);
}

/** Las categorías con edad máxima son solo para menores y piden representante legal. */
export function requiereRepresentante(categoria: IdCategoria): boolean {
  return CATEGORIAS[categoria].edadMax !== null;
}
