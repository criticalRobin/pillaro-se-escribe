import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Vitest vacía los CSS para ir más rápido. Los correos leen los colores de este.
    css: { include: /tokens\.css/ },
  },
});
