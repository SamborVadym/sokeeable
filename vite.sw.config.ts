import { defineConfig } from 'vite';

// The service worker (push notifications), built after the app into dist/sw.js: one classic script with no imports,
// at the site's root so its scope is the whole site. Its texts come from src/locales like everything else.
export default defineConfig({
  publicDir: false,
  build: {
    emptyOutDir: false,
    lib: { entry: 'src/sw.ts', formats: ['iife'], name: 'sokeeableServiceWorker', fileName: () => 'sw.js' },
  },
});
