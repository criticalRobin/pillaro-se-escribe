/** Correos de confirmación de recepción, según design/correo. */
import pluma from '../../../assets/correo/pluma.png?inline';
import {
  CORREO_CONTACTO,
  ETAPAS,
  INICIO_GALA,
  REDES,
  type IdCategoria,
  type IdEtapa,
} from '../../../config/concurso';
import textos from '../../../content/correos.json';
import postular from '../../../content/postular.json';
import { fechaLarga, hora12, hora24, rangoMedio } from '../../fechas/formato';
import { rellenar } from '../../texto';
import { estilo, marcado, type Html } from './html';

export interface Obra {
  codigo: string;
  categoria: IdCategoria;
  titulo: string;
  seudonimo: string;
  confirmado_en: string;
  nombres: string;
  apellidos: string;
}

export interface Mensaje {
  asunto: string;
  html: string;
  texto: string;
  /** Imágenes que el HTML muestra con `cid:`. Gmail no acepta SVG ni imágenes incrustadas. */
  imagenes: { nombre: string; cid: string; datos: string }[];
}

type Par = [termino: string, valor: string];

interface Contenido {
  asunto: string;
  titulo: string;
  entrada: string;
  codigoNombre: string;
  codigo: string;
  obra: Par[];
  definitivo: string;
  fechas: Par[];
  /** Sin la dirección del sitio no hay botón. */
  bases: string | null;
  dudas: string | null;
  motivo: string;
}

const primerNombre = (nombres: string): string => nombres.trim().split(/\s+/)[0] ?? '';

/** A quien participa. */
export function confirmacionParticipante(
  obra: Obra,
  nombres: string,
  sitio: string | null,
): Mensaje {
  return componer('participante', obra, nombres, sitio);
}

/** A quien representa a un menor. */
export function confirmacionRepresentante(
  obra: Obra,
  nombres: string,
  sitio: string | null,
): Mensaje {
  return componer('representante', obra, nombres, sitio);
}

function componer(
  para: 'participante' | 'representante',
  obra: Obra,
  nombres: string,
  sitio: string | null,
): Mensaje {
  const propios = textos[para];
  const datos = {
    nombre: primerNombre(nombres),
    participante: primerNombre(obra.nombres),
    completo: `${obra.nombres} ${obra.apellidos}`,
    codigo: obra.codigo,
    contacto: CORREO_CONTACTO,
  };
  const { nombre, publico } = postular.categoria.opciones[obra.categoria];
  const contenido: Contenido = {
    asunto: rellenar(propios.asunto, datos),
    titulo: rellenar(propios.titulo, datos),
    entrada: rellenar(propios.entrada, datos),
    codigoNombre: propios.codigo,
    codigo: obra.codigo,
    obra: [
      [textos.obra.titulo, obra.titulo],
      [textos.obra.categoria, `${nombre} · ${publico}`],
      [textos.obra.seudonimo, obra.seudonimo],
      [textos.obra.recibida, `${fechaLarga(obra.confirmado_en)}, ${hora24(obra.confirmado_en)}`],
    ],
    definitivo: propios.definitivo,
    fechas: [
      [fechasDe('evaluacion'), textos.fechas.evaluacion],
      [fechasDe('finalistas'), textos.fechas.finalistas],
      [`${fechaLarga(INICIO_GALA)} · ${hora12(INICIO_GALA)}`, textos.fechas.gala],
    ],
    bases: sitio && `${sitio}/bases`,
    dudas: propios.dudas && rellenar(propios.dudas, datos),
    motivo: propios.motivo,
  };
  return {
    asunto: contenido.asunto,
    html: enHtml(contenido).codigo,
    texto: enTexto(contenido),
    imagenes: [{ nombre: 'pluma.png', cid: 'pluma', datos: pluma }],
  };
}

function fechasDe(id: IdEtapa): string {
  const etapa = ETAPAS.find((posible) => posible.id === id);
  return etapa?.inicio && etapa.fin
    ? rangoMedio(etapa.inicio, etapa.fin)
    : textos.fechas.porConfirmar;
}

const redes = REDES.flatMap(({ nombre, url }) => (url ? [{ nombre, url }] : []));

