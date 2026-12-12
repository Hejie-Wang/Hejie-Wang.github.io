'use strict'

const fs = require('node:fs')
const path = require('node:path')
const frontMatter = require('./front-matter')

const BLOGS_DIR = path.join('src', 'content', 'blogs')
const PROJECTS_DIR = path.join('src', 'content', 'projects')
const BIO_FILE = path.join('src', 'content', 'bio.md')
const BLOG_ASSETS = path.join('public', 'assets', 'img', 'blog')
const COVER_DIR = path.join('public', 'assets', 'img', 'blog', 'covers')
const PUBLIC_DIR = 'public'

function pad(value) {
  return String(value).padStart(2, '0')
}

/** 本地时间的 YYYY-MM-DD */
function todayISO(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** 本地时间的 YYYY-MM，用于首页动态 */
function currentMonth(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
}

function stamp(date = new Date()) {
  return `${todayISO(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function isSiteRepo(root) {
  if (!root) return false
  return (
    fs.existsSync(path.join(root, BLOGS_DIR)) &&
    fs.existsSync(path.join(root, PROJECTS_DIR)) &&
    fs.existsSync(path.join(root, 'astro.config.mjs'))
  )
}

/** 标题 → 文件名/网址用的 slug：保留中文，空格和标点换成连字符 */
function slugify(title) {
  const slug = String(title)
    .trim()
    .replace(/[\s\u3000]+/g, '-')
    .replace(/[\\/:*?"<>|#%()[\]{},;'"`~!@$^&+=]/g, '')
    .replace(/[：；，。、！？（）【】《》「」『』“”‘’·…—～]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return slug || 'untitled'
}

function blogSlugFromFile(file) {
  return path.basename(file, '.md').replace(/^\d{4}-\d{2}-\d{2}-/, '')
}

function permalinkFor(date, slug) {
  const [year, month, day] = String(date).split('-')
  return `/${year}/${month}/${day}/${slug}/`
}

function readDocument(file) {
  const text = fs.readFileSync(file, 'utf8')
  const parsed = frontMatter.parseDocument(text)
  return { file, text, data: parsed.data, body: parsed.body, hasFrontMatter: parsed.hasFrontMatter }
}

function markdownFiles(dir) {
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && path.extname(entry.name).toLowerCase() === '.md')
    .map((entry) => path.join(dir, entry.name))
}

function readBlogs(root) {
  return markdownFiles(path.join(root, BLOGS_DIR))
    .map((file) => {
      const doc = readDocument(file)
      return {
        ...doc,
        name: path.basename(file),
        slug: blogSlugFromFile(file),
        rel: path.relative(root, file),
      }
    })
    .sort((a, b) => String(b.data.date).localeCompare(String(a.data.date)))
}

function readProjects(root) {
  return markdownFiles(path.join(root, PROJECTS_DIR))
    .map((file) => ({
      ...readDocument(file),
      name: path.basename(file),
      id: path.basename(file, '.md'),
      rel: path.relative(root, file),
    }))
    .sort((a, b) => Number(a.data.order ?? 0) - Number(b.data.order ?? 0))
}

/** 汇总所有文章的标签与分类，附带使用次数 */
function collectTaxonomy(blogs) {
  const tags = new Map()
  const categories = new Map()
  for (const blog of blogs) {
    for (const tag of toArray(blog.data.tags)) tags.set(tag, (tags.get(tag) || 0) + 1)
    for (const category of toArray(blog.data.categories)) {
      categories.set(category, (categories.get(category) || 0) + 1)
    }
  }
  const toSorted = (map) =>
    [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  return { tags: toSorted(tags), categories: toSorted(categories) }
}

function toArray(value) {
  if (Array.isArray(value)) return value.filter((item) => String(item).trim() !== '').map(String)
  if (value === undefined || value === null || value === '') return []
  return [String(value)]
}

const IMAGE_MARKDOWN = /!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g
const IMAGE_HTML = /<img[^>]+src=["']([^"']+)["']/gi
const IMAGE_MARKDOWN_LOOSE = /!\[[^\]]*\]\(([^)\n]+)\)/g

function imageReferences(body) {
  const found = []
  for (const match of body.matchAll(IMAGE_MARKDOWN)) found.push(match[1])
  for (const match of body.matchAll(IMAGE_HTML)) found.push(match[1])
  return found
}

/**
 * 找出 Markdown 图片语法本身已经失效的引用。
 * 典型场景：Windows 截图叫「屏幕截图 2026-12-12 122820.png」，地址里带空格，
 * `![说明](地址 "宽度")` 会被整段当成普通文字，图片永远不渲染。
 * 写成 `<地址 带空格.png>`（尖括号包裹）或 %20 是合法的，不算问题。
 */
