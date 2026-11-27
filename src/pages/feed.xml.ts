import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { SITE } from '../config/site';
import { listPosts } from '../utils/posts';

export async function GET({ site }: APIContext) {
  if (!site) throw new Error('Missing site URL');

  return rss({
    title: SITE.name,
    description: SITE.description,
    site,
    items: (await listPosts()).map(({ data }) => ({
      title: data.title,
      description: data.description,
      link: data.permalink,
      pubDate: new Date(data.date),
      categories: data.categories,
    })),
    customData: '<language>zh-CN</language>',
  });
}
