// @ts-check
import analogjsangular from '@analogjs/astro-angular';
import vercel from '@astrojs/vercel';
import { defineConfig, envField } from 'astro/config';

// Solo se puede leer desde el servidor: si una isla lo importa, el build falla.
const secreto = envField.string({ context: 'server', access: 'secret' });

// https://astro.build/config
export default defineConfig({
  adapter: vercel(),
  integrations: [
    analogjsangular({
      vite: { tsconfig: 'tsconfig.angular.json' },
      // Solo las islas pasan por el compilador de Angular.
      transformFilter: (_codigo, id) => id.includes('/src/islands/'),
    }),
  ],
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
      HASH_SECRET: secreto,
      CRON_SECRET: secreto,
    },
  },
  vite: {
    // Analog apaga el transformador de TypeScript de Vite. El resto del sitio lo necesita.
    oxc: {},
  },
});
