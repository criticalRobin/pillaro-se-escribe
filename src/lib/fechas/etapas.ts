export interface Etapa {
  id: string;
  /** Fecha y hora ISO con desfase, o `null` si está por confirmar. */
  inicio: string | null;
  fin: string | null;
}

export type EstadoEtapa = 'hecha' | 'actual' | 'futura';

/**
 * Índice de la etapa en curso: la primera que ya empezó y todavía no termina.
 * Devuelve -1 si ninguna está en curso. Las etapas sin fechas nunca lo están.
 */
export function etapaActual(etapas: readonly Etapa[], ahora: number): number {
  return etapas.findIndex(
    ({ inicio, fin }) =>
      inicio !== null && fin !== null && Date.parse(inicio) <= ahora && ahora <= Date.parse(fin),
  );
}

/**
 * Estado de cada etapa. Todo lo anterior a la etapa en curso cuenta como hecho,
 * incluidas las etapas sin fechas que quedaron atrás.
 */
export function estadosEtapas(etapas: readonly Etapa[], ahora: number): EstadoEtapa[] {
  const actual = etapaActual(etapas, ahora);
  const ultimaHecha =
    actual >= 0
      ? actual - 1
      : etapas.findLastIndex(({ fin }) => fin !== null && Date.parse(fin) < ahora);

  return etapas.map((_, i) => {
    if (i === actual) return 'actual';
    return i <= ultimaHecha ? 'hecha' : 'futura';
  });
}

/** Índice hasta donde llega la línea de avance: la etapa en curso o, si no hay, la última hecha. */
export function avanceEtapas(estados: readonly EstadoEtapa[]): number {
  const actual = estados.indexOf('actual');
  return Math.max(actual >= 0 ? actual : estados.lastIndexOf('hecha'), 0);
}
