# Cuentas y claves

Guía para crear los servicios que usa `/postular`. Toma entre 30 y 45 minutos.

**Las claves van solo en dos lugares:** tu archivo `.env` local y las variables de entorno de Vercel.
No las pegues en chats, correos, capturas ni en el repositorio.

Antes de empezar, copia `.env.example` como `.env`. Cada paso indica qué línea completar.

## 1. Supabase (base de datos)

1. Crea un proyecto en [supabase.com](https://supabase.com), plan gratuito, región **East US (North Virginia)**.
2. En **Authentication → Sign In / Providers**, desactiva el registro de usuarios nuevos.
3. En **SQL Editor**, pega y ejecuta, uno por uno y en orden, los archivos de `supabase/migrations/`:
   primero `0001_postulaciones.sql` y luego `0002_correos.sql`. Cada uno se ejecuta una sola vez.
4. En la configuración del proyecto, copia:
   - la URL del proyecto → `SUPABASE_URL`. Termina en `.supabase.co`, sin `/rest/v1/`
   - la clave secreta de servidor (`service_role` o `sb_secret_…`) → `SUPABASE_SERVICE_ROLE_KEY`

> La clave secreta se salta toda la seguridad de las tablas. Nunca uses en su lugar la `anon` ni la `publishable`.

## 2. AWS S3 (archivos)

### Bucket

1. Crea la cuenta con el **plan de pago**: también recibe los créditos iniciales y no se cierra a los 6 meses.
2. En **Billing → Budgets**, crea una alerta de 1 USD al mes.
3. En **S3**, crea un bucket en `us-east-1`. El nombre debe ser único en todo el mundo: si `pillaro-se-escribe` está ocupado, usa otro.
   - **Block all public access:** activado.
   - **Versioning:** activado.
   - **Cifrado:** SSE-S3.
4. Completa `S3_REGION=us-east-1` y `S3_BUCKET` con el nombre.

### CORS

En **Permissions → CORS**, cambia el dominio por el real de Vercel:

```json
[
  {
    "AllowedOrigins": ["http://localhost:4321", "https://TU-PROYECTO.vercel.app"],
    "AllowedMethods": ["POST", "PUT", "GET"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

### Reglas de borrado

En **Management → Lifecycle rules**, crea dos:

| Regla | Alcance | Acciones |
| --- | --- | --- |
| `limpiar-pendientes` | Prefijo `pendientes/` | Vencer objetos a 1 día y borrar versiones anteriores a 1 día |
| `limpiar-versiones` | Todo el bucket | Borrar versiones anteriores a los 30 días y cancelar cargas multipartes incompletas a 1 día |

> Revisa que la primera regla tenga el prefijo `pendientes/`. Sin él, borraría las obras.

### Usuario con permisos mínimos

1. En **IAM → Users**, crea `pillaro-uploader`, sin acceso a la consola.
2. Agrégale esta política, con el nombre de tu bucket:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:AbortMultipartUpload",
        "s3:ListMultipartUploadParts"
      ],
      "Resource": "arn:aws:s3:::pillaro-se-escribe/*"
    }
  ]
}
```

3. Crea una clave de acceso → `S3_ACCESS_KEY_ID` y `S3_SECRET_ACCESS_KEY`.

> La especificación las llama `AWS_…`. Aquí empiezan por `S3_` porque el entorno de Vercel usa esos nombres para sí mismo.

## 3. Cloudflare Turnstile (anti-robots)

1. En [dash.cloudflare.com](https://dash.cloudflare.com), abre **Turnstile** y agrega un widget en modo **Managed**.
2. Dominios: `localhost` y el de Vercel.
3. Copia la clave del sitio → `PUBLIC_TURNSTILE_SITE_KEY`, y la secreta → `TURNSTILE_SECRET_KEY`.

## 4. Gmail (correos de confirmación)

Lo hace la persona dueña de la cuenta que va a enviar los correos. Esa dirección es la que verán los participantes.

1. En [myaccount.google.com/security](https://myaccount.google.com/security), activa la **verificación en dos pasos**.
2. En [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords), crea una contraseña de aplicación llamada `Píllaro se escribe`. Google muestra 16 letras una sola vez.
3. Completa `GMAIL_USER` con la dirección completa y `GMAIL_APP_PASSWORD` con esas 16 letras.

> No es la contraseña de la cuenta, pero permite leer y enviar correos en su nombre: compártela solo en persona o con un gestor de contraseñas. Se puede anular en esa misma página cuando termine el concurso.

Sin estas dos variables, las obras se reciben igual, pero no sale la confirmación. Cada envío queda anotado en la tabla `correos_log`: si falló, la columna `error` dice por qué (`EAUTH` es una contraseña equivocada).

Gmail permite unos 500 correos al día.

## 5. Valores propios

Ejecuta esto dos veces y usa un resultado para `HASH_SECRET` y otro para `CRON_SECRET`:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

No cambies `HASH_SECRET` con el concurso abierto: las postulaciones a medio subir dejarían de poder confirmarse.

## 6. Vercel

Cuando toque publicar, copia las mismas variables en **Settings → Environment Variables**.
Las que no empiezan por `PUBLIC_` deben marcarse como sensibles.

El botón "Ver las bases" de los correos usa `VERCEL_PROJECT_PRODUCTION_URL`, que Vercel define sola si en esa misma página está activada la opción de exponer las variables del sistema. Sin ella, el correo sale sin el botón.

La limpieza de cargas abandonadas corre cada hora con Vercel Schedules (`schedules` en `vercel.json`), que está en beta.
Vercel se identifica con `CRON_SECRET`: sin esa variable, la tarea falla y no borra nada.
Si el despliegue rechaza esa clave, cámbiala por un cron diario:

```json
"crons": [{ "path": "/api/tareas/limpiar", "schedule": "0 8 * * *" }]
```
