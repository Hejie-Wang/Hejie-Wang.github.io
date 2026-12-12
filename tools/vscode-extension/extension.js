'use strict'

const vscode = require('vscode')
const fs = require('node:fs')
const path = require('node:path')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')

const content = require('./lib/content')
const frontMatter = require('./lib/front-matter')

const execFileAsync = promisify(execFile)

let output
let provider

function config() {
  const read = (key, fallback) => vscode.workspace.getConfiguration('academicHome').get(key, fallback)
  return {
    siteUrl: String(read('siteUrl', 'https://hejie-wang.github.io')).replace(/\/+$/, ''),
    remote: String(read('remote', 'origin')),
    branch: String(read('branch', 'master')),
    validateBeforePublish: Boolean(read('validateBeforePublish', true)),
    openAfterCreate: Boolean(read('openAfterCreate', true)),
  }
}

function workspaceRoot() {
  const folders = vscode.workspace.workspaceFolders || []
  for (const folder of folders) {
    if (content.isSiteRepo(folder.uri.fsPath)) return folder.uri.fsPath
  }
  return folders.length ? folders[0].uri.fsPath : null
}

function requireRoot() {
  const root = workspaceRoot()
  if (!root || !content.isSiteRepo(root)) {
    vscode.window.showWarningMessage('请在 VS Code 里打开 Hejie-Wang.github.io 这个仓库文件夹后再使用。')
    return null
  }
  return root
}

function log(message = '') {
  output.appendLine(message)
}

async function git(root, args) {
  try {
    const { stdout, stderr } = await execFileAsync('git', args, { cwd: root, maxBuffer: 32 * 1024 * 1024 })
    return { ok: true, stdout: stdout.trim(), stderr: stderr.trim() }
  } catch (error) {
    return {
      ok: false,
      stdout: String(error.stdout || '').trim(),
      stderr: String(error.stderr || error.message || '').trim(),
    }
  }
}

async function currentClassification() {
  const root = workspaceRoot()
  const editor = vscode.window.activeTextEditor
  if (!root || !editor) return null
  if (editor.document.uri.scheme !== 'file') return null
  return content.classify(root, editor.document.uri.fsPath)
}

async function openDocument(file, position) {
  const document = await vscode.workspace.openTextDocument(file)
  const editor = await vscode.window.showTextDocument(document)
  if (position === 'end') {
    const end = document.lineAt(document.lineCount - 1).range.end
    editor.selection = new vscode.Selection(end, end)
    editor.revealRange(new vscode.Range(end, end))
  }
  return editor
}

/** 整篇替换：走 WorkspaceEdit，让改动可撤销 */
async function replaceDocument(file, text) {
  const document = await vscode.workspace.openTextDocument(file)
  const edit = new vscode.WorkspaceEdit()
  const full = new vscode.Range(new vscode.Position(0, 0), document.lineAt(document.lineCount - 1).range.end)
  edit.replace(document.uri, full, text)
  await vscode.workspace.applyEdit(edit)
  await document.save()
  return document
}

function uniquePath(directory, name) {
  const extension = path.extname(name)
  const base = path.basename(name, extension)
  let candidate = path.join(directory, name)
  let index = 1
  while (fs.existsSync(candidate)) {
    candidate = path.join(directory, `${base}-${index}${extension}`)
    index += 1
  }
  return candidate
}

/**
 * 配图统一命名成 image、image-1、image-2 …
 * 原因：截图默认名字形如「屏幕截图 2026-12-12 122820.png」，URL 里的空格会让
 * Markdown 图片语法整段失效，图片在网页里不会渲染；改成纯 ASCII 名字最省心。
 */
function nextImagePath(directory, extension) {
  const used = new Set(
    fs.readdirSync(directory).map((name) => path.basename(name, path.extname(name)).toLowerCase())
  )
  if (!used.has('image')) return path.join(directory, `image${extension}`)
  let index = 1
  while (used.has(`image-${index}`)) index += 1
  return path.join(directory, `image-${index}${extension}`)
}

/* ------------------------------------------------------------------ 新建内容 */

