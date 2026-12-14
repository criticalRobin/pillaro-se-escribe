/**
 * Configuración del concurso. Es el único lugar donde se escriben fechas, límites y datos de contacto:
 * cambia un valor aquí, vuelve a publicar y todo el sitio se actualiza.
 * Las fechas llevan siempre el desfase de Ecuador (-05:00).
 */
import type { Etapa } from '../lib/fechas/etapas';

export const ZONA_HORARIA = 'America/Guayaquil';

export const CIERRE_POSTULACIONES = '2026-12-25T23:59:59-05:00';
export const INICIO_GALA = '2027-01-04T09:30:00-05:00';

/**
 * Etapas del cronograma, en orden. Una etapa sin fechas se muestra como "Por confirmar".
 * Si dos etapas comparten un día, manda la primera hasta que termina.
 */
export const ETAPAS = [
  {
    id: 'lanzamiento',
    inicio: '2026-12-07T00:00:00-05:00',
    fin: '2026-12-07T23:59:59-05:00',
  },
  {
    id: 'recepcion',
    inicio: '2026-12-07T00:00:00-05:00',
    fin: CIERRE_POSTULACIONES,
  },
  {
    id: 'evaluacion',
    inicio: '2026-12-25T00:00:00-05:00',
    fin: '2026-12-29T23:59:59-05:00',
  },
  // TODO: fecha de notificación a finalistas, por confirmar con las organizadoras.
  { id: 'finalistas', inicio: null, fin: null },
  // TODO: fechas de entrega de videos, por confirmar con las organizadoras.
  { id: 'videos', inicio: null, fin: null },
  {
    id: 'gala',
    inicio: '2027-01-04T00:00:00-05:00',
    fin: '2027-01-04T23:59:59-05:00',
  },
] as const satisfies readonly Etapa[];

export type IdEtapa = (typeof ETAPAS)[number]['id'];

/** Requisitos por categoría. `null` significa que no hay límite. */
export const CATEGORIAS = {
  poesia: { edadMin: 12, edadMax: 17, palabrasMin: null, palabrasMax: 100, paginasMax: 1 },
  cuento: { edadMin: 18, edadMax: null, palabrasMin: 500, palabrasMax: 900, paginasMax: null },
  reportaje: { edadMin: 18, edadMax: null, palabrasMin: 500, palabrasMax: 900, paginasMax: null },
} as const;

export type IdCategoria = keyof typeof CATEGORIAS;

/** El diseño muestra "pillaro_escribe@gmail.com", pero Gmail no admite guiones bajos. */
export const CORREO_CONTACTO = 'pillaroseescribe@gmail.com';

export const MAPA_TEATRO = 'https://maps.google.com/?q=Teatro+Municipal+de+Pillaro';

/** TODO: direcciones de redes sociales. La columna "Síguenos" aparece cuando haya al menos una. */
export const REDES: readonly { nombre: string; url: string | null }[] = [
  { nombre: 'Facebook', url: null },
  { nombre: 'Instagram', url: null },
  { nombre: 'TikTok', url: null },
];
