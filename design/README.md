# Paquete de diseño

Copia exacta del diseño "Píllaro se escribe" hecho en Claude Design. Es la fuente de verdad visual del sitio.
**No se edita**: si el diseño cambia, se vuelve a descargar completo.

- Origen: artefacto `9aae2607-9760-4ccb-9e16-71dce3f1282f`, versión `1797194012-c5b1`.
- Descargado el 14 de diciembre de 2026. Las 70 piezas se comprobaron con su SHA-256.
- Este README es el único archivo propio; el paquete original no trae uno.

## Páginas

| Página del diseño | Archivos | Tamaño |
| --- | --- | --- |
| Landing | `Main.dc.html`, `Movil.dc.html` | 1440 y 390 px |
| Formulario · móvil | `form/movil/` (21 pantallas) | 390 px |
| Formulario · escritorio | `form/escritorio/` (5 pantallas) | 1440 px |
| Correo de confirmación | `correo/` (participante y representante) | 680 px |
| Componentes | `form/Componentes.dc.html` | 1440 px |
| Admin · escritorio | `admin/escritorio/` (17 pantallas) | 1440 px |
| Admin · móvil | `admin/movil/` (4 pantallas) | 390 px |
| Admin · componentes | `admin/Componentes.dc.html` | 1440 px |

`canvas.json` guarda el título, la página y la medida de cada pantalla.

## Cómo leerlo

- Cada `.dc.html` lleva su CSS en `<helmet>`, el contenido en `<x-dc>` y el estado en el `<script>` final.
  `{{ … }}`, `<sc-if>` y `<sc-for>` son la sintaxis de plantillas de Claude Design.
- Las pantallas citan `./support.js`, que no forma parte del paquete: **no se ven bien al abrirlas solas en el navegador**.
- Las dos versiones de la landing comparten HTML y CSS, con cortes en 1180 px y 760 px.
- Las imágenes `/_blob/<id>` de las pantallas están en `_blob/<id>.webp`.

## Imágenes

| Archivo en `_blob/` | Contenido | En la landing |
| --- | --- | --- |
| `b10fcaa1…` | Diablo del flyer | Hero |
| `01bfce05…` | Diablos bailando en la calle | El concurso |
| `ef8d479e…` | Iglesia y letrero de Píllaro | La Diablada |
| `a46b52f0…` | Diablo | Personajes |
| `82432afb…` | Pareja de línea | Personajes |
| `7a421da7…` | Guaricha | Personajes |
| `4b4fa9fa…` | Capariche | Personajes |
| `c4b08dc7…` | Banda municipal | Personajes |
| `af9ddb74…`, `7cafe5b9…`, `7f63032b…` | Retratos recortados | Organizadoras |
| `44b84c2b…`, `ae8634a8…`, `a8a57d7f…` | Retratos sin recortar | No se usan |
| `3b423182…`, `3b704a96…` | Caretas | No se usan |