async function newBlog() {
  const root = requireRoot()
  if (!root) return

  const title = await vscode.window.showInputBox({
    title: '新建博客文章 1/4',
    prompt: '文章标题',
    placeHolder: '例如：如何用好 Astro 的内容集合',
    validateInput: (value) => (value.trim() ? undefined : '标题不能为空'),
  })
  if (title === undefined) return

  const date = await vscode.window.showInputBox({
    title: '新建博客文章 2/4',
    prompt: '发布日期（YYYY-MM-DD）',
    value: content.todayISO(),
    validateInput: (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value.trim()) ? undefined : '请写成 YYYY-MM-DD'),
  })
  if (date === undefined) return

  const slug = await vscode.window.showInputBox({
    title: '新建博客文章 3/4',
    prompt: '文件名与网址（可以用中文，会生成 YYYY-MM-DD-这一串.md 和 /年/月/日/这一串/）',
    value: content.slugify(title),
    validateInput: (value) => (value.trim() ? undefined : '不能为空'),
  })
  if (slug === undefined) return

  const description = await vscode.window.showInputBox({
    title: '新建博客文章 4/4',
    prompt: '摘要（可留空；博客列表和搜索结果会用到一段话）',
    placeHolder: '一句话说明这篇写了什么',
  })
  if (description === undefined) return

  const categories = await pickTaxonomy(root, 'categories', [])
  if (categories === null) return
  const tags = await pickTaxonomy(root, 'tags', [])
  if (tags === null) return

  const cover = await pickCover(root, content.slugify(slug))
  if (cover === undefined) return

  const file = path.join(root, content.BLOGS_DIR, `${date}-${content.slugify(slug)}.md`)
  if (fs.existsSync(file)) {
    vscode.window.showErrorMessage(`已经存在同名文章：${path.relative(root, file)}`)
    return
  }

  const fields = [
    ['title', title.trim()],
    ['description', description.trim() || undefined],
    ['permalink', content.permalinkFor(date, content.slugify(slug))],
    ['categories', categories],
    ['tags', tags],
    ['cover', cover],
    ['date', date],
  ]
  const header = fields.flatMap(([key, value]) => {
    if (value === undefined || value === null) return []
    if (Array.isArray(value) && value.length === 0) return []
    if (typeof value === 'string' && value === '') return []
    return frontMatter.serializeField(key, value)
  })
  const body = '\n'
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `---\n${header.join('\n')}\n---\n${body}`, 'utf8')

  const assetDir = path.join(root, content.BLOG_ASSETS, content.slugify(slug))
  fs.mkdirSync(assetDir, { recursive: true })

  log(`新建博客 ${path.relative(root, file)}`)
  if (config().openAfterCreate) await openDocument(file, 'end')
  provider.refresh()
  vscode.window
    .showInformationMessage(`已创建 ${path.basename(file)}，配图目录是 public/assets/img/blog/${content.slugify(slug)}/`, '插入图片')
    .then((choice) => {
      if (choice === '插入图片') vscode.commands.executeCommand('academicHome.insertImage')
    })
}

