import { getCollection } from 'astro:content';

export async function listPosts() {
  return (await getCollection('blogs')).sort((a, b) => b.data.date.localeCompare(a.data.date));
}

export function postYears(posts: Awaited<ReturnType<typeof listPosts>>) {
  return [...new Set(posts.map(({ data }) => data.date.slice(0, 4)))];
}

export function topicSlug(topic: string) {
  return topic.toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
}
