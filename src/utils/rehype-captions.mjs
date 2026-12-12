/**
 * 图表题注：自动编号，图注在图下，表题在表上。
 *
 * 约定（构建时按此规则生成，不需要手写 HTML）：
 * - 单独成段的图片：`![说明文字](图片.png)` → <figure><img><figcaption>图 1　说明文字</figcaption></figure>
 *   alt 里的「fig3:」「图 3：」这类前缀会被去掉，编号由构建自动生成。
 * - 表格：紧挨表格上方的一段文字，以「表 1：」「表：」「Table 1:」开头 → 变成 <caption>表 1　…</caption>
 *   放在表格顶部；这段文字不再作为正文显示。不带这种前缀的表格保持原样、也不占用编号。
 *
 * 正文里夹在句子中的小图标不会生成图注，也不会占用图编号。
 */

const LABELS = {
  // 图片的 alt 里也可能写着「表 1：xxx」「tab1:xxx」（截图里的表），一并去掉
  figure: '(?:图|fig(?:ure)?|tab(?:le)?|表)',
  table: '(?:表|table)',
}

/**
 * 去掉「图 3：」「表 1.」「Figure 2 —」这类前缀。
 * 必须带编号或冒号，避免把「图片说明」「表示…」误判成标签。
 */
function splitLabel(text, kind) {
  const pattern = new RegExp(
    `^${LABELS[kind]}\\s*(?:([0-9]+(?:[.．-][0-9]+)?|[一二三四五六七八九十]+)\\s*)?([:：.、,，_\\-–—]\\s*)?`,
    'i'
  )
  const match = pattern.exec(text)
  if (!match) return { matched: false, rest: text }
  const hasNumber = Boolean(match[1])
  const hasSeparator = Boolean(match[2])
  // 既没有编号也没有分隔符时（如「图片说明」「表示…」）不是标签
  if (!hasNumber && !hasSeparator) return { matched: false, rest: text }
  // 只有编号时必须跟空格或分隔符（"fig2_attributes" 里 _ 算分隔符，见上面的字符类）
  if (hasNumber && !hasSeparator && !/\s$/.test(match[0])) return { matched: false, rest: text }
  return { matched: true, rest: text.slice(match[0].length) }
}

/** 段落里唯一的内容是不是一张图片（允许外面套一层链接） */
function onlyImage(node) {
  if (!node || node.type !== 'element' || node.tagName !== 'p') return null
  const elements = node.children.filter((child) => child.type === 'element')
  const texts = node.children.filter((child) => child.type === 'text')
  if (elements.length !== 1) return null
  if (texts.some((text) => text.value.trim())) return null
  const element = elements[0]
  if (element.tagName === 'img') return element
  if (element.tagName === 'a') {
    const inner = element.children.filter((child) => child.type === 'element')
    if (inner.length === 1 && inner[0].tagName === 'img') return inner[0]
  }
  return null
}

/** 把段落开头的标签去掉，返回剩下的题注节点；不是题注行就返回 null */
function tableCaptionNodes(paragraph) {
  const first = paragraph.children[0]
  if (!first || first.type !== 'text') return null
  const { matched, rest } = splitLabel(first.value, 'table')
  if (!matched) return null
  if (!rest.trim()) return paragraph.children.slice(1)
  return [{ type: 'text', value: rest.trimStart() }, ...paragraph.children.slice(1)]
}

export function rehypeCaptions() {
  return (tree) => {
    let figureIndex = 0
    let tableIndex = 0

    const walk = (node) => {
      if (!Array.isArray(node.children)) return
      const output = []

      for (const child of node.children) {
        // 表格：看紧挨着的前一段是不是「表 N：…」（中间可能隔着换行）
        if (child.type === 'element' && child.tagName === 'table') {
          let index = output.length - 1
          while (index >= 0 && output[index].type === 'text' && !output[index].value.trim()) index -= 1
          const previous = output[index]
          if (previous && previous.type === 'element' && previous.tagName === 'p') {
            const caption = tableCaptionNodes(previous)
            if (caption) {
              output.length = index
              tableIndex += 1
              child.children.unshift({
                type: 'element',
                tagName: 'caption',
                properties: {},
                children: [{ type: 'text', value: `表 ${tableIndex}　` }, ...caption],
              })
            }
          }
          walk(child)
          output.push(child)
          continue
        }

        // 图片：单独成段才算一张图
        const image = onlyImage(child)
        if (image) {
          figureIndex += 1
          const alt = String(image.properties?.alt ?? '')
          const { rest } = splitLabel(alt, 'figure')
          const caption = rest.trim()
          const figure = {
            type: 'element',
            tagName: 'figure',
            properties: { className: ['fig'] },
            children: [...child.children],
          }
          if (caption) {
            figure.children.push({
              type: 'element',
              tagName: 'figcaption',
              properties: {},
              children: [{ type: 'text', value: `图 ${figureIndex}　${caption}` }],
            })
          }
          output.push(figure)
          continue
        }

        walk(child)
        output.push(child)
      }

      node.children = output
    }

    walk(tree)
  }
}

export default rehypeCaptions