async function newProject() {
  const root = requireRoot()
  if (!root) return

  const title = await vscode.window.showInputBox({
    title: '新建研究项目 1/6',
    prompt: '项目标题',
    validateInput: (value) => (value.trim() ? undefined : '标题不能为空'),
  })
  if (title === undefined) return

  const topic = await vscode.window.showInputBox({
    title: '新建研究项目 2/6',
    prompt: '研究主题（研究会话页分类用，例如：无人机感知与自主导航）',
  })
  if (topic === undefined) return

  const dates = await vscode.window.showInputBox({
    title: '新建研究项目 3/6',
    prompt: '时间范围',
    value: `${new Date().getFullYear()} 年 ${new Date().getMonth() + 1} 月 至 ...`,
  })
  if (dates === undefined) return

  const role = await vscode.window.showInputBox({
    title: '新建研究项目 4/6',
    prompt: '角色，例如：大学生创新创业训练计划 · 技术骨干',
  })
  if (role === undefined) return

  const summary = await vscode.window.showInputBox({
    title: '新建研究项目 5/6',
    prompt: '一句话摘要（研究页卡片展示）',
  })
  if (summary === undefined) return

  const projects = content.readProjects(root)
  const nextOrder = projects.reduce((max, project) => Math.max(max, Number(project.data.order) || 0), 0) + 1
  const orderInput = await vscode.window.showInputBox({
    title: '新建研究项目 6/6',
    prompt: '排序（数字越小越靠前）',
    value: String(nextOrder),
    validateInput: (value) => (/^\d+$/.test(value.trim()) ? undefined : '请填整数'),
  })
  if (orderInput === undefined) return

  const id = content.slugify(title)
  const file = path.join(root, content.PROJECTS_DIR, `${id}.md`)
  if (fs.existsSync(file)) {
    vscode.window.showErrorMessage(`已经存在同名项目：${path.relative(root, file)}`)
    return
  }

  const header = [
    `order: ${Number(orderInput)}`,
    ...frontMatter.serializeField('topic', topic.trim() || title.trim()),
    ...frontMatter.serializeField('title', title.trim()),
    ...frontMatter.serializeField('dates', dates.trim()),
    ...frontMatter.serializeField('role', role.trim()),
    ...frontMatter.serializeField('summary', summary.trim()),
  ]

  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `---\n${header.join('\n')}\n---\n\n## 项目介绍\n\n`, 'utf8')
  fs.mkdirSync(path.join(root, content.PROJECTS_DIR, 'assets', id), { recursive: true })

  log(`新建项目 ${path.relative(root, file)}`)
  if (config().openAfterCreate) await openDocument(file, 'end')
  provider.refresh()
  vscode.window.showInformationMessage(
    `已创建项目 ${id}，详情页地址是 /projects/${id}/，配图目录是 src/content/projects/assets/${id}/`
  )
}

async function addUpdate() {
  const root = requireRoot()
  if (!root) return
  const file = path.join(root, content.BIO_FILE)
  if (!fs.existsSync(file)) {
    vscode.window.showErrorMessage('找不到 src/content/bio.md')
    return
  }

  const date = await vscode.window.showInputBox({
    title: '追加首页动态 1/2',
    prompt: '日期（YYYY-MM）',
    value: content.currentMonth(),
    validateInput: (value) => (/^\d{4}-\d{2}$/.test(value.trim()) ? undefined : '请写成 YYYY-MM'),
  })
  if (date === undefined) return

  const text = await vscode.window.showInputBox({
    title: '追加首页动态 2/2',
    prompt: '动态内容',
    validateInput: (value) => (value.trim() ? undefined : '内容不能为空'),
  })
  if (text === undefined) return

  const document = await vscode.workspace.openTextDocument(file)
  const next = frontMatter.insertUnderKey(document.getText(), 'updates', [
    `- date: ${date.trim()}`,
    `  text: ${frontMatter.quoteScalar(text.trim())}`,
  ])
  if (!next) {
    vscode.window.showErrorMessage('bio.md 的 front matter 里找不到 updates: 这一行')
    return
  }

  await replaceDocument(file, next)
  log(`追加动态 ${date.trim()}`)
  provider.refresh()
  if (config().openAfterCreate) await openDocument(file)
}

/* ------------------------------------------------------------------ 标签分类 */

async function pickTaxonomy(root, kind, current) {
  const label = kind === 'tags' ? '标签' : '分类'
  const taxonomy = content.collectTaxonomy(content.readBlogs(root))
  const pool = kind === 'tags' ? taxonomy.tags : taxonomy.categories
  const chosen = new Set(current)
  const known = new Map(pool.map((item) => [item.name, item.count]))
  const createItem = { label: `$(add) 新建${label}…`, value: '__create__', alwaysShow: true }

  for (;;) {
    const items = [
      ...[...known.entries()].map(([name, count]) => ({
        label: name,
        description: `${count} 篇`,
        picked: chosen.has(name),
        value: name,
      })),
      createItem,
    ]
    const picked = await vscode.window.showQuickPick(items, {
      title: `选择${label}（可多选，提交时留空表示不设置）`,
      placeHolder: `回车确认；右上角 + 可以新建${label}`,
      canPickMany: true,
      matchOnDescription: true,
    })
    if (picked === undefined) return null

    if (picked.some((item) => item.value === '__create__')) {
      const name = await vscode.window.showInputBox({ prompt: `新建${label}名称` })
      if (name === undefined) continue
      if (!name.trim()) continue
      const trimmed = name.trim()
      known.set(trimmed, known.get(trimmed) || 0)
      chosen.clear()
      for (const item of picked) if (item.value !== '__create__') chosen.add(item.value)
      chosen.add(trimmed)
      continue
    }

    return picked.map((item) => item.value)
  }
}

