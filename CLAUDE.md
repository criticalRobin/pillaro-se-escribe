# Píllaro se escribe — sitio del concurso

Sitio de una sola edición para el concurso literario "Píllaro se escribe: Concurso de Literatura y Tradición sobre la Diablada Pillareña" (Santiago de Píllaro, Ecuador). Landing + formulario de postulación sin registro con carga de PDF + panel de organizadoras. Todo en planes gratuitos.

- Especificación técnica completa: @docs/especificacion.md
- Diseño (fuente de verdad visual): `design/` (paquete de Claude Design). Lee su README antes de tocar UI.
- Idioma del sitio, textos, mensajes de error y commits: **español**. Código (variables, funciones, tipos): inglés o español, pero consistente dentro de cada archivo; los nombres de tablas y columnas de la base van en español (ver especificación).

## Comandos

```bash
npm run dev        # servidor local en http://localhost:4321
npm run build      # build de producción (debe pasar antes de cada commit)
npm run preview    # sirve el build
npm run check      # astro check: tipos de .astro y .ts
npm run test       # Vitest: validaciones (cédula, edad, palabras, esquemas Zod)
npm run lint       # ESLint + Prettier
```

Si algún script no existe todavía, créalo en `package.json` en vez de saltarte el paso.

## Stack

- **Astro** (TypeScript estricto, salida estática). Endpoints de API en `src/pages/api/**` con `export const prerender = false`; adaptador `@astrojs/vercel`, runtime Node.
- **Angular** standalone vía `@analogjs/astro-angular`, SOLO como islas en `/postular`, `/finalistas` y `/admin`, con `client:visible` o `client:load`. La landing no debe cargar Angular.
- **Supabase**: Postgres + Auth (solo organizadoras). Nunca Supabase Storage.
- **AWS S3** (bucket privado) para PDF y videos, con `@aws-sdk/client-s3`, `@aws-sdk/s3-presigned-post` y `@aws-sdk/s3-request-presigner`.
- **Zod** para validar, con esquemas compartidos entre cliente y servidor en `src/lib/schemas/`.
- **Nodemailer** + Gmail (contraseña de aplicación) para los correos. **Cloudflare Turnstile** como anti-bot.
- **pdfjs-dist** (navegador) y **unpdf** (servidor) para contar palabras y páginas.

## Estructura

```
src/
  pages/            # rutas .astro; api/ = endpoints de servidor
  components/       # componentes .astro (landing, UI estática)
  islands/          # componentes Angular standalone (formulario, panel, contador)
  layouts/
  content/          # colecciones de contenido: todos los textos del sitio
  config/concurso.ts  # fechas, límites de palabras, margen, tamaños máximos
  lib/
    schemas/        # Zod compartido
    server/         # código solo de servidor: supabase, s3, mail, turnstile
    validation/     # cédula (módulo 10), edad, conteo de palabras
  styles/tokens.css # tokens de diseño como variables CSS
design/             # paquete de Claude Design (no editar)
docs/               # especificación
```

## Reglas de diseño

- El diseño en `design/` se reproduce **con fidelidad exacta** en 1440 px y 390 px, incluidos todos los estados (error, carga, vacío, éxito). No "mejores" ni simplifiques el diseño por tu cuenta; si algo no se puede implementar igual, pregunta.
- Ningún color, tamaño, espaciado, radio o sombra escrito a mano en componentes: todo sale de `src/styles/tokens.css`.
- Kaushan Script solo en logo, título del hero y lemas. Nunca en párrafos ni botones.
- Fuentes autoalojadas con Fontsource (subconjunto latino). Imágenes con `<Image>` de Astro (AVIF/WebP, lazy). Hero de menos de 150 KB en móvil; landing de menos de 1 MB.
- Accesibilidad AA: etiquetas visibles en todos los campos, foco visible, objetivos táctiles de 44 px o más, errores con ícono + texto (nunca solo color).
- No inventes ni cambies textos. Todo texto vive en `src/content/`. Si falta algo, deja `TODO:` y avísame.

## Reglas de código

- TypeScript estricto; nada de `any` sin justificar en un comentario.
- Fechas, límites y tamaños **solo** desde `src/config/concurso.ts`; nunca números mágicos en componentes o endpoints.
- Todo dato que llega a un endpoint se valida con Zod en el servidor, aunque ya se haya validado en el cliente.
- Componentes Angular: standalone, signals para el estado, `ChangeDetectionStrategy.OnPush`, formularios reactivos tipados.
- Funciones pequeñas y puras en `src/lib/validation/` con su test en Vitest al lado (`*.test.ts`).
- Mensajes de error al usuario: en español, cercanos, sin culpar, y diciendo cómo arreglarlo.

## Seguridad y datos (IMPORTANTE)

- Hay datos personales y de **menores de edad** (cédula, fecha de nacimiento, contacto). Nunca los expongas al navegador público, en logs, en URLs ni en mensajes de error.
- La clave `service_role` de Supabase y las credenciales de AWS solo se usan en `src/lib/server/` y en endpoints. Nunca con prefijo `PUBLIC_`, nunca importadas desde una isla o un componente cliente.
- RLS activado en todas las tablas, sin políticas para `anon`.
- El bucket S3 es privado. En la base se guarda **solo la clave del objeto** (`archivo_key`), nunca una URL. Descargas con URL GET prefirmada de 5 minutos generada en el servidor tras validar la sesión.
- Los PDF suben directo del navegador a S3 con POST prefirmado (`content-length-range` 1–5 242 880 bytes, `Content-Type: application/pdf`). Ningún archivo pasa por una función de Vercel (límite de 4,5 MB).
- Restricción única `(cedula, categoria)` en la base: un participante, una obra por categoría.
- No commitees `.env`. Mantén `.env.example` actualizado, sin valores.

## Forma de trabajar

1. Antes de una tarea grande, lee la parte relevante de la especificación y del diseño, y propón un plan corto. Espera aprobación antes de escribir mucho código.
2. Trabaja por entregas pequeñas en este orden: landing → `/postular` + API `iniciar`/`confirmar` + S3 → correo de confirmación → `/admin` (login, inicio, lista, ficha, exportar). Finalistas, videos y ganadores son fases posteriores: no los empieces sin que se pidan.
3. Después de cada entrega:
   - corre `npm run check`, `npm run test` y `npm run build`, y corrige todo lo que falle;
   - compara visualmente con el diseño en 1440 px y 390 px y reporta diferencias;
   - haz un commit en español con formato `tipo: descripción` (ej. `feat: formulario de postulación paso 4`).
4. Si la especificación y el diseño chocan: en lo funcional manda la especificación; en lo visual, el diseño. Si no está claro, pregunta.
5. Si `@analogjs/astro-angular` da problemas que no se resuelven en un intento razonable, avísame antes de cambiar de enfoque (la alternativa acordada es TypeScript sin framework para esa isla).

## Trampas conocidas

- Las islas de Analog solo aceptan componentes **standalone**; los outputs se escuchan con `addOutputListener` de `@analogjs/astro-angular/utils`.
- `pdfjs-dist` necesita configurar su worker (`GlobalWorkerOptions.workerSrc`) con la URL del build; sin eso falla en producción aunque funcione en dev.
- La edad se calcula a la fecha de envío; Poesía: 12–17 años, Cuento y Reportaje: 18 o más.
- El conteo de palabras admite un margen configurable (10 % por defecto) porque el PDF incluye título, categoría y seudónimo.
- El correo puede fallar sin invalidar la postulación: se registra en `correos_log` y se muestra el código igual.
- Supabase gratuito se pausa tras 7 días sin actividad; no afecta el desarrollo activo.