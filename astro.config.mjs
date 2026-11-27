import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { readFileSync } from 'node:fs';

const redirects = JSON.parse(readFileSync(new URL('./src/config/redirects.json', import.meta.url), 'utf8'));

export default defineConfig({
  site: 'https://hejie-wang.github.io',
  publicDir: './public/astro',
  redirects,
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [rehypeKatex],
    }),
  },
});