async function pickCover(root, slugBase) {
  const coversDir = path.join(root, content.COVER_DIR)
  const existing = fs.existsSync(coversDir)
    ? fs.readdirSync(coversDir).filter((name) => /\.(png|jpe?g|webp|gif|avif)$/i.test(name))
    : []
  const picked = await vscode.window.showQuickPick(
    [
      { label: '不设置封面', value: null },
      ...existing.map((name) => ({ label: name, description: '使用已有封面', value: `/assets/img/blog/covers/${name}` })),
      { label: '$(add) 从本地选择图片…', value: '__pick__' },
    ],
    { title: '封面（可选，博客列表卡片和分享卡片会用）' }
  )
  if (picked === undefined) return undefined
  if (picked.value !== '__pick__') return picked.value

  const chosen = await vscode.window.showOpenDialog({
    title: '选择封面图片',
    canSelectMany: false,
    filters: { 图片: ['png', 'jpg', 'jpeg', 'webp', 'gif'] },
  })
  if (!chosen || !chosen.length) return undefined

  fs.mkdirSync(coversDir, { recursive: true })
  const extension = path.extname(chosen[0].fsPath).toLowerCase()
  const destination = uniquePath(coversDir, `${slugBase}${extension}`)
  fs.copyFileSync(chosen[0].fsPath, destination)
  return `/assets/img/blog/covers/${path.basename(destination)}`
}

async function editTags() {
  const root = requireRoot()
  if (!root) return
  const classification = await currentClassification()
  if (!classification || classification.kind !== 'blog') {
    vscode.window.showWarningMessage('请先把光标放在 src/content/blogs/ 下的一篇博客里。')
    return
  }

  const document = await vscode.workspace.openTextDocument(classification.file)
  const current = frontMatter.parseDocument(document.getText()).data
  const tags = await pickTaxonomy(root, 'tags', content.toArray(current.tags))
  if (tags === null) return
  const categories = await pickTaxonomy(root, 'categories', content.toArray(current.categories))
  if (categories === null) return

  let text = document.getText()
  text = frontMatter.setField(text, 'tags', tags.length ? tags : undefined)
  text = frontMatter.setField(text, 'categories', categories.length ? categories : undefined)
  if (!text) {
    vscode.window.showErrorMessage('这篇博客的 front matter 解析失败，未做修改')
    return
  }

  await replaceDocument(classification.file, text)
  log(`更新标签分类 ${classification.rel}`)
  provider.refresh()
  vscode.window.showInformationMessage(`已更新标签 ${tags.length} 个、分类 ${categories.length} 个`)
}

/* ------------------------------------------------------------------ 插入图片 */

