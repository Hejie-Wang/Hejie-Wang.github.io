import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { readFileSync } from 'node:fs';

const redirects = JSON.parse(readFileSync(new URL('./src/config/redirects.json', import.meta.url), 'utf8'));

function rehypeMediaSize() {
  const walk = (node) => {
    if (node.type === 'element' && node.tagName === 'img') {
      const title = node.properties?.title;
      if (typeof title === 'string') {
        const match = title.trim().match(/^(\d+(?:\.\d+)?)(%|px|rem)$/);
        if (match) {
          node.properties.style = `max-width:${match[0]};`;
          delete node.properties.title;
        }
      }
    }
    (node.children || []).forEach(walk);
  };
  return (tree) => walk(tree);
}

export default defineConfig({
  site: 'https://hejie-wang.github.io',
  redirects,
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [rehypeKatex, rehypeMediaSize],
    }),
  },
});
