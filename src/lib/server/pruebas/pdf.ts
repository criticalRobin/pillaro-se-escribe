const VOCABULARIO = ['diablo', 'plaza', 'baile', 'careta', 'fiesta'];

/** Cuántas palabras distintas hacen falta para que dos obras de prueba no se parezcan. */
export function palabrasDePrueba(cuantas: number, semilla = 0): string[] {
  return Array.from({ length: cuantas }, (_, i) =>
    semilla === 0
      ? (VOCABULARIO[i % VOCABULARIO.length] ?? '')
      : ((i + 1) * 7919 * semilla).toString(36).replace(/\d/g, 'x'),
  );
}

/** PDF mínimo con una página por cada lista de palabras. */
export function crearPdf(paginas: string[][]): Uint8Array {
  const objetos: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${paginas.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] /Count ${paginas.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  for (const palabras of paginas) {
    const lineas: string[] = [];
    for (let i = 0; i < palabras.length; i += 8) {
      const texto = palabras.slice(i, i + 8).join(' ');
      lineas.push(`1 0 0 1 50 ${780 - (i / 8) * 6} Tm (${texto} ) Tj`);
    }
    const contenido = `BT /F1 5 Tf\n${lineas.join('\n')}\nET`;
    objetos.push(`<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`);
    objetos.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${objetos.length} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`,
    );
  }

  let cuerpo = '%PDF-1.4\n';
  const posiciones = objetos.map((objeto, i) => {
    const posicion = cuerpo.length;
    cuerpo += `${i + 1} 0 obj\n${objeto}\nendobj\n`;
    return posicion;
  });
  const tabla = posiciones.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('');
  const total = objetos.length + 1;
  return new TextEncoder().encode(
    `${cuerpo}xref\n0 ${total}\n0000000000 65535 f \n${tabla}` +
      `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${cuerpo.length}\n%%EOF`,
  );
}
