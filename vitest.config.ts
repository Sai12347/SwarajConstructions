import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: [
        'src/utils/plotUnits.ts',
        'src/utils/roomLayout.ts',
        'src/utils/analytics.ts',
        'src/utils/apiClient.ts',
        'src/utils/renderApis.ts',
        'src/data/generator.ts',
        'api/**/*.ts',
      ],
    },
  },
});
