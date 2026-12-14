const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'san', 'santa']);

/** Desde esta longitud, un nombre pegado a otras letras también se reconoce. */
const LARGO_DISTINTIVO = 5;

function palabras(texto: string): string[] {
  return (
    texto
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

function partesDelNombre(nombre: string): string[] {
  return palabras(nombre).filter((parte) => parte.length > 2 && !PARTICULAS.has(parte));
}

/** ¿El seudónimo lleva algún nombre o apellido real? Ignora tildes, mayúsculas y espacios. */
export function seudonimoRevelaNombre(
  seudonimo: string,
  nombres: string,
  apellidos: string,
): boolean {
  const sueltas = palabras(seudonimo);
  const pegado = sueltas.join('');
  return partesDelNombre(`${nombres} ${apellidos}`).some(
    (parte) =>
      sueltas.includes(parte) || (parte.length >= LARGO_DISTINTIVO && pegado.includes(parte)),
  );
}

/** ¿El texto junta un nombre y un apellido del participante? Tolera dos palabras en medio. */
export function textoRevelaNombre(texto: string, nombres: string, apellidos: string): boolean {
  const delTexto = palabras(texto);
  const deNombre = new Set(partesDelNombre(nombres));
  const deApellido = new Set(partesDelNombre(apellidos));

  return delTexto.some((palabra, i) => {
    const cercanas = delTexto.slice(i + 1, i + 4);
    return (
      (deNombre.has(palabra) && cercanas.some((otra) => deApellido.has(otra))) ||
      (deApellido.has(palabra) && cercanas.some((otra) => deNombre.has(otra)))
    );
  });
}
