import { defineConfig } from 'vitest/config';
// Tests d'intégration contre une pile Supabase locale (supabase start)
export default defineConfig({
  test: { environment: 'node', include: ['tests/integration/**/*.test.ts'], testTimeout: 30000, fileParallelism: false },
});