async function insertImage() {
  const root = requireRoot()
  if (!root) return
  const editor = vscode.window.activeTextEditor
  const classification = await currentClassification()
  if (!editor || !classification || (classification.kind !== 'blog' && classification.kind !== 'project')) {
    vscode.window.showWarningMessage('请先把光标放在 src/content/blogs/ 的博客或 src/content/projects/ 的项目里。')
    return
  }

  const picked = await vscode.window.showOpenDialog({
    title: '选择要插入的图片',
    canSelectMany: false,
    filters: { 图片: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'] },
  })
  if (!picked || !picked.length) return
  const source = picked[0].fsPath

  const alt = await vscode.window.showInputBox({
    prompt: '图片说明（alt 文字，也会显示在图片下方）',
    value: path.basename(source, path.extname(source)),
  })
  if (alt === undefined) return

  const widthPick = await vscode.window.showQuickPick(
    [
      { label: '不限制宽度', value: '' },
      { label: '100%', value: '100%' },
      { label: '800px', value: '800px' },
      { label: '600px', value: '600px' },
      { label: '400px', value: '400px' },
      { label: '自定义…', value: '__custom__' },
    ],
    { title: '显示宽度（写进图片 title，构建时转成 max-width）' }
  )
  if (widthPick === undefined) return

  let width = widthPick.value
  if (width === '__custom__') {
    const custom = await vscode.window.showInputBox({
      prompt: '自定义宽度，例如 60% 或 500px',
      validateInput: (value) => (/^\d+(?:\.\d+)?(?:%|px|rem)$/.test(value.trim()) ? undefined : '请写成 60% 或 500px'),
    })
    if (custom === undefined) return
    width = custom.trim()
  }

  const directory =
    classification.kind === 'blog'
      ? path.join(root, content.BLOG_ASSETS, classification.slug)
      : path.join(root, content.PROJECTS_DIR, 'assets', classification.id)
  fs.mkdirSync(directory, { recursive: true })

  const extension = path.extname(source).toLowerCase() || '.png'
  const destination = nextImagePath(directory, extension)
  fs.copyFileSync(source, destination)

  const fileName = path.basename(destination)
  const reference =
    classification.kind === 'blog'
      ? `/assets/img/blog/${classification.slug}/${fileName}`
      : `./assets/${classification.id}/${fileName}`
  const title = width ? ` "${width}"` : ''
  const markdown = `![${alt.trim() || fileName}](${reference}${title})`

  const selection = editor.selection
  await editor.edit((builder) => builder.replace(selection, markdown))
  await editor.document.save()

  log(`插入图片 ${reference}`)
  provider.refresh()
  const original = path.basename(source)
  const renamed = original === fileName ? '' : `（${original} → ${fileName}）`
  vscode.window.showInformationMessage(
    `已插入图片：${path.relative(root, destination)}${renamed}`
  )
}

/* ------------------------------------------------------------------ 校验 */

async function validate(root) {
  const result = content.validate(root)
  output.clear()
  for (const blog of result.blogs) log(`博客  ${blog.rel}`)
  for (const project of result.projects) log(`项目  ${project.rel}`)
  log('')

  if (!result.issues.length) {
    log('校验通过：front matter、网址、排序和图片引用都没有问题。')
    return result
  }

  for (const issue of result.errors) log(`错误  ${issue.file}  ${issue.message}`)
  for (const issue of result.warnings) log(`提醒  ${issue.file}  ${issue.message}`)
  log('')
  log(`共 ${result.errors.length} 个错误、${result.warnings.length} 个提醒。`)
  return result
}

async function runValidate() {
  const root = requireRoot()
  if (!root) return
  const result = await validate(root)
  provider.refresh()

  if (!result.issues.length) {
    vscode.window.showInformationMessage('内容校验通过。')
    return
  }
  if (result.errors.length) {
    vscode.window
      .showWarningMessage(`内容校验发现 ${result.errors.length} 个错误、${result.warnings.length} 个提醒。`, '查看详情')
      .then((choice) => choice === '查看详情' && output.show())
  } else {
    vscode.window
      .showInformationMessage(`内容校验通过，有 ${result.warnings.length} 个提醒。`, '查看详情')
      .then((choice) => choice === '查看详情' && output.show())
  }
}

/* ------------------------------------------------------------------ 预览与发布 */

function runTask(root, command) {
  const terminal = vscode.window.terminals.find((item) => item.name === '学术主页') || vscode.window.createTerminal({ name: '学术主页', cwd: root })
  terminal.show()
  terminal.sendText(command)
}

async function previewSite() {
  const root = requireRoot()
  if (!root) return
  if (!fs.existsSync(path.join(root, 'node_modules'))) {
    vscode.window.showWarningMessage('还没有安装依赖，先运行 npm ci。', '运行 npm ci').then((choice) => {
      if (choice === '运行 npm ci') runTask(root, 'npm ci')
    })
    return
  }
  runTask(root, 'npm run dev')
}

async function buildSite() {
  const root = requireRoot()
  if (!root) return
  runTask(root, 'npm run build')
}

function defaultCommitMessage(root, changes) {
  const blogFile = changes.find((change) => change.path.startsWith('src/content/blogs/') && change.path.endsWith('.md'))
  if (blogFile) {
    const full = path.join(root, blogFile.path)
    if (fs.existsSync(full)) {
      const data = frontMatter.parseDocument(fs.readFileSync(full, 'utf8')).data
      const title = data.title ? String(data.title) : path.basename(blogFile.path, '.md')
      return `post: ${title}（${content.stamp()}）`
    }
  }
  const projectFile = changes.find((change) => change.path.startsWith('src/content/projects/') && change.path.endsWith('.md'))
  if (projectFile) return `project: 更新研究项目（${content.stamp()}）`
  if (changes.some((change) => change.path.startsWith('public/'))) return `assets: 更新图片素材（${content.stamp()}）`
  return `site: 更新学术主页（${content.stamp()}）`
}

function parsePorcelain(stdout) {
  return stdout
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      let file = line.slice(3).trim().replace(/^"|"$/g, '')
      const arrow = file.indexOf(' -> ')
      if (arrow !== -1) file = file.slice(arrow + 4)
      return { status: line.slice(0, 2).trim(), path: file }
    })
}

