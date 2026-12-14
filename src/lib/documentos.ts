/** Datos que llenan los `{…}` de src/content/documentos. Así ninguna fecha ni límite se escribe dos veces. */
import {
  ARCHIVO_MAX_BYTES,
  BORRADOR_HORAS,
  CATEGORIAS,
  CIERRE_POSTULACIONES,
  CORREO_CONTACTO,
  ETAPAS,
  FIN_CONSERVACION,
  INICIO_GALA,
  type IdEtapa,
} from '../config/concurso';
import { fechaLarga, hora12, hora24, rangoLargo } from './fechas/formato';
import { numero, peso } from './formato';

type Datos = Record<string, string>;

/** `cuentoPalabrasMax`, `poesiaEdadMin`… Un límite que no existe se omite: usarlo detiene el build. */
function limites(): Datos {
  return Object.fromEntries(
    Object.entries(CATEGORIAS).flatMap(([id, reglas]) =>
      Object.entries(reglas).flatMap(([regla, valor]) =>
        valor === null
          ? []
          : [[`${id}${regla.charAt(0).toUpperCase()}${regla.slice(1)}`, numero(valor)]],
      ),
    ),
  );
}

export function datosDocumento(organizadoras: readonly string[], porConfirmar: string): Datos {
  const fechas = (id: IdEtapa): string => {
    const etapa = ETAPAS.find((posible) => posible.id === id);
    return etapa?.inicio && etapa.fin ? rangoLargo(etapa.inicio, etapa.fin) : porConfirmar;
  };
  return {
    ...limites(),
    recepcion: fechas('recepcion'),
    evaluacion: fechas('evaluacion'),
    finalistas: fechas('finalistas'),
    videos: fechas('videos'),
    horaCierre: hora24(CIERRE_POSTULACIONES),
    gala: fechaLarga(INICIO_GALA),
    horaGala: hora12(INICIO_GALA),
    finConservacion: fechaLarga(FIN_CONSERVACION),
    pesoMax: peso(ARCHIVO_MAX_BYTES),
    borradorHoras: String(BORRADOR_HORAS),
    correo: `<a href="mailto:${CORREO_CONTACTO}">${CORREO_CONTACTO}</a>`,
    organizadoras: new Intl.ListFormat('es').format(organizadoras),
  };
}
