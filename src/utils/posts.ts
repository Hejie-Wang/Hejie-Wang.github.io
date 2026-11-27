import { getCollection } from 'astro:content';

export async function listPosts() {
  return (await getCollection('posts')).sort((a, b) => b.data.date.localeCompare(a.data.date));
}

export function topicSlug(topic: string) {
  return topic.toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
}