function brokenImageReferences(body) {
  const found = []
  for (const match of body.matchAll(IMAGE_MARKDOWN_LOOSE)) {
    let inner = match[1].trim()
    const title = /\s+(?:"[^"]*"|'[^']*')$/.exec(inner)
    if (title) inner = inner.slice(0, title.index).trim()
    if (!inner || inner.startsWith('<') || /%20/i.test(inner)) continue
    if (/\s/.test(inner)) found.push(inner)
  }
  return found
}

function decode(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function resolveAsset(root, file, reference) {
  if (/^(?:[a-z]+:)?\/\//i.test(reference) || reference.startsWith('data:')) return null
  const clean = decode(reference.split('#')[0].split('?')[0])
  if (clean.startsWith('/')) return path.join(root, PUBLIC_DIR, clean.replace(/^\/+/, ''))
  return path.resolve(path.dirname(file), clean)
}

function validate(root) {
  const issues = []
  const add = (level, file, message) => issues.push({ level, file, message })
  const rel = (file) => (file ? path.relative(root, file) : '')

  const blogs = readBlogs(root)
  const seenPermalinks = new Map()

  for (const blog of blogs) {
    const { data, file } = blog
    if (!blog.hasFrontMatter) {
      add('error', rel(file), '缺少由 --- 包围的 front matter')
      continue
    }
    if (!data.title) add('error', rel(file), '缺少 title')
    if (!data.date) {
      add('error', rel(file), '缺少 date')
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data.date))) {
      add('error', rel(file), `date 需要写成 YYYY-MM-DD，当前是 ${data.date}`)
    }

    if (!data.permalink) {
      add('error', rel(file), '缺少 permalink')
    } else {
      const permalink = String(data.permalink)
      if (!/^\/.+\/$/.test(permalink)) add('error', rel(file), `permalink 需要以 / 开头并以 / 结尾，当前是 ${permalink}`)
      if (seenPermalinks.has(permalink)) {
        add('error', rel(file), `permalink 与 ${rel(seenPermalinks.get(permalink))} 重复：${permalink}`)
      } else {
        seenPermalinks.set(permalink, file)
      }
    }

    const nameMatch = /^(\d{4}-\d{2}-\d{2})-(.+)\.md$/.exec(blog.name)
    if (!nameMatch) {
      add('warn', rel(file), '文件名建议用 YYYY-MM-DD-标题.md，方便按时间排序')
    } else {
      if (data.date && nameMatch[1] !== String(data.date)) {
        add('warn', rel(file), `文件名日期 ${nameMatch[1]} 与 date ${data.date} 不一致`)
      }
      if (data.permalink) {
        const expected = permalinkFor(nameMatch[1], nameMatch[2])
        if (String(data.permalink) !== expected) {
          add('warn', rel(file), `permalink 与文件名不对应，按约定应为 ${expected}`)
        }
      }
    }

    if (!data.description) add('warn', rel(file), '没有 description，博客列表和搜索结果里会没有摘要')

    if (data.cover) {
      const cover = String(data.cover)
      if (!cover.startsWith('/')) {
        add('error', rel(file), `cover 需要以 / 开头（相对 public 的路径），当前是 ${cover}`)
      } else {
        const target = path.join(root, PUBLIC_DIR, cover.replace(/^\/+/, ''))
        if (!fs.existsSync(target)) add('error', rel(file), `找不到封面图 public${cover}`)
      }
    }

    for (const reference of brokenImageReferences(blog.body)) {
      add(
        'error',
        rel(file),
        `图片地址里有空格，Markdown 会把它当成普通文字、图片不渲染：${reference}；用「插入图片」重新插入会自动改名为 image、image-1 …`
      )
    }

    for (const reference of imageReferences(blog.body)) {
      const target = resolveAsset(root, file, reference)
      if (!target) continue
      if (!fs.existsSync(target)) {
        const hint = reference.startsWith('/')
          ? `public${decode(reference)}`
          : path.relative(root, target)
        add('error', rel(file), `找不到图片 ${hint}`)
      }
    }
  }

  const projects = readProjects(root)
  const orders = new Map()
  for (const project of projects) {
    const { data, file } = project
    if (!project.hasFrontMatter) {
      add('error', rel(file), '缺少由 --- 包围的 front matter')
      continue
    }
    for (const key of ['title', 'topic', 'dates', 'role', 'summary', 'order']) {
      if (data[key] === undefined || data[key] === '') add('error', rel(file), `缺少 ${key}`)
    }
    if (data.order !== undefined) {
      if (typeof data.order !== 'number') {
        add('error', rel(file), `order 需要是数字，当前是 ${data.order}`)
      } else if (orders.has(data.order)) {
        add('error', rel(file), `order 与 ${rel(orders.get(data.order))} 重复：${data.order}`)
      } else {
        orders.set(data.order, file)
      }
    }
    if (data.links !== undefined && !Array.isArray(data.links)) {
      add('error', rel(file), 'links 需要写成数组')
    } else if (Array.isArray(data.links)) {
      for (const [index, link] of data.links.entries()) {
        if (!link || typeof link !== 'object' || !link.label || !link.url) {
          add('error', rel(file), `links 第 ${index + 1} 项需要 label 和 url`)
        }
      }
    }

    for (const reference of brokenImageReferences(project.body)) {
      add(
        'error',
        rel(file),
        `图片地址里有空格，Markdown 会把它当成普通文字、图片不渲染：${reference}；用「插入图片」重新插入会自动改名为 image、image-1 …`
      )
    }

    for (const reference of imageReferences(project.body)) {
      const target = resolveAsset(root, file, reference)
      if (!target) continue
      if (!fs.existsSync(target)) {
        add('error', rel(file), `找不到图片 ${path.relative(root, target)}`)
      }
    }
  }

  const bioFile = path.join(root, BIO_FILE)
  if (!fs.existsSync(bioFile)) {
    add('error', BIO_FILE, '找不到个人资料文件')
  } else {
    const bio = readDocument(bioFile)
    for (const [index, update] of toArrayMap(bio.data.updates).entries()) {
      if (!update.date) {
        add('error', BIO_FILE, `updates 第 ${index + 1} 条缺少 date`)
      } else if (!/^\d{4}-\d{2}$/.test(String(update.date))) {
        add('error', BIO_FILE, `updates 第 ${index + 1} 条 date 需要写成 YYYY-MM，当前是 ${update.date}`)
      }
      if (!update.text) add('error', BIO_FILE, `updates 第 ${index + 1} 条缺少 text`)
    }
    if (bio.data.avatar) {
      const avatar = String(bio.data.avatar)
      const target = path.join(root, PUBLIC_DIR, avatar.replace(/^\/+/, ''))
      if (!fs.existsSync(target)) add('error', BIO_FILE, `找不到头像 public${avatar}`)
    }
  }

  const errors = issues.filter((issue) => issue.level === 'error')
  const warnings = issues.filter((issue) => issue.level === 'warn')
  return { issues, errors, warnings, blogs, projects }
}

