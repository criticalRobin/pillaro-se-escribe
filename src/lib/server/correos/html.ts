/** Piezas para escribir correos en HTML. */
import tokens from '../../../styles/tokens.css?raw';

/** HTML ya listo: no se vuelve a escapar al insertarlo en otra plantilla. */
export class Html {
  constructor(readonly codigo: string) {}
}

const ENTIDADES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

type Valor = string | number | Html | null | readonly Html[];

function insertar(valor: Valor): string {
  if (valor === null) return '';
  if (valor instanceof Html) return valor.codigo;
  if (typeof valor === 'object') return valor.map(insertar).join('');
  return String(valor).replace(/[&<>"']/g, (letra) => ENTIDADES[letra] ?? letra);
}

// Un token se repite si cambia en móvil: vale el primero, el de escritorio.
const TOKENS = new Map(
  [...tokens.matchAll(/(--[\w-]+):\s*([^;]+);/g)]
    .reverse()
    .map(([, nombre = '', valor = '']) => [nombre, valor.trim()]),
);

/**
 * Cambia cada `var(--token)` por su valor, y los rem por px.
 * Los programas de correo no entienden variables CSS, y varios tampoco rem.
 */
function aplicarTokens(codigo: string): string {
  return codigo.replace(/var\((--[\w-]+)\)/g, (_, nombre: string) => {
    const valor = TOKENS.get(nombre);
    if (valor === undefined) throw new Error(`No existe el token ${nombre}`);
    return valor.replace(/([\d.]+)rem/g, (_rem, cantidad: string) => `${Number(cantidad) * 16}px`);
  });
}

/**
 * Plantilla HTML. Escapa todo lo que se inserta: el título y el seudónimo los escribe cualquiera.
 * Los tokens se aplican solo a la plantilla, nunca a los datos.
 */
export function marcado(partes: TemplateStringsArray, ...valores: Valor[]): Html {
  return new Html(String.raw({ raw: partes.map(aplicarTokens) }, ...valores.map(insertar)));
}

/** Estilos en línea, para usar dentro de `style="…"`. */
export function estilo(partes: TemplateStringsArray, ...otros: Html[]): Html {
  return new Html(aplicarTokens(String.raw({ raw: partes }, ...otros.map(({ codigo }) => codigo))));
}