function enTexto(c: Contenido): string {
  const bloques = [
    [c.titulo, c.entrada],
    [`${c.codigoNombre}: ${c.codigo}`, ...c.obra.map(([termino, valor]) => `${termino}: ${valor}`)],
    [c.definitivo],
    [textos.fechas.titulo, ...c.fechas.map(([fecha, etapa]) => `${fecha}: ${etapa}`)],
    ...(c.bases ? [[`${textos.bases}: ${c.bases}`]] : []),
    ...(c.dudas ? [[c.dudas]] : []),
    [
      textos.lema,
      ...redes.map(({ nombre, url }) => `${nombre}: ${url}`),
      CORREO_CONTACTO,
      c.motivo,
      textos.lugar,
    ],
  ];
  return bloques.map((lineas) => lineas.join('\n')).join('\n\n');
}

// Los correos se arman con tablas y estilos en línea: es lo que entienden todos los programas.
const CUERPO = estilo`font-family: 'Source Sans 3', Arial, Helvetica, sans-serif`;
const TITULOS = estilo`font-family: Montserrat, Arial, Helvetica, sans-serif`;
const MANUSCRITA = estilo`font-family: 'Kaushan Script', 'Brush Script MT', cursive`;

const parrafo = (texto: string, extra: Html): Html =>
  marcado`<p style="margin: 0; ${CUERPO}; font-size: var(--texto-17); line-height: 1.6; color: var(--color-tinta); ${extra}">${texto}</p>`;

const filaObra = ([termino, valor]: Par): Html => {
  const celda = estilo`padding: var(--correo-fila) 0; border-top: var(--borde-fino) solid var(--color-ambar); ${CUERPO}; color: var(--color-tinta)`;
  return marcado`<tr>
    <td width="120" style="${celda}; width: var(--correo-ancho-dato); font-size: var(--texto-15); vertical-align: top">${termino}</td>
    <td style="${celda}; font-size: var(--texto-16); font-weight: 600; word-break: break-word">${valor}</td>
  </tr>`;
};

const filaFecha = ([fecha, etapa]: Par): Html => {
  const celda = estilo`padding: var(--esp-10) 0; border-bottom: var(--borde-fino) solid var(--color-pergamino)`;
  return marcado`<tr>
    <td width="210" class="fecha" style="${celda}; width: var(--correo-ancho-fecha); vertical-align: top; ${TITULOS}; font-weight: 700; font-size: var(--texto-14); color: var(--color-vino)">${fecha}</td>
    <td style="${celda}; ${CUERPO}; font-size: var(--texto-16); color: var(--color-tinta)">${etapa}</td>
  </tr>`;
};

const enlaceRed = ({ nombre, url }: { nombre: string; url: string }, i: number): Html =>
  marcado`${i > 0 ? marcado` &nbsp;·&nbsp; ` : null}<a href="${url}" style="color: var(--color-crema); font-weight: 600">${nombre}</a>`;

const TABLA = marcado`role="presentation" cellpadding="0" cellspacing="0" border="0"`;

const botonBases = (enlace: string): Html =>
  marcado`<table ${TABLA} style="margin: var(--esp-36) auto 0"><tr><td style="background: var(--color-vino); border-radius: var(--radio-pildora)"><a href="${enlace}" style="display: inline-block; padding: var(--esp-16) var(--esp-34); ${TITULOS}; font-weight: 800; font-size: var(--texto-15); letter-spacing: 1px; text-transform: uppercase; color: var(--color-crema); text-decoration: none">${textos.bases}</a></td></tr></table>`;

