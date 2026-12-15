import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { CATEGORIAS, ETAPAS, type IdCategoria, type IdEtapa } from './config/concurso';
import { NOMBRES_ICONO } from './components/ui/iconos';

const icono = z.enum(NOMBRES_ICONO);
const orden = z.number().int().positive();
const idEtapa = z.enum(ETAPAS.map(({ id }) => id) as [IdEtapa, ...IdEtapa[]]);
const idCategoria = z.enum(Object.keys(CATEGORIAS) as [IdCategoria, ...IdCategoria[]]);

const encabezado = z.object({ etiqueta: z.string(), titulo: z.string() });

/** Textos de la landing, sección por sección. `{dato}` se llena desde src/config/concurso.ts. */
const paginas = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/paginas' }),
  schema: ({ image }) => {
    const foto = z.object({ imagen: image(), alt: z.string(), leyenda: z.string() });
    return z.object({
      meta: z.object({ titulo: z.string(), descripcion: z.string() }),
      marca: z.object({ nombre: z.string(), enlaceInicio: z.string() }),
      llamado: z.string(),
      menu: z.object({
        principal: z.string(),
        movil: z.string(),
        abrir: z.string(),
        cerrar: z.string(),
        enlaces: z.array(z.object({ texto: z.string(), ancla: z.string() })),
      }),
      contador: z.object({
        cierre: z.string(),
        gala: z.string(),
        unidades: z.object({
          dias: z.string(),
          horas: z.string(),
          minutos: z.string(),
          segundos: z.string(),
        }),
        unidadesCortas: z.object({ dias: z.string(), horas: z.string(), minutos: z.string() }),
      }),
      hero: z.object({
        titulo: z.tuple([z.string(), z.string()]),
        subtitulo: z.string(),
        subtituloFuerte: z.string(),
        lema: z.string(),
        recepcion: z.string(),
        gala: z.string(),
        enlaceBases: z.string(),
        imagen: image(),
        alt: z.string(),
      }),
      concurso: encabezado.extend({
        texto: z.string(),
        publico: z.array(z.object({ icono, titulo: z.string(), texto: z.string() })),
        foto,
      }),
      categorias: encabezado.extend({
        texto: z.string(),
        jurado: z.string(),
        boton: z.string(),
      }),
      participar: encabezado.extend({
        paso: z.string(),
        pasos: z.array(z.object({ titulo: z.string(), texto: z.string() })),
        requisitosTitulo: z.string(),
        requisitos: z.array(z.string()),
      }),
      cronograma: encabezado.extend({
        porConfirmar: z.string(),
        etapaActual: z.string(),
        completada: z.string(),
        etapas: z.array(z.object({ id: idEtapa, nombre: z.string(), icono })),
      }),
      evaluacion: encabezado.extend({
        preseleccion: z.object({
          etiqueta: z.string(),
          texto: z.string(),
          cifras: z.array(z.object({ valor: z.string(), texto: z.string() })),
        }),
        final: z.object({
          etiqueta: z.string(),
          texto: z.string(),
          barra: z.string(),
          partes: z.tuple([
            z.object({ icono, texto: z.string() }),
            z.object({ icono, texto: z.string() }),
          ]),
        }),
        fallo: z.string(),
      }),
      premios: encabezado.extend({
        adultos: z.object({
          etiqueta: z.string(),
          titulo: z.string(),
          lista: z.array(z.object({ icono, texto: z.string() })),
        }),
        jovenes: z.object({
          etiqueta: z.string(),
          titulo: z.string(),
          lugares: z.array(z.object({ lugar: z.string(), titulo: z.string(), texto: z.string() })),
        }),
      }),
      diablada: encabezado.extend({
        texto: z.string(),
        dato: z.string(),
        foto,
        personajes: z.string(),
      }),
      gala: encabezado.extend({
        lugar: z.string(),
        boton: z.string(),
        programaTitulo: z.string(),
        programa: z.array(z.string()),
        ilustracionAlt: z.string(),
      }),
      organizadoras: encabezado.extend({ alt: z.string() }),
      proximamente: z.object({
        seccion: z.string(),
        titulo: z.string(),
        jurado: z.object({ etiqueta: z.string(), texto: z.string() }),
        auspiciantes: z.object({ etiqueta: z.string(), texto: z.string(), hueco: z.string() }),
      }),
      preguntas: encabezado.extend({ otra: z.string() }),
      documento: z.object({
        indice: z.string(),
        version: z.string(),
        imprimir: z.string(),
        porConfirmar: z.string(),
      }),
      pie: z.object({
        descripcion: z.string(),
        contacto: z.string(),
        bases: z.string(),
        privacidad: z.string(),
        redes: z.string(),
        lema: z.string(),
        derechos: z.string(),
        cierre: z.string(),
      }),
    });
  },
});

const categorias = defineCollection({
  loader: file('src/content/categorias.json'),
  schema: z.object({
    id: idCategoria,
    orden,
    nombre: z.string(),
    publico: z.string(),
    icono,
    datos: z.array(z.object({ icono, nombre: z.string(), valor: z.string() })),
    valora: z.string(),
  }),
});

const personajes = defineCollection({
  loader: file('src/content/personajes.json'),
  schema: ({ image }) =>
    z.object({
      orden,
      nombre: z.string(),
      texto: z.string(),
      imagen: image(),
      alt: z.string(),
      /** Altura del recorte, de 0 (arriba) a 100 (abajo). */
      encuadre: z.enum(['15', '25', '30', '40', '50']),
    }),
});

const organizadoras = defineCollection({
  loader: file('src/content/organizadoras.json'),
  schema: ({ image }) =>
    z.object({ orden, nombre: z.string(), cargo: z.string(), imagen: image() }),
});

const preguntas = defineCollection({
  loader: file('src/content/preguntas.json'),
  schema: z.object({ orden, pregunta: z.string(), respuesta: z.string() }),
});

/** Páginas de texto largo: /bases y /privacidad. `{dato}` se llena desde src/lib/documentos.ts. */
const documentos = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/documentos' }),
  schema: z.object({
    etiqueta: z.string(),
    titulo: z.string(),
    descripcion: z.string(),
    entrada: z.string(),
  }),
});

export const collections = {
  paginas,
  categorias,
  personajes,
  organizadoras,
  preguntas,
  documentos,
};
