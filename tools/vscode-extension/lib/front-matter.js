'use strict'

/**
 * 极简 YAML front matter 读写工具。
 *
 * 只覆盖这个仓库里真实出现的写法：顶层键值、折行的长字符串、
 * `key:` 下的块状数组（`- 值` 或 `- 键: 值`）、以及 `[a, b]` 内联数组。
 * 目标是读写时不破坏作者的排版：写入只替换目标键，其余行原样保留。
 */

const FRONT_MATTER = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/

function split(text) {
  const match = FRONT_MATTER.exec(text)
  if (!match) return null
  return {
    frontMatter: match[1],
    body: text.slice(match[0].length),
    // 用于在原文里替换整个 front matter
    length: match[0].length,
  }
}

function parseScalar(raw) {
  const value = raw.trim()
  if (value === '') return ''
  if (value === 'null' || value === '~') return null
  if (/^(true|false)$/i.test(value)) return value.toLowerCase() === 'true'
  if (/^-?\d+(?:\.\d+)?$/.test(value)) return Number(value)
  if (value.startsWith('"') && value.endsWith('"') && value.length > 1) {
    return value.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\')
  }
  if (value.startsWith("'") && value.endsWith("'") && value.length > 1) {
    return value.slice(1, -1).replace(/''/g, "'")
  }
  if (value.startsWith('[') && value.endsWith(']')) return parseInlineArray(value)
  return value
}

function parseInlineArray(value) {
  const inner = value.slice(1, -1)
  const items = []
  let current = ''
  let quote = null
  for (const char of inner) {
    if (quote) {
      current += char
      if (char === quote) quote = null
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      current += char
      continue
    }
    if (char === ',') {
      items.push(parseScalar(current))
      current = ''
      continue
    }
    current += char
  }
  if (current.trim() !== '') items.push(parseScalar(current))
  return items
}

const KEY_LINE = /^([A-Za-z_][\w-]*)[ \t]*:[ \t]*(.*)$/
const ITEM_LINE = /^[ \t]*-[ \t]*(.*)$/

function parseBlock(lines) {
  if (!lines.length) return ''
  const first = lines[0]
  if (!ITEM_LINE.test(first)) {
    const object = {}
    for (const line of lines) {
      const match = KEY_LINE.exec(line.replace(/^[ \t]+/, ''))
      if (match) object[match[1]] = parseScalar(match[2])
    }
    return object
  }

  const items = []
  let current = null
  for (const line of lines) {
    const item = ITEM_LINE.exec(line)
    if (item) {
      const content = item[1]
      const inline = KEY_LINE.exec(content)
      if (inline) {
        current = { [inline[1]]: parseScalar(inline[2]) }
        items.push(current)
      } else {
        current = null
        items.push(parseScalar(content))
      }
      continue
    }
    if (current) {
      const inline = KEY_LINE.exec(line.replace(/^[ \t]+/, ''))
      if (inline) current[inline[1]] = parseScalar(inline[2])
    }
  }
  return items
}

function parse(frontMatter) {
  const lines = frontMatter.split(/\r?\n/)
  const data = {}
  let index = 0

  while (index < lines.length) {
    const line = lines[index]
    if (line.trim() === '' || /^[ \t]*#/.test(line) || /^[ \t]/.test(line)) {
      index += 1
      continue
    }
    const match = KEY_LINE.exec(line)
    if (!match) {
      index += 1
      continue
    }

    const key = match[1]
    const inline = match[2]
    index += 1

    if (inline.trim() === '') {
      const block = []
      while (index < lines.length) {
        const next = lines[index]
        if (next.trim() === '') {
          index += 1
          continue
        }
        if (/^[ \t]/.test(next) || ITEM_LINE.test(next)) {
          block.push(next)
          index += 1
          continue
        }
        break
      }
      data[key] = parseBlock(block)
      continue
    }

    // 折行的长字符串：后续以空白缩进、且不是列表项的行都是续行
    let value = inline
    while (index < lines.length) {
      const next = lines[index]
      if (next.trim() === '') break
      if (!/^[ \t]+\S/.test(next) || ITEM_LINE.test(next)) break
      value += ' ' + next.trim()
      index += 1
    }
    data[key] = parseScalar(value)
  }

  return data
}

