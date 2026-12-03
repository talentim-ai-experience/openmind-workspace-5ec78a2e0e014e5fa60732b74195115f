import { NEST_TRANSFORM } from './tests/nest-transform';
import { defineConfig } from 'vitest/config';
import { nxViteTsPaths } from '@nx/vite/plugins/nx-tsconfig-paths.plugin';
export default defineConfig({
  plugins: [NEST_TRANSFORM, nxViteTsPaths()],
  test: {
    globals: true,
    include: ['tests/integration/**/*.spec.ts'],
    testTimeout: 30000,
    hookTimeout: 30000,
    fileParallelism: false,
  },
});
