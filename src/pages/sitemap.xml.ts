import { getCollection } from 'astro:content';
import type { APIContext } from 'astro';
import { listPosts } from '../utils/posts';

export async function GET({ site }: APIContext) {
  const paths = [
    '/',
    '/blogs/',
    '/research/',
    ...(await getCollection('pages')).map(({ id }) => `/${id}/`),
    ...(await getCollection('projects')).map(({ id }) => `/projects/${id}/`),
    ...(await listPosts()).map(({ data }) => data.permalink),
  ];
  const urls = paths.map((path) => {
    const url = new URL(path, site).href.replaceAll('&', '&amp;');
    return `  <url><loc>${url}</loc></url>`;
  });

  return new Response([
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
  ].join('\n'), { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
