/** Cédula ecuatoriana: 10 dígitos, provincia 01–24 o 30 y dígito verificador módulo 10. */
export function cedulaValida(cedula: string): boolean {
  if (!/^\d{10}$/.test(cedula)) return false;

  const provincia = Number(cedula.slice(0, 2));
  if ((provincia < 1 || provincia > 24) && provincia !== 30) return false;

  const digitos = Array.from(cedula, Number);
  const suma = digitos.slice(0, 9).reduce((total, digito, i) => {
    const producto = i % 2 === 0 ? digito * 2 : digito;
    return total + (producto > 9 ? producto - 9 : producto);
  }, 0);

  return (10 - (suma % 10)) % 10 === digitos[9];
}

/** Muestra solo los 4 últimos dígitos: "******3456". */
export function ocultarCedula(cedula: string): string {
  return cedula.slice(-4).padStart(cedula.length, '*');
}
