import { ZONA_HORARIA } from '../../config/concurso';

export const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

interface Partes {
  dia: number;
  mes: string;
  anio: number;
  hora: number;
  minuto: string;
}

/** Descompone una fecha ISO en la hora de Ecuador, sin importar dónde se ejecute. */
function partes(iso: string): Partes {
  const valores = new Map(
    new Intl.DateTimeFormat('en-US', {
      timeZone: ZONA_HORARIA,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
      .formatToParts(new Date(iso))
      .map(({ type, value }) => [type, Number(value)]),
  );
  const leer = (tipo: Intl.DateTimeFormatPartTypes): number => valores.get(tipo) ?? 0;
  return {
    dia: leer('day'),
    mes: MESES[leer('month') - 1] ?? '',
    anio: leer('year'),
    hora: leer('hour'),
    minuto: String(leer('minute')).padStart(2, '0'),
  };
}

const corto = (mes: string): string => mes.slice(0, 3);

/** "7 dic", "7 – 25 dic" o "28 dic – 3 ene". */
export function rangoCorto(inicio: string, fin: string): string {
  const a = partes(inicio);
  const b = partes(fin);
  if (a.mes !== b.mes || a.anio !== b.anio) {
    return `${a.dia} ${corto(a.mes)} – ${b.dia} ${corto(b.mes)}`;
  }
  return a.dia === b.dia ? `${a.dia} ${corto(a.mes)}` : `${a.dia} – ${b.dia} ${corto(b.mes)}`;
}

/** "del 7 al 25 de diciembre de 2026". Repite el mes y el año solo cuando cambian. */
export function rangoLargo(inicio: string, fin: string): string {
  const a = partes(inicio);
  const b = partes(fin);
  const cambiaAnio = a.anio !== b.anio;
  const desde =
    cambiaAnio || a.mes !== b.mes
      ? `${a.dia} de ${a.mes}${cambiaAnio ? ` de ${a.anio}` : ''}`
      : `${a.dia}`;
  return `del ${desde} al ${b.dia} de ${b.mes} de ${b.anio}`;
}

/** "25 – 29 de diciembre", "28 de diciembre – 3 de enero" o "4 de enero". */
export function rangoMedio(inicio: string, fin: string): string {
  const a = partes(inicio);
  const b = partes(fin);
  if (a.mes !== b.mes || a.anio !== b.anio) return `${diaYMes(inicio)} – ${diaYMes(fin)}`;
  return a.dia === b.dia ? diaYMes(fin) : `${a.dia} – ${diaYMes(fin)}`;
}

/** "4 de enero". */
export function diaYMes(iso: string): string {
  const { dia, mes } = partes(iso);
  return `${dia} de ${mes}`;
}

/** "4 de enero de 2027". */
export function fechaLarga(iso: string): string {
  return `${diaYMes(iso)} de ${partes(iso).anio}`;
}

/** "23:59". */
export function hora24(iso: string): string {
  const { hora, minuto } = partes(iso);
  return `${hora}:${minuto}`;
}

/** "9:30 a. m.". */
export function hora12(iso: string): string {
  const { hora, minuto } = partes(iso);
  return `${hora % 12 || 12}:${minuto} ${hora < 12 ? 'a. m.' : 'p. m.'}`;
}
