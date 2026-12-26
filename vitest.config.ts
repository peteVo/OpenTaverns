import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['packages/**/*.test.ts', 'apps/server/**/*.test.ts', 'apps/web/src/*.test.ts', 'apps/web/src/tutorials/**/*.test.ts', 'apps/web/src/i18n/**/*.test.ts', 'scripts/*.test.ts'] } });