/** GitHub 对超过 50MB 的文件会告警、100MB 直接拒绝，提交前先拦住 */
function findLargeFiles(root, changes, limit = 10 * 1024 * 1024) {
  const found = []
  for (const change of changes) {
    const full = path.join(root, change.path)
    try {
      const stat = fs.statSync(full)
      if (stat.isFile() && stat.size > limit) found.push({ path: change.path, size: stat.size })
    } catch {
      // 删除的文件没有大小，跳过
    }
  }
  return found
}

function formatSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.round(bytes / 1024)} KB`
}

async function publish() {
  const root = requireRoot()
  if (!root) return
  const settings = config()

  if (settings.validateBeforePublish) {
    const result = await validate(root)
    if (result.errors.length) {
      const proceed = await vscode.window.showWarningMessage(
        `校验有 ${result.errors.length} 个错误，仍要发布吗？`,
        { modal: true },
        '仍然发布'
      )
      if (proceed !== '仍然发布') {
        output.show()
        return
      }
    }
  }

  const status = await git(root, ['-c', 'core.quotePath=false', 'status', '--porcelain'])
  if (!status.ok) {
    vscode.window.showErrorMessage(`git status 失败：${status.stderr}`)
    return
  }
  const changes = parsePorcelain(status.stdout)
  if (!changes.length) {
    vscode.window.showInformationMessage('没有需要发布的改动。', '打开 Actions').then((choice) => {
      if (choice === '打开 Actions') vscode.commands.executeCommand('academicHome.openActions')
    })
    return
  }

  const scopePick = await vscode.window.showQuickPick(
    [
      { label: `全部改动（${changes.length} 个文件）`, value: 'all' },
      { label: `仅内容与素材（src/ 与 public/）`, value: 'content' },
      { label: '取消', value: 'cancel' },
    ],
    { title: '本次发布提交哪些文件', placeHolder: changes.slice(0, 8).map((change) => `${change.status} ${change.path}`).join('  ') }
  )
  if (!scopePick || scopePick.value === 'cancel') return

  const scopedChanges =
    scopePick.value === 'all'
      ? changes
      : changes.filter((change) => change.path.startsWith('src/') || change.path.startsWith('public/'))
  const large = findLargeFiles(root, scopedChanges)
  if (large.length) {
    const detail = large
      .slice(0, 3)
      .map((file) => `${file.path}（${formatSize(file.size)}）`)
      .join('、')
    const confirm = await vscode.window.showWarningMessage(
      `有 ${large.length} 个文件超过 10 MB：${detail}。 GitHub 会拒绝超过 100 MB 的文件，确定要提交吗？`,
      { modal: true },
      '仍然提交'
    )
    if (confirm !== '仍然提交') return
  }

  const message = await vscode.window.showInputBox({
    title: '提交信息',
    value: defaultCommitMessage(root, changes),
    validateInput: (value) => (value.trim() ? undefined : '提交信息不能为空'),
  })
  if (message === undefined) return

  const addArgs = scopePick.value === 'all' ? ['add', '-A'] : ['add', '--', 'src', 'public', 'astro.config.mjs', 'package.json']
  const added = await git(root, addArgs)
  if (!added.ok) {
    vscode.window.showErrorMessage(`git add 失败：${added.stderr}`)
    return
  }

  const committed = await git(root, ['commit', '-m', message.trim()])
  if (!committed.ok) {
    vscode.window.showErrorMessage(`git commit 失败：${committed.stderr || committed.stdout}`)
    return
  }
  log(committed.stdout)

  const pushed = await git(root, ['push', settings.remote, settings.branch])
  if (!pushed.ok) {
    vscode.window.showErrorMessage(`git push 失败：${pushed.stderr}（检查 SSH 密钥或远端名 ${settings.remote}）`)
    return
  }
  log(pushed.stdout)

  provider.refresh()
  vscode.window
    .showInformationMessage('已推送，GitHub Actions 正在构建。', '打开站点', '查看 Actions')
    .then((choice) => {
      if (choice === '打开站点') vscode.env.openExternal(vscode.Uri.parse(settings.siteUrl))
      if (choice === '查看 Actions') vscode.commands.executeCommand('academicHome.openActions')
    })
}

/* ------------------------------------------------------------------ 远端入口 */

async function remoteInfo(root) {
  const url = await git(root, ['remote', 'get-url', config().remote])
  if (!url.ok) return null
  const raw = url.stdout
  const match = /github\.com[:/]+([^/]+)\/([^/]+?)(?:\.git)?$/i.exec(raw)
  if (!match) return { web: raw, repo: null }
  return { web: `https://github.com/${match[1]}/${match[2]}`, owner: match[1], name: match[2] }
}

