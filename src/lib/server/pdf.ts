import { getDocumentProxy } from 'unpdf';
import { extraerTexto } from '../pdf/texto';

export interface PdfLeido {
  texto: string;
  paginas: number;
}

export const empiezaComoPdf = (datos: Uint8Array): boolean =>
  new TextDecoder('latin1').decode(datos.subarray(0, 5)) === '%PDF-';

/** Texto y páginas del PDF, o `null` si está dañado o tiene contraseña. */
export async function leerPdf(datos: Uint8Array): Promise<PdfLeido | null> {
  try {
    // pdf.js se queda con los bytes que recibe: se le entrega una copia.
    const documento = await getDocumentProxy(datos.slice());
    const texto = await extraerTexto(documento);
    // Postgres no admite el carácter nulo, y algunos PDF lo traen.
    return { texto: texto.replaceAll('\0', ''), paginas: documento.numPages };
  } catch {
    return null;
  }
}
