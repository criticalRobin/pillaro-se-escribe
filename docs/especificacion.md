# Píllaro se escribe — Especificación del sitio web

Dec 13, 2026 · @Camila

## Resumen y alcance

El sitio es una landing de una sola edición con un formulario de postulación sin registro: el participante llena sus datos, sube un PDF de máximo 5 MB y recibe un correo de confirmación. Todo corre en planes gratuitos (Vercel + Supabase + AWS S3 + Gmail) y se publica hoy, 13 de diciembre de 2026.

Las fechas del cronograma son provisionales: las organizadoras las ajustarán. Por eso viven en un único archivo de configuración y nunca se escriben a mano dentro de los componentes.

| Fase | Entrega | Cuándo |
| --- | --- | --- |
| 1 — MVP | Landing completa, formulario de postulación, carga de PDF, correo de confirmación, panel básico de organizadoras | Hoy |
| 1.1 — Mejoras | Revisión asistida de IA y plagio en el panel, exportación a Excel, logos de auspiciantes y redes | Antes del cierre de postulaciones |
| 2 — Videos | Enlace único por correo a cada finalista y carga del video MP4/MOV | Antes de notificar a finalistas |
| 3 — Ganadores | Sección de ganadores y, si los autores lo autorizan, lectura de los textos | Después de la gala |

Fuera de alcance: cuentas de usuario, calificación del jurado dentro de la web, certificados, confirmación de asistencia a la gala, otros idiomas.

## Stack tecnológico y arquitectura

La decisión es Astro en Vercel, Supabase para la base de datos y el inicio de sesión, AWS S3 para los archivos (PDF y videos) y Gmail para los correos. Firebase queda descartado: desde el 3 de febrero de 2026 Cloud Storage for Firebase exige el plan Blaze de pago por uso, con tarjeta vinculada, aunque el consumo sea bajo ([Firebase](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024)).

| Capa | Elección | Por qué |
| --- | --- | --- |
| Sitio | Astro, salida estática, TypeScript | Páginas livianas para conexiones lentas; todo el contenido se pre-renderiza |
| Islas interactivas | Angular con `@analogjs/astro-angular` | Solo componentes *standalone*; se usa en el formulario, el contador y el panel |
| API | Endpoints de Astro con `prerender = false` y `@astrojs/vercel` (runtime Node) | Validan, consultan Supabase, firman URLs de S3 y envían correos sin exponer secretos |
| Base de datos | Supabase Postgres (500 MB gratis) | Restricción única por cédula y categoría directamente en la base |
| Archivos | AWS S3, bucket privado en `us-east-1` (`@aws-sdk/client-s3`, `@aws-sdk/s3-presigned-post`, `@aws-sdk/s3-request-presigner`) | Volumen pequeño (unos pocos GB); permite POST prefirmado con rango de tamaño y cargas multipartes para videos |
| Autenticación | Supabase Auth, solo para las 3 organizadoras | Los participantes no crean cuenta |
| Correo | Cuenta Gmail del concurso con contraseña de aplicación + Nodemailer | Sin dominio propio, Resend y Brevo no sirven (ver Correos) |
| Anti-spam | Cloudflare Turnstile (gratis) | Evita envíos automáticos sin molestar con captchas visibles |
| PDF | `pdfjs-dist` en el navegador, `unpdf` en el servidor | Conteo de palabras y páginas antes y después de subir |
| Validación | Zod, esquema compartido entre cliente y servidor | Una sola definición de reglas |

