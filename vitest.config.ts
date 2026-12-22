import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: [
        'config/**/*.ts',
        'constants/**/*.ts',
        'pages/**/*.ts',
        'router/**/*.ts',
        'services/**/*.ts',
        'shared/**/*.ts',
        'stores/**/*.ts',
      ],
      exclude: [
        '**/*.d.ts',
        'main.ts',
        'stores/index.ts',
        'services/index.ts',
        'services/api/index.ts',
        'services/request/index.ts',
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
  },
})