function toArrayMap(value) {
  if (!Array.isArray(value)) return []
  return value.filter((item) => item && typeof item === 'object')
}

/** 判断编辑器里的文件属于哪类内容 */
function classify(root, file) {
  if (!root || !file) return null
  const relative = path.relative(root, file)
  const normalized = relative.split(path.sep).join('/')
  if (normalized.startsWith(BLOGS_DIR.split(path.sep).join('/') + '/')) {
    return { kind: 'blog', file, slug: blogSlugFromFile(file), rel: relative }
  }
  if (normalized.startsWith(PROJECTS_DIR.split(path.sep).join('/') + '/')) {
    return { kind: 'project', file, id: path.basename(file, '.md'), rel: relative }
  }
  if (normalized === BIO_FILE.split(path.sep).join('/')) return { kind: 'bio', file, rel: relative }
  if (normalized === 'src/content/about.md') return { kind: 'page', route: '/about/', file, rel: relative }
  if (normalized === 'src/content/publications.md') {
    return { kind: 'page', route: '/publications/', file, rel: relative }
  }
  return null
}

/** 线上地址：博客用 permalink，项目用 /projects/<id>/ */
function publicUrl(root, classification) {
  if (!classification) return null
  if (classification.kind === 'blog') {
    const doc = readDocument(classification.file)
    if (!doc.data.permalink) return null
    return String(doc.data.permalink)
  }
  if (classification.kind === 'project') return `/projects/${encodeURIComponent(classification.id)}/`
  if (classification.kind === 'bio') return '/'
  if (classification.kind === 'page') return classification.route
  return null
}

module.exports = {
  BLOGS_DIR,
  PROJECTS_DIR,
  BIO_FILE,
  BLOG_ASSETS,
  COVER_DIR,
  todayISO,
  currentMonth,
  stamp,
  isSiteRepo,
  slugify,
  blogSlugFromFile,
  permalinkFor,
  readBlogs,
  readProjects,
  collectTaxonomy,
  toArray,
  validate,
  classify,
  publicUrl,
  readDocument,
  resolveAsset,
  imageReferences,
  brokenImageReferences,
}
