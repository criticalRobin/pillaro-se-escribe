/** Separa los miles con un espacio que no se parte: "1 020". */
export function numero(valor: number): string {
  return String(valor).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
}

/** "284 KB", "5 MB" o "7,2 MB". */
export function peso(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb < 1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${mb.toFixed(1).replace(/\.0$/, '').replace('.', ',')} MB`;
}

export interface Tramo {
  texto: string;
  enlace: string | null;
}

/** Parte un texto con enlaces escritos como `[bases](/bases)`. */
export function tramos(texto: string): Tramo[] {
  return texto
    .split(/(\[[^\]]+\]\([^)]+\))/)
    .filter((parte) => parte !== '')
    .map((parte) => {
      const enlace = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(parte);
      return enlace
        ? { texto: enlace[1] ?? '', enlace: enlace[2] ?? null }
        : { texto: parte, enlace: null };
    });
}
