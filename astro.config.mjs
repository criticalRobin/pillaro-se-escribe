// @ts-check
import analogjsangular from '@analogjs/astro-angular';
import vercel from '@astrojs/vercel';
import { defineConfig, envField } from 'astro/config';
import { loadEnv } from 'vite';

// Solo se puede leer desde el servidor: si una isla lo importa, el build falla.
const secreto = envField.string({ context: 'server', access: 'secret' });
// Sin cuenta de correo, las obras se reciben igual: solo no sale la confirmación.
const secretoOpcional = envField.string({ context: 'server', access: 'secret', optional: true });

const { S3_BUCKET = '*', S3_REGION = 'us-east-1' } = loadEnv('', process.cwd(), 'S3_');
const TURNSTILE = 'https://challenges.cloudflare.com';

// https://astro.build/config
export default defineConfig({
  adapter: vercel(),
  integrations: [
    analogjsangular({
      // La hidratación de Angular agrega scripts en línea que la CSP bloquea.
      useAngularHydration: false,
      vite: { tsconfig: 'tsconfig.angular.json' },
      // Solo las islas pasan por el compilador de Angular.
      transformFilter: (_codigo, id) => id.includes('/src/islands/'),
    }),
  ],
  security: {
    // Astro agrega las huellas de sus propios scripts y estilos. El resto de cabeceras, en vercel.json.
    csp: {
      directives: [
        "default-src 'self'",
        `connect-src 'self' ${TURNSTILE} https://${S3_BUCKET || '*'}.s3.${S3_REGION || 'us-east-1'}.amazonaws.com`,
        `frame-src ${TURNSTILE}`,
        "worker-src 'self' blob:",
        "img-src 'self' data:",
        "font-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      scriptDirective: { resources: ["'self'", TURNSTILE] },
      styleDirective: {
        // Los atributos style solo llevan medidas calculadas, como el avance de la subida.
        resources: ["'self'", { resource: "'unsafe-inline'", kind: 'attribute' }],
      },
    },
  },
  env: {
    schema: {
      // Clave de prueba de Cloudflare que siempre aprueba. En producción va la real.
      PUBLIC_TURNSTILE_SITE_KEY: envField.string({
        context: 'client',
        access: 'public',
        default: '1x00000000000000000000AA',
      }),
      TURNSTILE_SECRET_KEY: secreto,
      SUPABASE_URL: secreto,
      SUPABASE_SERVICE_ROLE_KEY: secreto,
      S3_REGION: secreto,
      S3_BUCKET: secreto,
      S3_ACCESS_KEY_ID: secreto,
      S3_SECRET_ACCESS_KEY: secreto,
      GMAIL_USER: secretoOpcional,
      GMAIL_APP_PASSWORD: secretoOpcional,
      // La define Vercel: dominio del sitio publicado, sin https://. En local no existe.
      VERCEL_PROJECT_PRODUCTION_URL: secretoOpcional,
      HASH_SECRET: secreto,
      CRON_SECRET: secreto,
    },
  },
  vite: {
    // Analog apaga el transformador de TypeScript de Vite. El resto del sitio lo necesita.
    oxc: {},
  },
});
