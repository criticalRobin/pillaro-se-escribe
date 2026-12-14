import {
  CATEGORIAS,
  MARGEN_PALABRAS,
  PALABRAS_LEGIBLES,
  type IdCategoria,
} from '../../config/concurso';

/** Cuenta palabras. Une las que el PDF parte con guion al final de una línea. */
export function contarPalabras(texto: string): number {
  const unido = texto.replace(/(\p{L})-[ \t]*\r?\n\s*(\p{Ll})/gu, '$1$2');
  return unido.match(/[\p{L}\p{N}]+(?:[-'’.,][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

/** `sobre` supera el máximo dentro del margen: se avisa, pero se puede enviar. */
export type EstadoExtension = 'ilegible' | 'bajo' | 'dentro' | 'sobre' | 'excede';

export interface Extension {
  estado: EstadoExtension;
  excedePaginas: boolean;
  bloquea: boolean;
}

export function maximoConMargen(categoria: IdCategoria): number {
  return Math.floor(CATEGORIAS[categoria].palabrasMax * (1 + MARGEN_PALABRAS));
}

export function evaluarExtension(
  categoria: IdCategoria,
  palabras: number,
  paginas: number,
): Extension {
  const { palabrasMin, palabrasMax, paginasMax } = CATEGORIAS[categoria];
  const excedePaginas = paginasMax !== null && paginas > paginasMax;

  let estado: EstadoExtension = 'dentro';
  if (palabras < PALABRAS_LEGIBLES) estado = 'ilegible';
  else if (palabras > maximoConMargen(categoria)) estado = 'excede';
  else if (palabras > palabrasMax) estado = 'sobre';
  else if (palabrasMin !== null && palabras < palabrasMin) estado = 'bajo';

  return {
    estado,
    excedePaginas,
    bloquea: excedePaginas || estado === 'ilegible' || estado === 'excede',
  };
}