async function openSite() {
  vscode.env.openExternal(vscode.Uri.parse(config().siteUrl))
}

async function openRepo() {
  const root = requireRoot()
  if (!root) return
  const info = await remoteInfo(root)
  if (!info || !info.web) {
    vscode.window.showWarningMessage('没有找到 GitHub 远端。')
    return
  }
  vscode.env.openExternal(vscode.Uri.parse(info.web))
}

async function openActions() {
  const root = requireRoot()
  if (!root) return
  const info = await remoteInfo(root)
  if (!info || !info.web) {
    vscode.window.showWarningMessage('没有找到 GitHub 远端。')
    return
  }
  vscode.env.openExternal(vscode.Uri.parse(`${info.web}/actions`))
}

async function openSource() {
  const root = requireRoot()
  if (!root) return
  const classification = await currentClassification()
  if (!classification) {
    vscode.window.showWarningMessage('请先在 src/content/ 里的一个 Markdown 文件中操作。')
    return
  }
  const info = await remoteInfo(root)
  if (!info || !info.web) {
    vscode.window.showWarningMessage('没有找到 GitHub 远端。')
    return
  }
  const relative = classification.rel.split(path.sep).join('/')
  const url = `${info.web}/blob/${config().branch}/${encodeURI(relative)}`
  vscode.env.openExternal(vscode.Uri.parse(url))
}

async function openPost() {
  const root = requireRoot()
  if (!root) return
  const classification = await currentClassification()
  let route = classification ? content.publicUrl(root, classification) : null

  if (!route) {
    const blogs = content.readBlogs(root)
    const picked = await vscode.window.showQuickPick(
      blogs.map((blog) => ({ label: String(blog.data.title || blog.slug), description: String(blog.data.date || ''), blog })),
      { title: '选择一篇文章', placeHolder: '当前编辑器不是博客文章' }
    )
    if (!picked) return
    route = String(picked.blog.data.permalink)
  }

  vscode.env.openExternal(vscode.Uri.parse(`${config().siteUrl}${encodeURI(route)}`))
}

/* ------------------------------------------------------------------ 侧边栏 */

class Node extends vscode.TreeItem {
  constructor(options) {
    super(options.label, options.children ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.None)
    this.iconPath = options.icon ? new vscode.ThemeIcon(options.icon) : undefined
    this.description = options.description
    this.tooltip = options.tooltip
    this.command = options.command
    this.children = options.children
    this.contextValue = options.contextValue
  }
}

function action(label, icon, command, description) {
  return new Node({ label, icon, description, command: { command, title: label } })
}

