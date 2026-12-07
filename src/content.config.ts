import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const bio = defineCollection({
  loader: glob({ pattern: 'bio.md', base: './src/content' }),
  schema: z.object({
    avatar: z.string(),
    affiliation1: z.string(),
    affiliation2: z.string(),
    updates: z.array(z.object({ date: z.string(), text: z.string() })),
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '{about,publications}.md', base: './src/content' }),
  schema: z.object({ title: z.string() }),
});

const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    topic: z.string(),
    dates: z.string(),
    role: z.string(),
    summary: z.string(),
    order: z.number(),
    table: z.string().optional(),
    links: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
  }),
});

const blogs = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/blogs' }),
  schema: z.object({
    title: z.string(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    permalink: z.string().regex(/^\/.+\/$/),
    description: z.string().optional(),
    cover: z.string().optional(),
    tags: z.array(z.string()).default([]),
    categories: z.array(z.string()).default([]),
  }),
});

export const collections = { bio, pages, projects, blogs };
