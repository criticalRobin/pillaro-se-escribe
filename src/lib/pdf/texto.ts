/** Extracción de texto compartida: navegador y servidor deben contar las mismas palabras. */

interface Pagina {
  getTextContent(): Promise<{ items: readonly object[] }>;
}

interface Documento {
  numPages: number;
  getPage(numero: number): Promise<Pagina>;
}

export async function extraerTexto(documento: Documento): Promise<string> {
  const paginas: string[] = [];
  for (let n = 1; n <= documento.numPages; n++) {
    const { items } = await (await documento.getPage(n)).getTextContent();
    const textos = items.map((item) => {
      if (!('str' in item) || typeof item.str !== 'string') return '';
      return 'hasEOL' in item && item.hasEOL ? `${item.str}\n` : item.str;
    });
    paginas.push(textos.join(''));
  }
  return paginas.join('\n');
}
