// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import prepareStaticAssets from './scripts/prepare-static-assets.mjs';

// https://astro.build/config
export default defineConfig({
  site: 'https://pixelstand.geoqiao.me',
  integrations: [
    prepareStaticAssets,
    sitemap({
      filter: (page) => !page.includes('/404'),
      // The latest shared site revision. Update this when publishing a site-wide content change.
      lastmod: new Date('2027-01-02T00:00:00Z'),
    }),
  ],
  output: 'static',
  build: {
    format: 'directory',
  },
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'zh-CN'],
    routing: {
      prefixDefaultLocale: false,
      redirectToDefaultLocale: false,
    },
  },
});
