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
export const CORREO_CONTACTO = 'tite.belen2001@gmail.com';

export const MAPA_TEATRO = 'https://maps.google.com/?q=Teatro+Municipal+de+Pillaro';

/** TODO: direcciones de redes sociales. La columna "Síguenos" aparece cuando haya al menos una. */
export const REDES: readonly { nombre: string; url: string | null }[] = [
  { nombre: 'Facebook', url: null },
  { nombre: 'Instagram', url: null },
  { nombre: 'TikTok', url: null },
];

/** Margen sobre el máximo de palabras: el PDF también lleva título, categoría y seudónimo. */
export const MARGEN_PALABRAS = 0.1;

/** Con menos palabras que estas se asume que el PDF es una imagen escaneada. */
export const PALABRAS_LEGIBLES = 20;

export const ARCHIVO_MAX_BYTES = 5 * 1024 * 1024;
export const TITULO_MAX = 150;
export const SEUDONIMO_MAX = 60;

/** Minutos que sirve el permiso para subir el PDF a S3. */
export const SUBIDA_MINUTOS = 15;
export const REINTENTOS_SUBIDA = 3;

/** Una postulación sin PDF confirmado se borra después de estas horas. */
export const PENDIENTE_HORAS = 2;

/** Intentos de postulación por hora. Un colegio entero puede compartir una sola IP. */
export const LIMITE_POR_IP = 60;
export const LIMITE_POR_CEDULA = 5;

/** Horas que se conserva el borrador del formulario en el dispositivo. */
export const BORRADOR_HORAS = 24;

/**
 * Fecha de la versión vigente de /bases y /privacidad. Queda guardada en cada postulación:
 * cámbiala cada vez que cambie el texto de src/content/documentos o un dato que aparezca en él.
 */
export const VERSION_BASES = '2026-12-14';

/** Día en que se borran los datos personales y los archivos: un año después de la gala. */
export const FIN_CONSERVACION = '2028-01-04T00:00:00-05:00';

/** Palabras que abarca el medidor de extensión de punta a punta. */
export const ESCALA_MEDIDOR = {
  poesia: 130,
  cuento: 1100,
  reportaje: 1100,
} as const satisfies Record<IdCategoria, number>;

/** Parecido entre dos obras, de 0 a 1, desde el que se avisa a las organizadoras. */
export const PARECIDO_MINIMO = 0.6;
