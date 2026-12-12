import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { readFileSync } from 'node:fs';
import { remarkTexDelimiters } from './src/utils/remark-tex-delimiters.mjs';
import { rehypeCaptions } from './src/utils/rehype-captions.mjs';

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

// 正文表格套一层可横向滚动的容器，表格本身才能撑满正文列（display:block 会破坏表格布局）
function rehypeTableWrap() {
  const walk = (node) => {
    if (!node.children) return;
    node.children = node.children.map((child) => {
      if (child.type === 'element' && child.tagName === 'table') {
        return {
          type: 'element',
          tagName: 'div',
          properties: { className: ['table-wrap'] },
          children: [child],
        };
      }
      walk(child);
      return child;
    });
  };
  return (tree) => walk(tree);
}

export default defineConfig({
  site: 'https://hejie-wang.github.io',
  redirects,
  markdown: {
    processor: unified({
      // 公式分隔符在解析前统一成 $/$$，题注和表格容器在解析后处理
      remarkPlugins: [remarkTexDelimiters, remarkMath],
      rehypePlugins: [rehypeKatex, rehypeMediaSize, rehypeCaptions, rehypeTableWrap],
    }),
  },
});
