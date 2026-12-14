export type Fase = 'abierta' | 'cerrada' | 'finalizada';

/** `abierta` hasta el cierre de postulaciones, `cerrada` hasta la gala y `finalizada` desde que empieza. */
export function faseConcurso(ahora: number, cierre: string, gala: string): Fase {
  if (ahora <= Date.parse(cierre)) return 'abierta';
  return ahora < Date.parse(gala) ? 'cerrada' : 'finalizada';
}

export interface TiempoRestante {
  dias: string;
  horas: string;
  minutos: string;
  segundos: string;
}

const dosCifras = (n: number): string => String(n).padStart(2, '0');

/** Tiempo que falta hasta `meta`, con dos cifras por unidad. Nunca baja de cero. */
export function tiempoRestante(ahora: number, meta: string): TiempoRestante {
  const total = Math.max(0, Math.floor((Date.parse(meta) - ahora) / 1000));
  return {
    dias: dosCifras(Math.floor(total / 86_400)),
    horas: dosCifras(Math.floor((total % 86_400) / 3_600)),
    minutos: dosCifras(Math.floor((total % 3_600) / 60)),
    segundos: dosCifras(total % 60),
  };
}
