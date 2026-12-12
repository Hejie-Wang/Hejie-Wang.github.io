/**
 * remark-math 只认 `$...$` 和 `$$...$$`。
 * Typora、MathType、公众号之类导出的 Markdown 常用 `\(...\)` 表示行内公式、
 * `\[...\]` 表示独立公式，Astro 原样渲染时会显示成带反斜杠的文本。
 *
 * 这里在解析之前把这两种写法换成 `$...$` / `$$...$$`：
 * - 代码围栏、行内代码里的反斜杠原样保留；
 * - 已经是 `$` / `$$` 的公式不重复处理（LaTeX 里的 `\\[6pt]` 换行间距不会被误伤）；
 * - `\[...\]` 独占多行时转成独立公式块，写在一行里时转成行内公式。
 */

const FENCE = /^ {0,3}(`{3,}|~{3,})/

/** 从 from 开始找 "\\x" 形式的收尾，跳过 "\\\\x"（LaTeX 换行后面跟括号） */
function findClosing(text, from, closer) {
  let index = text.indexOf(closer, from)
  while (index !== -1) {
    if (text[index - 1] !== '\\') return index
    index = text.indexOf(closer, index + closer.length)
  }
  return -1
}

/** 行内代码：跳过等长的反引号串，避免把代码里的 \( 当成公式 */
function skipInlineCode(text, from, runLength) {
  const pattern = new RegExp(`(?<!\`)\`{${runLength}}(?!\`)`, 'g')
  pattern.lastIndex = from
  const match = pattern.exec(text)
  return match ? match.index : -1
}

/** 已经是 $ / $$ 的公式：找到等长的收尾 $ 串 */
function skipDollarMath(text, from, runLength) {
  let index = from
  while (index < text.length) {
    index = text.indexOf('$', index)
    if (index === -1) return -1
    if (text[index - 1] === '\\') {
      index += 1
      continue
    }
    let length = 1
    while (text[index + length] === '$') length += 1
    if (runLength === 1 ? length === 1 : length >= runLength) return index + runLength
    index += length
  }
  return -1
}

/** 代码围栏：返回整块结束位置（找不到收尾就到文末） */
function skipFence(markdown, from) {
  const fence = FENCE.exec(markdown.slice(from))
  if (!fence) return -1
  const marker = fence[1][0]
  const closer = new RegExp(`\\n {0,3}${marker}{${fence[1].length},}[ \\t]*(?=\\n|$)`)
  const end = closer.exec(markdown.slice(from))
  return end ? from + end.index + end[0].length : markdown.length
}

export function convertTexDelimiters(markdown) {
  let out = ''
  let i = 0

  while (i < markdown.length) {
    // 1. 代码围栏整块原样保留
    if (i === 0 || markdown[i - 1] === '\n') {
      const fenceEnd = skipFence(markdown, i)
      if (fenceEnd !== -1) {
        out += markdown.slice(i, fenceEnd)
        i = fenceEnd
        continue
      }
    }

    const char = markdown[i]

    // 2. 行内代码整段保留
    if (char === '`') {
      const run = /^`+/.exec(markdown.slice(i))[0]
      const end = skipInlineCode(markdown, i + run.length, run.length)
      if (end !== -1) {
        out += markdown.slice(i, end + run.length)
        i = end + run.length
        continue
      }
    }

    // 3. 已是 $ / $$ 的公式整段保留
    if (char === '$' && markdown[i - 1] !== '\\') {
      const run = /^\$+/.exec(markdown.slice(i))[0]
      const end = skipDollarMath(markdown, i + run.length, run.length)
      if (end !== -1) {
        out += markdown.slice(i, end)
        i = end
        continue
      }
    }

    // 4. \(...\) → $...$，\[...\] → $$...$$
    if (
      char === '\\' &&
      markdown[i - 1] !== '\\' &&
      (markdown[i + 1] === '(' || markdown[i + 1] === '[')
    ) {
      const opener = markdown[i + 1]
      const end = findClosing(markdown, i + 2, opener === '(' ? '\\)' : '\\]')
      if (end !== -1) {
        const inner = markdown.slice(i + 2, end).trim()
        // 公式里出现空行说明多半是误匹配，按普通文本处理
        if (inner && !/\n[ \t]*\n/.test(inner)) {
          if (opener === '(') {
            out += `$${inner}$`
            i = end + 2
            continue
          }
          const blockStart = i === 0 || markdown[i - 1] === '\n'
          const blockEnd = /^[ \t]*(?=\r?\n|$)/.test(markdown.slice(end + 2))
          out += blockStart && blockEnd ? `$$\n${inner}\n$$` : `$$${inner}$$`
          i = end + 2
          continue
        }
      }
    }

    out += char
    i += 1
  }

  return out
}

/** remark 插件：在 remark-parse 之前改写原文 */
export function remarkTexDelimiters() {
  const parse = this.parser
  this.parser = (document, file) => parse(convertTexDelimiters(document), file)
}

export default remarkTexDelimiters
