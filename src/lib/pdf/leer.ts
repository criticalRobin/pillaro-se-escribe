/** Lectura del PDF en el navegador: tamaño, hash, palabras y páginas, antes de subirlo. */
import { ARCHIVO_MAX_BYTES, PALABRAS_LEGIBLES } from '../../config/concurso';
import { contarPalabras } from '../validation/extension';

export type ErrorArchivo = 'no_pdf' | 'pesado' | 'ilegible' | 'lectura';

export interface ArchivoLeido {
  archivo: File;
  bytes: number;
  sha256: string;
  palabras: number;
  paginas: number;
}

export type ResultadoLectura =
  { ok: true; leido: ArchivoLeido } | { ok: false; error: ErrorArchivo };

async function cargarPdfjs() {
  // La versión "legacy" funciona en celulares con navegadores de hace varios años.
  const [pdfjs, { default: worker }] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  return pdfjs;
}

/** Descarga el lector con anticipación. Si falla no importa: se reintenta al elegir el archivo. */
export function precargarLector(): void {
  cargarPdfjs().catch(() => undefined);
}

async function sha256(datos: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', datos);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

const empiezaComoPdf = (datos: ArrayBuffer): boolean =>
  new TextDecoder('latin1').decode(datos.slice(0, 5)) === '%PDF-';

export async function leerPdf(archivo: File): Promise<ResultadoLectura> {
  const pareceIncorrecto = archivo.type !== '' && archivo.type !== 'application/pdf';
  if (pareceIncorrecto && !archivo.name.toLowerCase().endsWith('.pdf')) {
    return { ok: false, error: 'no_pdf' };
  }
  if (archivo.size > ARCHIVO_MAX_BYTES) return { ok: false, error: 'pesado' };

  let datos: ArrayBuffer;
  let pdfjs: Awaited<ReturnType<typeof cargarPdfjs>>;
  try {
    datos = await archivo.arrayBuffer();
    if (!empiezaComoPdf(datos)) return { ok: false, error: 'no_pdf' };
    pdfjs = await cargarPdfjs();
  } catch {
    return { ok: false, error: 'lectura' };
  }

  // pdf.js se queda con el búfer que recibe, así que el hash se calcula antes.
  const hash = await sha256(datos);
  const carga = pdfjs.getDocument({ data: new Uint8Array(datos) });
  try {
    const documento = await carga.promise;
    const textos: string[] = [];
    for (let n = 1; n <= documento.numPages; n++) {
      const { items } = await (await documento.getPage(n)).getTextContent();
      textos.push(
        items.map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : '')).join(''),
      );
    }
    const palabras = contarPalabras(textos.join('\n'));
    if (palabras < PALABRAS_LEGIBLES) return { ok: false, error: 'ilegible' };
    return {
      ok: true,
      leido: {
        archivo,
        bytes: archivo.size,
        sha256: hash,
        palabras,
        paginas: documento.numPages,
      },
    };
  } catch {
    // Dañado o con contraseña: tampoco podrá leerlo el jurado.
    return { ok: false, error: 'ilegible' };
  } finally {
    await carga.destroy();
  }
}