Costos de S3: con unos pocos GB guardados y poco tráfico, el consumo del concurso queda en centavos de dólar al mes. Pero las cuentas de AWS creadas desde el 15 de julio de 2025 funcionan con créditos, y el plan gratuito se cierra a los 6 meses o cuando se agotan los créditos ([AWS](https://aws.amazon.com/free/terms)). Para conservar los archivos un año, al crear la cuenta conviene elegir el plan de pago, que también recibe los créditos iniciales y los descuenta del consumo. Además, configurar una alerta de presupuesto de 1 USD en AWS Budgets. Con una cuenta anterior a esa fecha, aplica el Free Tier antiguo.

Usuario IAM dedicado (`pillaro-uploader`) con una política que solo permite `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject`, `s3:AbortMultipartUpload` y `s3:ListMultipartUploadParts` sobre `arn:aws:s3:::pillaro-se-escribe/*`. Sus claves viven solo en Vercel.

Tres límites condicionan el diseño:

- **Vercel acepta como máximo 4,5 MB por petición a una función** ([Vercel](https://vercel.com/docs/concepts/solutions/file-storage)). Ningún archivo pasa por la API: el navegador sube directo a S3 con URLs prefirmadas y la API solo firma y verifica.
- **El tamaño se controla en S3 mismo**: el POST prefirmado lleva la condición `content-length-range` (1 byte a 5 MB) y `Content-Type: application/pdf`, así que S3 rechaza un archivo más grande antes de guardarlo.
- **Supabase pausa los proyectos gratuitos tras 7 días sin actividad** ([Supabase](https://supabase.com/docs/pricing)). Mientras el concurso esté abierto no pasará. Después de la gala, programar un ping semanal (GitHub Actions) o exportar los datos.
- **Angular pesa más que el resto de la página.** Las islas se cargan con `client:visible` y solo en `/postular`, `/finalistas` y `/admin`; la landing no descarga Angular. Si la integración de Analog da problemas hoy, el formulario se puede reescribir en TypeScript sin framework sin tocar la API.

Tampoco hay copias de seguridad automáticas en el plan gratuito de Supabase: exportar las tablas cada semana y al cierre de postulaciones. Los archivos de S3 se protegen activando el versionado del bucket y se respaldan con aws s3 sync o `rclone` en las mismas fechas.

## Mapa del sitio y contenido

El sitio tiene una landing larga con anclas y cuatro páginas aparte. El CTA "Postula tu obra" aparece en el encabezado, en el hero, en cada categoría y, en celulares, como barra fija inferior.

| Ruta | Propósito | Fase |
| --- | --- | --- |
| `/` | Landing con todas las secciones | 1 |
| `/postular` | Formulario y carga del PDF (isla Angular) | 1 |
| `/bases` | Bases completas, legibles e imprimibles | 1 |
| `/privacidad` | Política de privacidad y tratamiento de datos | 1 |
| `/admin` | Panel de organizadoras, con inicio de sesión, sin indexar | 1 |
| `/finalistas/video?t=…` | Carga del video con enlace único | 2 |
| `/ganadores` | Ganadores por categoría | 3 |

Secciones de la landing, en este orden:

1. **Encabezado fijo**: logo (título con pluma), menú de anclas y botón "Postula tu obra". En móvil, menú hamburguesa.
2. **Hero**: "Píllaro se escribe", subtítulo "Concurso de Literatura y Tradición sobre la Diablada Pillareña", frase "¡Porque nuestras tradiciones también se escriben!", contador regresivo al cierre de postulaciones (después del cierre, a la gala) y CTA.
3. **El concurso**: objetivo en dos frases y a quién va dirigido: adolescentes de 12 a 17 años de instituciones del cantón y adultos interesados en la cultura local.
4. **Categorías**: tres tarjetas. Poesía (12 a 17 años, 1 página, hasta 100 palabras), Cuento (18 o más, 500 a 900 palabras) y Reportaje (18 o más, 500 a 900 palabras). Cada una con su temática, lo que valora el jurado y un botón que abre `/postular` con la categoría ya elegida.
5. **Cómo participar**: cuatro pasos. Escribe tu obra; guárdala en PDF con título, categoría y seudónimo (sin tu nombre); llena el formulario y sube el PDF; recibe tu código de confirmación por correo. Debajo, los requisitos: obra original e inédita, sin IA, sin plagio, en español, una obra por categoría.
6. **Cronograma**: línea de tiempo con lanzamiento, recepción, evaluación, notificación a finalistas, videos y gala. Fechas desde la configuración, con la etapa actual resaltada.
7. **Evaluación**: dos etapas. Preselección de 5 finalistas por categoría con la rúbrica de 100 puntos; final con 70 % obra escrita y 30 % video de máximo 2 minutos. La decisión del jurado es inapelable.
8. **Premios**: adultos (cuento y reportaje, 6 ganadores), experiencia turística *full day* en Píllaro (almuerzo tradicional, Museo de la Careta, presentación de la Diablada, recorrido y certificado). Poesía: 1.º premio especial y kit de escritura, 2.º kit de lectura y escritura, 3.º incentivo cultural.
9. **La Diablada Pillareña**: texto breve sobre la fiesta, que se celebra del 1 al 6 de enero y fue declarada Patrimonio Cultural Inmaterial del Ecuador el 29 de diciembre de 2008 ([Dialnet](https://dialnet.unirioja.es/descarga/articulo/8213371.pdf)). Tarjetas de personajes: diablos, parejas de línea, guarichas, capariches y músicos. Sirve de inspiración y de gancho turístico.
10. **Gala de premiación**: 4 de enero de 2027, 9:30, Teatro Municipal de Píllaro. Programa resumido en 5 bloques y enlace a Google Maps.
11. **Organizadoras**: foto, nombre y cargo de Scarlett Brigitte Carrillo Haro (Reina del cantón 2026), Karen Nicol Tamay Jiménez (Señorita Turismo 2026) y María Belén Tite Haro.
12. **Jurado**: "Próximamente" hasta que se confirme; la sección se oculta sola si la lista está vacía.
13. **Auspiciantes**: grilla de logos; igual que el jurado, se oculta mientras no haya ninguno.
14. **Preguntas frecuentes**: acordeón con unas 8 preguntas (¿puedo participar en dos categorías?, ¿cómo convierto mi texto a PDF?, ¿puedo cambiar mi obra después de enviarla?, ¿qué pasa si soy menor?, ¿cómo sé que llegó?, entre otras).
15. **Pie de página**: redes sociales, correo de contacto, enlaces a bases y privacidad, y los lemas de campaña.

Todo el texto vive en colecciones de contenido de Astro (`src/content/*.json` o `.md`), y las fechas, en `src/config/concurso.ts`. Así, cambiar una fecha o añadir un jurado es editar un archivo y volver a publicar.

## Formulario de postulación y flujo de carga

La postulación es un formulario por pasos, sin cuenta, que termina con un código de confirmación (por ejemplo `CUE-014`). El envío es definitivo, y cada cédula puede presentar una obra por categoría.

### Campos

| Paso | Campo | Regla |
| --- | --- | --- |
| 1. Categoría | Poesía / Cuento / Reportaje | Obligatorio; llega preseleccionado desde la tarjeta |
| 2. Participante | Nombres y apellidos | Obligatorio, 3–120 caracteres |
| 2. Participante | Cédula | 10 dígitos, provincia 01–24 o 30, dígito verificador módulo 10 |
| 2. Participante | Fecha de nacimiento | Poesía: 12–17 años a la fecha de envío; Cuento y Reportaje: 18 o más |
| 2. Participante | Correo + confirmación del correo | Formato válido y ambos iguales |
| 2. Participante | Celular | `09` + 8 dígitos |
| 2. Participante | Institución educativa | Solo en Poesía: lista desplegable del cantón + opción "Otra" con texto libre |
| 3. Representante (solo menores) | Nombres, cédula, parentesco, celular, correo | Obligatorios; cédula validada igual que la del participante |
| 3. Representante | Consentimiento | Casilla: "Autorizo la participación de mi representado y el tratamiento de sus datos según la política de privacidad" |
| 4. Obra | Título | Obligatorio, hasta 150 caracteres |
| 4. Obra | Seudónimo | Obligatorio; no puede contener el nombre ni el apellido del participante |
| 4. Obra | Archivo | Solo PDF, máximo 5 MB; conteo de palabras y páginas en vivo |
| 5. Declaraciones | Obra original e inédita · sin IA · sin plagio · autorizo la difusión cultural con reconocimiento de autoría · acepto bases y privacidad | Cinco casillas obligatorias |
| 6. Revisión | Resumen de todo y botón "Enviar mi obra" | Avisa que después no se puede cambiar |

Validación de la cédula: implementar el algoritmo módulo 10 (coeficientes 2,1,2,1,2,1,2,1,2; si un producto supera 9 se le resta 9; el verificador es 10 menos el residuo de la suma entre 10, o 0).

### Flujo técnico

1. **En el navegador**: el formulario valida con Zod; `pdfjs-dist` lee el PDF, cuenta palabras y páginas y calcula su SHA-256. Si no tiene texto extraíble (PDF escaneado), pide exportarlo desde Word o Google Docs.
2. **`POST /api/postulaciones/iniciar`**: verifica Turnstile, revalida todo, comprueba edad y categoría, y crea la fila en estado `pendiente_archivo`; el índice único (cédula, categoría) rechaza duplicados. Genera la clave `obras/<categoria>/<uuid>.pdf` y devuelve un POST prefirmado de S3 (`createPresignedPost`), válido 15 minutos, con las condiciones `content-length-range` 1–5 242 880 bytes, `Content-Type: application/pdf` y la clave exacta.
3. **Carga directa a S3**: `XMLHttpRequest` con `FormData` y barra de progreso; si se corta, el navegador pide un POST nuevo y reintenta hasta 3 veces. Nunca pasa por Vercel.
4. **`POST /api/postulaciones/confirmar`**: el servidor hace `HeadObject` (existe y el tamaño coincide) y descarga el archivo para verificar que empiece con `%PDF` y coincida con el hash. Vuelve a contar palabras y páginas con `unpdf`, asigna el código correlativo, marca la fila `recibida` y envía el correo. Si algo no cumple, borra el objeto y devuelve el error.
5. **Pantalla de éxito**: código, título, categoría, fecha y hora, y aviso de revisar spam.

Una fila que siga en `pendiente_archivo` 2 horas después (carga abandonada) se borra junto con su objeto en S3, mediante un cron de Vercel cada hora. Así la cédula puede volver a intentarlo. En Supabase se guarda solo la clave del objeto, nunca una URL: el bucket es privado y no tiene dominio público.

### Instituciones educativas (JSON del desplegable)

Lista inicial de las 20 instituciones que registra el directorio para Santiago de Píllaro ([EscuelasEcuador](https://mail.escuelasecuador.com/tungurahua/santiago-de-pillaro)). Las organizadoras deben revisarla, porque el directorio no es oficial.

```json
["Unidad Educativa Isabel La Católica", "Unidad Educativa 12 de Noviembre", "Unidad Educativa Antonio Carrillo Moscoso", "Unidad Educativa La Inmaculada", "Escuela de Educación Básica Unión Nacional de Periodistas", "Unidad Educativa Fiscomisional Fray Bartolomé de las Casas - Salasaca", "Escuela de Educación Básica Mariscal Sucre", "Unidad Educativa Augusto Nicolás Martínez", "Unidad Educativa del Milenio Santiago de Píllaro", "Unidad Educativa Albert Einstein", "Unidad Educativa San José de Poaló", "Escuela de Educación Básica Gabriel Urbina", "Unidad Educativa Manuel del Carmen Pachano", "Continental School", "Unidad Educativa Hualcopo Duchicela", "Unidad Educativa Rumiñahui", "Unidad Educativa Especializada Santiago de Píllaro", "Unidad Educativa María Montessori", "Unidad Educativa Los Andes", "Unidad Educativa Jorge Álvarez", "Otra"]
```

## Validaciones: palabras, IA y plagio

El conteo de palabras se automatiza por completo. La detección de IA y de plagio, en cambio, solo genera alertas para las organizadoras y el jurado: nunca rechaza una obra por sí sola. No existe hoy una API gratuita, confiable y en español para ninguna de las dos cosas a este volumen. Además, los detectores fallan más con poemas de menos de 100 palabras.

| Validación | Cómo | Dónde actúa | Bloquea el envío |
| --- | --- | --- | --- |
| Formato y tamaño | Tipo MIME, firma `%PDF`, 5 MB o menos | Navegador y servidor | Sí |
| Extensión | Palabras y páginas con `pdfjs-dist` / `unpdf` | Navegador y servidor | Sí si supera en más de 10 % el máximo (110 en poesía, 990 en cuento y reportaje) o si el poema tiene más de 1 página; aviso si está cerca del límite o bajo el mínimo |
| PDF escaneado | Menos de 20 palabras extraíbles | Navegador | Sí, con instrucciones para exportarlo bien |
| Seudónimo filtrado | Busca nombre y apellidos del participante dentro del texto del PDF | Servidor | No; alerta en el panel |
| Duplicados internos | Hash idéntico, o similitud de trigramas (`pg_trgm`) alta entre obras | Base de datos | No; alerta en el panel |
| Plagio externo | Lista de 3 frases distintivas por obra con enlace a búsqueda exacta en Google; revisión manual | Panel | No |
| Uso de IA | Revisión manual de los 15 finalistas con detectores web gratuitos y criterio del jurado | Panel | No |

El margen del 10 % existe porque las bases piden que el PDF incluya título, categoría y seudónimo: esas palabras también se cuentan. Las organizadoras pueden ajustar ese margen en la configuración.

Sobre la IA, la evidencia aconseja prudencia. Las pruebas independientes de 2026 sitúan la precisión media de los detectores en torno al 86 % con texto sin modificar, y la bajan entre 15 y 30 puntos cuando el texto está parafraseado ([Fast.io](https://fast.io/resources/free-ai-detector-tools-2026/)). Las APIs con buena precisión son de pago. GPTZero, por ejemplo, ofrece gratis 10 000 palabras al mes ([Eden AI](https://www.edenai.co/post/top-free-ai-content-detection-apis-and-open-source-models)): alcanza para revisar a los 15 finalistas, no para todas las obras.

Propuesta para la fase 1.1: un botón "Analizar" en la ficha de cada finalista que envíe el texto a GPTZero con la cuota gratuita y guarde el resultado como dato orientativo. Antes de usarlo, las organizadoras deben aceptar que el texto sale a un tercero (esto va en la política de privacidad).

## Modelo de datos, seguridad y privacidad

Los datos personales y los archivos nunca son accesibles desde el navegador del público. Todas las tablas tienen RLS sin políticas para `anon`. Solo los endpoints del servidor (con la clave de servicio) y las organizadoras autenticadas pueden leerlos.

### Tablas

| Tabla | Campos principales | Notas |
| --- | --- | --- |
| `postulaciones` | `id` uuid, `codigo` (POE-001, CUE-001, REP-001), `categoria` enum, `estado` enum, `nombres`, `apellidos`, `cedula`, `fecha_nacimiento`, `edad_al_envio`, `correo`, `celular`, `institucion`, `titulo`, `seudonimo`, `archivo_key`, `archivo_bytes`, `archivo_sha256`, `palabras`, `paginas`, `alertas` jsonb, `declaraciones` jsonb con fecha y hora, `version_bases`, `creado_en`, `confirmado_en` | Índice único (`cedula`, `categoria`); índice único `codigo` |
| `representantes` | `postulacion_id`, `nombres`, `cedula`, `parentesco`, `celular`, `correo`, `consentimiento_en` | Solo para Poesía; uno por postulación |
| `obras_texto` | `postulacion_id`, `texto` | Texto extraído para buscar duplicados; índice GIN con `pg_trgm` |
| `correos_log` | `postulacion_id`, `tipo`, `enviado_en`, `error` | Permite reenviar y auditar |
| `admins` | `user_id` (Supabase Auth), `nombre` | Lista blanca de las 3 organizadoras |
| `tokens_video` | `postulacion_id`, `token_hash`, `expira_en`, `usado_en` | Fase 2 |

Estados de `postulaciones`: `pendiente_archivo` → `recibida` → `en_revision` → `finalista` / `no_seleccionada` / `descalificada` → `ganadora` (con `lugar` 1, 2 o 3).

### Seguridad

- Bucket S3 `pillaro-se-escribe` privado, con *Block Public Access* activado y cifrado SSE-S3. Supabase guarda solo la clave del objeto (`obras/...`, `videos/...`), nunca una URL pública. Las organizadoras descargan con URLs GET prefirmadas de 5 minutos que genera el servidor tras comprobar la sesión. Para el jurado, la descarga masiva renombra los archivos a `<codigo>_<seudonimo>.pdf`, sin datos personales.
- Usuario IAM con permisos mínimos solo sobre ese bucket (ver Stack). CORS del bucket: solo el dominio de Vercel, métodos `POST`, `PUT` y `GET`, cabecera expuesta `ETag` (necesaria para la carga multipartes).
- Reglas de ciclo de vida: cancelar cargas multipartes incompletas después de 1 día y borrar versiones anteriores a los 30 días.
- Secretos (`SUPABASE_SERVICE_ROLE_KEY`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `S3_BUCKET`, contraseña de aplicación de Gmail, clave secreta de Turnstile) solo en variables de entorno de Vercel, nunca con prefijo `PUBLIC_`.
- Límite de 5 intentos de postulación por IP y hora, guardando la IP con hash.
- Cabeceras de seguridad (CSP que permita `connect-src` hacia `https://pillaro-se-escribe.s3.us-east-1.amazonaws.com`, HSTS, `X-Frame-Options`) en `vercel.json`. `/admin` y `/finalistas` llevan `noindex`.
- Las organizadoras entran con correo y contraseña de Supabase Auth, con el registro público desactivado.

### Privacidad (Ley Orgánica de Protección de Datos Personales del Ecuador)

- Responsables del tratamiento: las tres organizadoras, con un correo de contacto para ejercer derechos de acceso, rectificación y eliminación.
- Finalidad: gestionar la participación, contactar a finalistas y difundir las obras con reconocimiento de autoría.
- Base: consentimiento expreso del participante o, si es menor, de su representante legal, con fecha, hora y versión de las bases aceptadas.
- Datos sensibles: cédula y datos de menores. Se recogen solo los necesarios y no se muestran nunca en la web pública (los ganadores aparecen con nombre, o con seudónimo si así lo piden).
- Conservación: 1 año desde la gala. Una tarea programada borra los datos personales y los archivos el 4 de enero de 2028; quedan solo títulos, seudónimos y los textos autorizados para la antología.

Esta política es un borrador técnico. Conviene que una persona con formación legal revise `/privacidad` antes de publicarla.

## Correos automáticos

Los correos salen de una cuenta Gmail creada para el concurso (por ejemplo `pillaroseescribe@gmail.com`), con verificación en dos pasos y una contraseña de aplicación, y se envían con Nodemailer desde los endpoints de Vercel. La razón es que no hay dominio. Sin dominio verificado, Resend solo entrega al correo del dueño de la cuenta ([Resend](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)), y Brevo pide autenticar un dominio propio para que sus correos lleguen ([WP Mail SMTP](https://wpmailsmtp.com/docs/how-to-set-up-the-sendinblue-mailer-in-wp-mail-smtp/)).

| Correo | Destinatario | Disparador | Fase |
| --- | --- | --- | --- |
| Confirmación de recepción: código, título, categoría, seudónimo, fecha y hora, y recordatorio de que el envío es definitivo | Participante (y representante, en copia, si es menor) | Al confirmar la carga | 1 |
| Resumen diario de nuevas postulaciones | Organizadoras | Cron de Vercel, 20:00 | 1.1 |
| Notificación de finalista con enlace único para subir el video | Finalista | Botón en el panel | 2 |
| Recordatorio del video | Finalistas sin video | 48 h antes del cierre | 2 |
| Agradecimiento a no seleccionados | Resto de participantes | Botón en el panel, en lotes | 2 (opcional) |

Reglas de implementación:

- Plantillas HTML sencillas, con estilos en línea y versión en texto plano, usando los colores del sitio. Remitente "Píllaro se escribe" y respuesta a la misma cuenta.
- Si el envío falla, la postulación queda igual de válida: la pantalla de éxito muestra el código, el error se registra en `correos_log` y el panel tiene un botón "Reenviar".
- Los envíos masivos (fase 2) salen en lotes con pausa entre mensajes, porque Gmail limita los envíos diarios de cuentas personales (alrededor de 500 al día).
- Mejora opcional: con un dominio (unos 10 USD al año) se pasa a Resend gratis, con 3 000 correos al mes y 100 al día ([Resend](https://resend.com/docs/knowledge-base/what-is-resend-pricing)) y mejor entregabilidad. Para eso solo hay que cambiar el transportador.

## Panel de organizadoras

El panel `/admin` es una isla Angular con inicio de sesión de Supabase. Sirve para gestionar las postulaciones; el jurado califica fuera de la web.

- **Inicio**: totales por categoría y estado, postulaciones por día y número de alertas abiertas.
- **Lista**: tabla con código, categoría, título, seudónimo, palabras, estado, alertas y fecha. Filtros por categoría, estado y "con alertas", y búsqueda por código, nombre o cédula.
- **Ficha**: datos del participante y del representante, vista previa del PDF (URL firmada), conteo de palabras y páginas, alertas, frases para comprobar plagio e historial de correos. Acciones: cambiar estado, marcar finalista, descalificar con motivo y reenviar confirmación.
- **Exportar**: Excel o CSV con todos los datos (uso interno), y ZIP por categoría con los PDF renombrados `<codigo>_<seudonimo>.pdf` y una planilla anónima (código, seudónimo, título) para el jurado.
- **Configuración** (fase 1.1): fechas y margen de palabras se editan en el código en la fase 1; más adelante pueden pasar a una tabla editable.

Cada cambio de estado guarda quién lo hizo y cuándo.

## Fases 2 y 3: videos de finalistas y ganadores

### Fase 2 — Carga de videos

Recomendación para el acceso: un enlace único por correo más una segunda comprobación con los 4 últimos dígitos de la cédula. Funciona sin cuentas y protege al finalista si el correo se reenvía.

1. Al marcar finalistas en el panel, el servidor genera un token aleatorio de 32 bytes por persona, guarda solo su hash en `tokens_video` con vencimiento al cierre de videos y envía el enlace `/finalistas/video?t=<token>`.
2. La página valida el token, muestra el título de la obra y pide los 4 últimos dígitos de la cédula. Con 5 intentos fallidos, el token se bloquea.
3. El navegador lee la duración del video y la valida. Después, `POST /api/videos/iniciar` crea una carga multipartes en S3 (`CreateMultipartUpload`) con la clave `videos/<categoria>/<codigo>.<mp4|mov>`.
4. El video se corta en partes de 8 MB. Para cada parte, la API firma una URL `UploadPart` y el navegador la sube con PUT; una parte fallida se reintenta sola, sin repetir las demás. El progreso se guarda en `localStorage`, así que si se cierra la pestaña se retoma desde la última parte.
5. `POST /api/videos/completar` cierra la carga (`CompleteMultipartUpload`) con los `ETag` de cada parte, verifica tamaño y tipo, y guarda la clave en la postulación. El finalista puede reemplazar su video hasta el cierre; después, el enlace caduca.

En S3 no hay límite práctico de tamaño por archivo. El volumen total es pequeño:

| Concepto | Cálculo | Total |
| --- | --- | --- |
| Videos | 15 finalistas × 300 MB como máximo | 4,5 GB |
| PDF | 500 obras × 5 MB en el peor caso (lo normal es menos de 0,5 MB) | 2,5 GB |
| Margen | Reemplazos de video y cargas incompletas | 3 GB |

- Formatos MP4 y MOV (MIME `video/mp4` y `video/quicktime`), máximo 300 MB y 2 minutos, con 5 segundos de tolerancia.
- Recomendación en pantalla: grabar en 1080p horizontal. El 4K no hace falta para la proyección y triplica el tiempo de subida.
- Plan B en el mismo formulario: pegar un enlace de YouTube (no listado) o de Google Drive si la conexión no permite subir el archivo.
- Antes de la gala, el panel descarga todos los videos en un ZIP para proyectarlos sin depender de internet en el teatro. Es la única descarga grande (unos 4 GB), así que la transferencia de salida de S3 queda baja.

### Fase 3 — Ganadores

Página `/ganadores` estática, generada desde `src/content/ganadores.json`, con lugar, nombre (o seudónimo si el autor lo prefiere), título y categoría, más fotos de la gala. En la categoría de poesía (menores) se muestran solo nombre y unidad educativa. Si los autores lo autorizan, cada obra ganadora puede tener su página de lectura: así empieza la antología "Píllaro se escribe: Historias de nuestra Diablada". Al publicarse, la landing reemplaza el hero por un anuncio de ganadores.

## Identidad visual

El sitio retoma el flyer: fondo crema y pergamino, bloques de pincelada vino, un toque de rojo de careta y ámbar dorado. El tono es festivo y popular. Los colores se midieron sobre el flyer y se ajustaron para que todo texto cumpla el contraste mínimo AA de 4,5:1.

| Token | Hex | Uso | Contraste verificado |
| --- | --- | --- | --- |
| `vino` | #731027 | Color principal: pinceladas, encabezados, botones, barra del CTA | 10,5:1 sobre crema |
| `vino-oscuro` | #4A0A19 | Pie de página, hover de botones | 14,2:1 con texto crema |
| `rojo-careta` | #A8172A | "Diablada Pillareña", acentos, estados activos | 6,8:1 sobre crema |
| `ambar` | #E3A13A | Subrayados de pincel, íconos, contador, detalles sobre vino | 5,1:1 sobre vino; no usar como texto sobre crema (2,0:1) |
| `ocre` | #9A5A12 | Texto dorado sobre fondos claros (fechas, etiquetas) | 5,0:1 sobre crema |
| `pergamino` | #F5D3B5 | Tarjetas, etiquetas de papel rasgado, tarjetas del cronograma | 12,1:1 con texto tinta |
| `crema` | #FDF3EA | Fondo base de la página | — |
| `tinta` | #2E1418 | Texto de cuerpo | 15,6:1 sobre crema |
| `pluma-azul` | #1F4E9E | Solo decorativo (plumas, confeti); enlaces en el pie si hace falta | 7,3:1 sobre crema |
| `pluma-amarilla` | #F2C230 | Solo decorativo y sobre vino | 6,8:1 sobre vino |

Estados de formulario: error en `rojo-careta` con ícono y texto (nunca solo color), éxito en verde #2F6B3A, foco con anillo de 3 px en `ambar` sobre fondos oscuros y en `vino` sobre claros.

### Tipografía

| Rol | Fuente (Google Fonts, autoalojada con Fontsource) | Uso |
| --- | --- | --- |
| Display manuscrita | Kaushan Script | Logo, título del hero y lemas (¡Porque nuestras tradiciones…!); nunca en párrafos ni botones |
| Títulos | Montserrat 700–800, mayúsculas para etiquetas | Encabezados de sección, nombres de categoría, botones |
| Cuerpo | Source Sans 3, 400 y 600 | Textos, formularios, bases |

Escala base de 16 px en móvil y 18 px en escritorio, con interlineado de 1,6 para el cuerpo. Solo los subconjuntos latinos y como máximo 5 archivos de fuente; las del hero se precargan.

### Recursos gráficos

- **Logo**: el título "Píllaro se escribe" en Kaushan Script con la pluma, en versiones horizontal, apilada y monocroma crema, en SVG.
- **Motivos**: pinceladas vino detrás de los títulos, etiquetas de pergamino rasgado, salpicaduras de pincel como en el flyer y una cenefa inspirada en los bordados del traje del diablo como separador entre secciones.
- **Íconos**: línea de 1,75 px en `vino` (Lucide o Phosphor): pluma, libro abierto, periódico, calendario, trofeo, estrella, como en el flyer.
- **Imágenes**: la ilustración del diablo del flyer (es material del concurso) para el hero. Las fotos de la Diablada, la iglesia y el teatro deben ser de Wikimedia Commons u otras con licencia libre y su atribución, o fotos cedidas por fotógrafos del cantón. Las fotos de prensa (EFE, Primicias, El Universo) tienen derechos y no se pueden usar sin permiso.
- **Rendimiento**: componente `<Image>` de Astro con AVIF y WebP, carga diferida y menos de 150 KB para el hero en móvil. La página inicial debería pesar menos de 1 MB.

## Guía para Claude Design

A Claude Design se le pide un conjunto de pantallas en alta fidelidad que luego se implementan en Astro. Conviene adjuntar el flyer y pegar el prompt de abajo, y pedir las pantallas en tres rondas para revisar cada una antes de seguir.

### Pantallas a pedir

| Ronda | Pantalla | Tamaños |
| --- | --- | --- |
| 1 | Landing completa (las 15 secciones) | Escritorio 1440 px y móvil 390 px |
| 2 | `/postular`: los 6 pasos, estado de error, carga en progreso, carga fallida con reintento y pantalla de éxito con código | Móvil 390 px primero, luego escritorio |
| 2 | Correo de confirmación | 600 px |
| 3 | `/admin`: inicio de sesión, lista con filtros y ficha de postulación | Escritorio 1440 px |
| 3 | `/bases` y `/privacidad` (página de texto largo) | Escritorio y móvil |

### Criterios para revisar cada ronda

- El CTA "Postula tu obra" se ve sin hacer scroll en móvil y existe la barra fija inferior.
- Los colores son solo los tokens de la tabla de identidad, y la manuscrita aparece solo en logo, hero y lemas.
- Contraste AA en todos los textos, y botones y campos de al menos 44 px de alto.
- Nada que dependa de video de fondo, *parallax* pesado o fuentes extra: el público tiene conexiones lentas.
- Los componentes se repiten (tarjeta, botón, campo, etiqueta de pergamino), así que pasan directo a componentes de Astro y Angular.

### Prompt para pegar en Claude Design

```markdown
Diseña el sitio web del concurso "Píllaro se escribe: Concurso de Literatura y Tradición sobre la Diablada Pillareña" (cantón Santiago de Píllaro, Tungurahua, Ecuador). Adjunto el flyer oficial: el sitio debe sentirse como su versión web.

TONO: festivo y popular, de fiesta andina, cálido y orgulloso de la tradición. No corporativo, no minimalista frío.

PÚBLICO: adolescentes de 12 a 17 años de colegios del cantón (casi todos desde el celular) y adultos interesados en la literatura y la cultura local. Hay conexiones lentas: diseña primero para móvil y sin efectos pesados.

OBJETIVO PRINCIPAL: que la gente postule su obra. El botón "Postula tu obra" debe estar en el encabezado, en el hero, en cada tarjeta de categoría y, en móvil, como barra fija inferior.

COLORES (usa solo estos):
- vino #731027 (principal: pinceladas detrás de títulos, botones)
- vino-oscuro #4A0A19 (pie, hover)
- rojo-careta #A8172A (acentos, "Diablada Pillareña")
- ambar #E3A13A (subrayados de pincel, íconos y detalles sobre vino; nunca como texto sobre crema)
- ocre #9A5A12 (texto dorado sobre fondos claros)
- pergamino #F5D3B5 (tarjetas, etiquetas de papel rasgado)
- crema #FDF3EA (fondo)
- tinta #2E1418 (texto)
- pluma-azul #1F4E9E y pluma-amarilla #F2C230 (solo decorativo: plumas, confeti)

TIPOGRAFÍA: Kaushan Script solo para el logo, el título del hero y los lemas; Montserrat 700–800 para títulos y botones; Source Sans 3 para el cuerpo (16 px móvil, 18 px escritorio, interlineado 1,6).

MOTIVOS: pinceladas vino detrás de títulos, etiquetas de pergamino con borde rasgado, salpicaduras de pincel, la ilustración del diablo del flyer en el hero, una cenefa inspirada en los bordados del traje del diablo como separador, íconos de línea en vino (pluma, libro abierto, periódico, calendario, trofeo, estrella).

LOGO: "Píllaro se escribe" en Kaushan Script con una pluma, como en el flyer.

SECCIONES DE LA LANDING (en orden):
1. Encabezado fijo: logo, menú (Concurso, Categorías, Cómo participar, Cronograma, Premios, La Diablada, Gala, Preguntas) y botón "Postula tu obra".
2. Hero: "Píllaro se escribe" + "Concurso de Literatura y Tradición sobre la Diablada Pillareña" + "¡Porque nuestras tradiciones también se escriben!", contador regresivo (días, horas, minutos) al cierre de postulaciones y CTA.
3. El concurso: objetivo y a quién va dirigido.
4. Categorías: 3 tarjetas. Poesía (12–17 años, 1 página, hasta 100 palabras), Cuento (adultos, 500–900 palabras), Reportaje (adultos, 500–900 palabras), cada una con temática y botón "Postular en esta categoría".
5. Cómo participar: 4 pasos numerados + requisitos (original e inédita, sin IA, sin plagio, en español, PDF con título, categoría y seudónimo, una obra por categoría).
6. Cronograma: línea de tiempo con la etapa actual resaltada (lanzamiento, recepción, evaluación, finalistas, videos, gala).
7. Evaluación: preselección de 5 finalistas por categoría (rúbrica de 100 puntos) y final con 70 % obra escrita y 30 % video de 2 minutos.
8. Premios: experiencia turística full day en Píllaro para cuento y reportaje; premio especial y kits para poesía.
9. La Diablada Pillareña: texto breve + tarjetas de personajes (diablos, parejas de línea, guarichas, capariches, músicos).
10. Gala: 4 de enero de 2027, 9:30, Teatro Municipal de Píllaro, programa resumido y botón "Cómo llegar".
11. Organizadoras: 3 tarjetas con foto, nombre y cargo.
12. Jurado y 13. Auspiciantes: estados "Próximamente" elegantes.
14. Preguntas frecuentes en acordeón.
15. Pie: redes, contacto, bases, privacidad y lemas.

FORMULARIO /postular (móvil primero): pasos con barra de progreso. 1 Categoría, 2 Tus datos, 3 Representante legal (solo si eres menor), 4 Tu obra (título, seudónimo, zona para arrastrar o elegir el PDF con conteo de palabras en vivo y medidor de extensión), 5 Declaraciones (5 casillas), 6 Revisar y enviar. Diseña también: errores en línea con ícono y texto, carga con porcentaje, carga fallida con "Reintentar" y pantalla de éxito con el código grande (ej. CUE-014) y aviso de revisar spam.

ACCESIBILIDAD: contraste AA, objetivos táctiles de 44 px o más, foco visible, errores nunca solo por color.

EVITA: video de fondo, parallax, glassmorphism, degradados arcoíris, ilustraciones genéricas de stock, más fuentes de las indicadas.

ENTREGA: escritorio 1440 px y móvil 390 px, y una hoja de componentes (botones primario y secundario, campo, casilla, tarjeta de categoría, etiqueta de pergamino, ítem del cronograma, acordeón).
```

## Pendientes y plan de trabajo de hoy

### Por confirmar con las organizadoras

- [ ] Fechas definitivas del cronograma (en especial evaluación y notificación de finalistas).
- [ ] Crear la cuenta Gmail del concurso, activar la verificación en dos pasos y generar la contraseña de aplicación. Crear también la cuenta de AWS (plan de pago con créditos y alerta de 1 USD) y la de Cloudflare para Turnstile.
- [ ] Redes sociales, correo y teléfono de contacto para el pie.
- [ ] Fotos y cargos de las tres organizadoras.
- [ ] Jurado y auspiciantes, cuando se confirmen.
- [ ] Revisar la lista de instituciones educativas.
- [ ] La edad se calcula a la fecha de envío (propuesta) o al cierre de postulaciones.
- [ ] Margen de extensión del 10 % y qué hacer con obras bajo el mínimo de 500 palabras (propuesta: aviso, no bloqueo).
- [ ] Ganadores publicados con nombre o con seudónimo.
- [ ] Fecha de cierre de videos y si la duración máxima cambia según la categoría.
- [ ] Revisión legal del texto de privacidad.
- [ ] Fotos con licencia libre o cedidas por fotógrafos locales.

### Plan de hoy (una persona, unas 10 horas)

La idea es publicar hoy con los tokens de color y tipografía aplicados y un diseño sobrio. Cuando llegue el de Claude Design se reestiliza sin tocar la lógica.

1. **Infraestructura (1 h)**: proyecto Supabase (tablas, índices, RLS, usuarios admin); bucket S3 privado con CORS, versionado, reglas de ciclo de vida, usuario IAM restringido y alerta de presupuesto; proyecto Vercel en `pillaroseescribe.vercel.app` o similar; claves de Turnstile; cuenta Gmail.
2. **Base de Astro (1 h)**: proyecto, `@astrojs/vercel`, `@analogjs/astro-angular`, tokens CSS, fuentes, layout, `src/config/concurso.ts` y colecciones de contenido.
3. **Landing (2 h)**: las 15 secciones con el contenido real y el contador.
4. **Postulación (3 h)**: isla Angular por pasos, Zod compartido, `pdfjs-dist`, endpoints `iniciar` y `confirmar` con POST prefirmado de S3, carga con progreso y reintentos.
5. **Correo (0,5 h)**: plantilla de confirmación y envío con Nodemailer.
6. **Panel mínimo (1,5 h)**: inicio de sesión, lista con filtros, ficha y descarga con URL GET prefirmada.
7. **Pruebas y publicación (1 h)**: envío completo desde un celular con red lenta simulada, duplicado de cédula, menor con representante, PDF de 6 MB (S3 debe rechazarlo), PDF escaneado, carga cortada a la mitad y correo en Gmail y Outlook.

El margen de error está en el paso 4. Si la integración de Angular se complica, conviene publicar el formulario en TypeScript sin framework y migrarlo después.

## Fuentes

- [Firebase — Cambios de Cloud Storage y plan Blaze](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024)
- [AWS — Términos del Free Tier](https://aws.amazon.com/free/terms)
- [Cloudflare — Precios de R2](https://developers.cloudflare.com/r2/pricing/) (alternativa evaluada)
- [Supabase — Precios y límites del plan gratuito](https://supabase.com/docs/pricing)
- [Vercel — Almacenamiento de archivos y límite de 4,5 MB](https://vercel.com/docs/concepts/solutions/file-storage)
- [npm — @analogjs/astro-angular](https://npmjs.com/package/@analogjs/astro-angular)
- [Resend — Error 403 con el dominio resend.dev](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)
- [Resend — Precios](https://resend.com/docs/knowledge-base/what-is-resend-pricing)
- [WP Mail SMTP — Configuración de Brevo](https://wpmailsmtp.com/docs/how-to-set-up-the-sendinblue-mailer-in-wp-mail-smtp/)
- [Fast.io — Precisión de detectores de IA gratuitos en 2026](https://fast.io/resources/free-ai-detector-tools-2026/)
- [Eden AI — APIs de detección de contenido IA](https://www.edenai.co/post/top-free-ai-content-detection-apis-and-open-source-models)
- [EscuelasEcuador — Instituciones de Santiago de Píllaro](https://mail.escuelasecuador.com/tungurahua/santiago-de-pillaro)
- [Dialnet — La Diablada Pillareña como patrimonio inmaterial](https://dialnet.unirioja.es/descarga/articulo/8213371.pdf)
