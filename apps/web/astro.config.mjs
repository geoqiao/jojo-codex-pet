// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import prepareStaticAssets from './scripts/prepare-static-assets.mjs';

// https://astro.build/config
export default defineConfig({
  site: 'https://pixelstand.geoqiao.me',
  integrations: [prepareStaticAssets, sitemap({ filter: (page) => !page.includes('/404') })],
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