function enHtml(c: Contenido): Html {
  const pie = estilo`${CUERPO}; font-size: var(--texto-15); color: var(--color-crema)`;
  return marcado`<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${c.asunto}</title>
<style>
@media (max-width: 620px) {
  .fondo { padding: 0 !important; }
  .lado { padding-left: var(--esp-20) !important; padding-right: var(--esp-20) !important; }
  .fecha { width: var(--correo-ancho-dato) !important; padding-right: var(--esp-12) !important; }
}
</style>
</head>
<body style="margin: 0; padding: 0; background: var(--color-pergamino)">
<table ${TABLA} width="100%" style="background: var(--color-pergamino)"><tr><td class="fondo" align="center" style="padding: var(--esp-40)">
<table ${TABLA} width="600" style="width: 100%; max-width: var(--correo-ancho); border-collapse: collapse; background: var(--color-crema); margin: 0 auto; text-align: left">
<tr><td class="lado" style="background: var(--color-vino); padding: var(--esp-28) var(--esp-40) var(--esp-24); text-align: center">
  <table ${TABLA} style="margin: 0 auto"><tr>
    <td style="vertical-align: middle; padding-right: var(--esp-10)"><img src="cid:pluma" alt="" width="25" height="40" style="display: block; border: 0"></td>
    <td style="vertical-align: middle; ${MANUSCRITA}; font-size: var(--texto-correo-logo); color: var(--color-crema); line-height: 1.1">${textos.marca}</td>
  </tr></table>
  <p style="margin: var(--esp-8) 0 0; ${TITULOS}; font-weight: 700; font-size: var(--texto-12); letter-spacing: 1.5px; text-transform: uppercase; color: var(--color-ambar)">${textos.concurso}</p>
</td></tr>
<tr><td style="height: var(--esp-6); background: var(--color-ambar); font-size: 0; line-height: 0">&nbsp;</td></tr>
<tr><td class="lado" style="padding: var(--esp-36) var(--esp-40) var(--esp-8)">
  <h1 style="margin: 0; ${TITULOS}; font-weight: 800; font-size: var(--texto-26); line-height: 1.25; color: var(--color-vino)">${c.titulo}</h1>
  ${parrafo(c.entrada, estilo`margin-top: var(--esp-14)`)}
</td></tr>
<tr><td class="lado" style="padding: var(--esp-24) var(--esp-40)">
  <table ${TABLA} width="100%" style="background: var(--color-pergamino); border-radius: var(--radio-16)">
  <tr><td style="padding: var(--esp-26) var(--esp-28) var(--esp-8); text-align: center">
    <p style="margin: 0; ${TITULOS}; font-weight: 700; font-size: var(--texto-12); letter-spacing: 2px; text-transform: uppercase; color: var(--color-vino)">${c.codigoNombre}</p>
    <p style="margin: var(--esp-6) 0 0; ${TITULOS}; font-weight: 800; font-size: var(--texto-correo-codigo); letter-spacing: 2px; color: var(--color-vino); line-height: 1.1">${c.codigo}</p>
  </td></tr>
  <tr><td style="padding: var(--esp-12) var(--esp-28) var(--esp-24)">
    <table ${TABLA} width="100%">${c.obra.map(filaObra)}</table>
  </td></tr>
  </table>
</td></tr>
<tr><td class="lado" style="padding: 0 var(--esp-40) var(--esp-8)">${parrafo(c.definitivo, estilo`font-weight: 600`)}</td></tr>
<tr><td class="lado" style="padding: var(--esp-26) var(--esp-40) var(--esp-36)">
  <p style="margin: 0 0 var(--esp-10); ${TITULOS}; font-weight: 800; font-size: var(--texto-13); letter-spacing: 1.5px; text-transform: uppercase; color: var(--color-ocre)">${textos.fechas.titulo}</p>
  <table ${TABLA} width="100%">${c.fechas.map(filaFecha)}</table>
  ${c.bases ? botonBases(c.bases) : null}
  ${c.dudas ? marcado`<p style="margin: ${c.bases ? estilo`var(--esp-18)` : estilo`var(--esp-28)`} 0 0; ${CUERPO}; font-size: var(--texto-14); line-height: 1.5; color: var(--color-tinta); text-align: center">${c.dudas}</p>` : null}
</td></tr>
<tr><td class="lado" style="background: var(--color-vino-oscuro); padding: var(--esp-30) var(--esp-40) var(--esp-32); text-align: center">
  <p style="margin: 0; ${MANUSCRITA}; font-size: var(--texto-correo-lema); line-height: 1.3; color: var(--color-crema)">${textos.lema}</p>
  ${redes.length > 0 ? marcado`<p style="margin: var(--esp-18) 0 0; ${pie}">${redes.map(enlaceRed)}</p>` : null}
  <p style="margin: ${redes.length > 0 ? estilo`var(--esp-10)` : estilo`var(--esp-18)`} 0 0; ${pie}"><a href="mailto:${CORREO_CONTACTO}" style="color: var(--color-crema)">${CORREO_CONTACTO}</a></p>
  <p style="margin: var(--esp-14) 0 0; ${CUERPO}; font-size: var(--texto-13); line-height: 1.5; color: var(--color-crema)">${c.motivo}<br>${textos.lugar}</p>
</td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}
