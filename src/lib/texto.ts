/**
 * Reemplaza los `{nombre}` de un texto por su valor.
 * Falla si falta un dato, para que el error salga en el build y no en la página publicada.
 */
export function rellenar(texto: string, datos: Record<string, string | number | null>): string {
  return texto.replace(/\{(\w+)\}/g, (_, nombre: string) => {
    const valor = datos[nombre];
    if (valor === undefined || valor === null) {
      throw new Error(`Falta el dato "${nombre}" para el texto: ${texto}`);
    }
    return String(valor);
  });
}
