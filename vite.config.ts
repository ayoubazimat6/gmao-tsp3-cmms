/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';

// GMAO TSP3 — A.AZIMAT

// Configuration Supabase publique. Accepte aussi les noms créés par l'intégration Vercel ↔ Supabase
// (NEXT_PUBLIC_SUPABASE_*, SUPABASE_URL / SUPABASE_ANON_KEY). Seules l'URL et la clé PUBLIQUE sont lues.
export default defineConfig(({ mode }) => {
  // .env, .env.local… puis variables du système / de Vercel (prioritaires)
  const env: Record<string, string | undefined> = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const supabaseUrl = env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || '';
  const supabaseKey = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    || env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || '';
  const looksSecret = (k: string) => {
    if (k.startsWith('sb_secret_')) return true;
    try { return JSON.parse(Buffer.from(k.split('.')[1] ?? '', 'base64url').toString()).role === 'service_role'; } catch { return false; }
  };
  if (supabaseKey && looksSecret(supabaseKey)) throw new Error('La clé fournie au frontend est une clé secrète (service_role) : build refusé.');

  return {
  define: {
    __SUPABASE_URL__: JSON.stringify(supabaseUrl),
    __SUPABASE_KEY__: JSON.stringify(supabaseKey),
  },
  base: env.VITE_BASE_PATH || '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'GMAO TSP3',
        short_name: 'GMAO TSP3',
        description: 'Maintenance Électricité & Instrumentation',
        lang: 'fr',
        theme_color: '#0f4c5c',
        background_color: '#f4f6f8',
        display: 'standalone',
        start_url: '.',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: {
        // Seule l'interface est mise en cache ; les données passent par IndexedDB (src/lib/offline).
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        navigateFallback: 'index.html',
        runtimeCaching: [],
      },
    }),
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    rolldownOptions: {
      output: {
        // Bibliothèques séparées du code applicatif : meilleur cache navigateur entre deux versions
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
            { name: 'vendor-supabase', test: /node_modules[\\/]@supabase[\\/]/ },
            { name: 'vendor-query', test: /node_modules[\\/]@tanstack[\\/]/ },
            { name: 'vendor', test: /node_modules[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
  },
};
});