class TreeProvider {
  constructor() {
    this.emitter = new vscode.EventEmitter()
    this.onDidChangeTreeData = this.emitter.event
    this.pending = 0
  }

  refresh() {
    this.emitter.fire()
  }

  getTreeItem(element) {
    return element
  }

  async getChildren(element) {
    const root = workspaceRoot()
    if (!root || !content.isSiteRepo(root)) return []

    if (!element) {
      const status = await git(root, ['-c', 'core.quotePath=false', 'status', '--porcelain'])
      this.pending = status.ok ? parsePorcelain(status.stdout).length : 0
      const published = await git(root, ['status', '-sb'])
      const ahead = /\[ahead (\d+)/.exec(published.stdout)
      const pendingLabel = this.pending ? `待提交 ${this.pending} 个文件` : ahead ? `已提交待推送 ${ahead[1]} 个` : '没有未发布的改动'

      return [
        new Node({
          label: '新建内容',
          icon: 'add',
          children: [
            action('新建博客文章', 'edit', 'academicHome.newBlog'),
            action('新建研究项目', 'beaker', 'academicHome.newProject'),
            action('追加首页动态', 'megaphone', 'academicHome.addUpdate'),
            action('插入图片到当前文章', 'file-media', 'academicHome.insertImage'),
          ],
        }),
        new Node({
          label: '内容维护',
          icon: 'tools',
          children: [
            action('选择标签和分类', 'tag', 'academicHome.editTags'),
            action('校验内容', 'check-all', 'academicHome.validate'),
          ],
        }),
        new Node({
          label: '预览与发布',
          icon: 'rocket',
          description: pendingLabel,
          children: [
            action('本地预览', 'play', 'academicHome.preview'),
            action('构建检查', 'package', 'academicHome.build'),
            action('发布上线', 'rocket', 'academicHome.publish', pendingLabel),
          ],
        }),
        new Node({
          label: '远端入口',
          icon: 'globe',
          children: [
            action('站点首页', 'home', 'academicHome.openSite'),
            action('当前内容的线上页面', 'link-external', 'academicHome.openPost'),
            action('当前内容的 GitHub 源码', 'github', 'academicHome.openSource'),
            action('Actions 构建记录', 'history', 'academicHome.openActions'),
            action('GitHub 仓库', 'repo', 'academicHome.openRepo'),
          ],
        }),
      ]
    }

    return element.children || []
  }
}

/* ------------------------------------------------------------------ 激活 */

function activate(context) {
  output = vscode.window.createOutputChannel('学术主页')
  provider = new TreeProvider()

  const view = vscode.window.createTreeView('academicHome.sidebar', { treeDataProvider: provider, showCollapseAll: false })
  context.subscriptions.push(view, output)

  const commands = {
    'academicHome.newBlog': newBlog,
    'academicHome.newProject': newProject,
    'academicHome.addUpdate': addUpdate,
    'academicHome.insertImage': insertImage,
    'academicHome.editTags': editTags,
    'academicHome.validate': runValidate,
    'academicHome.preview': previewSite,
    'academicHome.build': buildSite,
    'academicHome.publish': publish,
    'academicHome.openSite': openSite,
    'academicHome.openPost': openPost,
    'academicHome.openSource': openSource,
    'academicHome.openActions': openActions,
    'academicHome.openRepo': openRepo,
    'academicHome.refresh': async () => provider.refresh(),
  }

  for (const [id, handler] of Object.entries(commands)) {
    context.subscriptions.push(vscode.commands.registerCommand(id, handler))
  }

  const watcher = vscode.workspace.createFileSystemWatcher('**/{src/content,public/assets}/**')
  context.subscriptions.push(
    watcher,
    watcher.onDidChange(() => provider.refresh()),
    watcher.onDidCreate(() => provider.refresh()),
    watcher.onDidDelete(() => provider.refresh()),
    vscode.window.onDidChangeActiveTextEditor(() => provider.refresh()),
    vscode.workspace.onDidSaveTextDocument((document) => {
      if (document.uri.fsPath.includes(`${path.sep}src${path.sep}content${path.sep}`)) provider.refresh()
    })
  )
}

function deactivate() {}

module.exports = { activate, deactivate }