function parseDocument(text) {
  const parts = split(text)
  if (!parts) return { data: {}, body: text, hasFrontMatter: false }
  return { data: parse(parts.frontMatter), body: parts.body, hasFrontMatter: true }
}

function needsQuote(value) {
  const text = String(value)
  if (text === '') return true
  if (/^[\s]|\s$/.test(text)) return true
  if (/[:#{}[\],&*!|>'"%@`]/.test(text)) return true
  if (/^(true|false|null|~|-?\d+(?:\.\d+)?)$/i.test(text)) return true
  // YAML 会把未加引号的 2026-11-27 解析成日期对象，日期必须加引号
  if (/^\d{4}-\d{2}(?:-\d{2})?(?:[T ][\d:.]+)?$/.test(text)) return true
  if (/^[-?]/.test(text)) return true
  return false
}

function quoteScalar(value) {
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  const text = String(value)
  if (!needsQuote(text)) return text
  if (text.includes("'")) return `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
  return `'${text}'`
}

function serializeField(key, value) {
  if (Array.isArray(value)) {
    if (!value.length) return [`${key}: []`]
    const lines = [`${key}:`]
    for (const item of value) lines.push(`- ${quoteScalar(item)}`)
    return lines
  }
  if (value && typeof value === 'object') {
    const lines = [`${key}:`]
    for (const [childKey, childValue] of Object.entries(value)) {
      lines.push(`  ${childKey}: ${quoteScalar(childValue)}`)
    }
    return lines
  }
  return [`${key}: ${quoteScalar(value)}`]
}

/** 找到某个顶层键占用的行区间 [start, end) */
function keyRange(lines, key) {
  const pattern = new RegExp(`^${key}[ \\t]*:`)
  const start = lines.findIndex((line) => pattern.test(line))
  if (start === -1) return null
  let end = start + 1
  while (end < lines.length) {
    const line = lines[end]
    if (line.trim() === '') break
    if (/^[ \t]/.test(line) || ITEM_LINE.test(line)) {
      end += 1
      continue
    }
    break
  }
  return { start, end }
}

function rebuild(frontMatterLines, body) {
  return `---\n${frontMatterLines.join('\n')}\n---\n${body}`
}

/** 写入或替换一个顶层字段，其余内容不动 */
function setField(text, key, value) {
  const parts = split(text)
  if (!parts) return null
  const lines = parts.frontMatter.split(/\r?\n/)
  const range = keyRange(lines, key)
  const block = serializeField(key, value)

  if (value === undefined) {
    if (!range) return text
    const next = [...lines.slice(0, range.start), ...lines.slice(range.end)]
    return rebuild(trimTrailing(next), parts.body)
  }

  const next = range
    ? [...lines.slice(0, range.start), ...block, ...lines.slice(range.end)]
    : [...lines, ...block]

  return rebuild(trimTrailing(next), parts.body)
}

/** 在某个块状数组键的下方插入一条文本块（例如首页动态） */
function insertUnderKey(text, key, blockLines) {
  const parts = split(text)
  if (!parts) return null
  const lines = parts.frontMatter.split(/\r?\n/)
  const range = keyRange(lines, key)
  if (!range) return null
  const position = range.start + 1
  const next = [...lines.slice(0, position), ...blockLines, ...lines.slice(position)]
  return rebuild(trimTrailing(next), parts.body)
}

function trimTrailing(lines) {
  const next = [...lines]
  while (next.length && next[next.length - 1].trim() === '') next.pop()
  return next
}

module.exports = {
  split,
  parse,
  parseDocument,
  setField,
  insertUnderKey,
  serializeField,
  quoteScalar,
}
