import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { notFoundHtml, pageHtml, SEO_PAGES, sitemapXml } from './src/utils/seo';

/**
 * After the build: one HTML file per public page with its own title, description and link preview (GitHub Pages
 * serves games.html at /games with HTTP 200, so search engines index it), 404.html for every other address (the
 * router opens it; HTTP 404, noindex), and sitemap.xml for Google Search Console. The logic is in src/utils/seo.ts.
 */
const seoPages = (): Plugin => ({
  name: 'sokeeable-seo-pages',
  apply: 'build',
  writeBundle: ({ dir = 'dist' }) => {
    const template = readFileSync(join(dir, 'index.html'), 'utf8');
    writeFileSync(join(dir, '404.html'), notFoundHtml(template));
    for (const page of SEO_PAGES) writeFileSync(join(dir, page.file), pageHtml(template, page));
    writeFileSync(join(dir, 'sitemap.xml'), sitemapXml(SEO_PAGES));
  },
});

export default defineConfig(({ command }) => ({
  // Production build is meant for https://samborvadym.github.io/sokeeable/
  base: command === 'build' ? '/sokeeable/' : '/',
  plugins: [react(), tailwindcss(), seoPages()],
  build: {
    rolldownOptions: {
      output: {
        // Libraries change rarely, so they get their own files and stay cached when only the app changes.
        codeSplitting: {
          groups: [
            { name: 'supabase', test: /node_modules[\\/]@supabase/, priority: 20 },
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
}));
