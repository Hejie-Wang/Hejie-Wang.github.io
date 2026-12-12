# 学术主页工作台（VS Code 扩展）

给 [王赫杰的学术主页](https://hejie-wang.github.io) 用的工作台。站点从 Hexo 迁到 Astro 之后，写文章不再是 `hexo new` 生成 `source/_posts/`，而是往 `src/content/` 里写 Markdown 内容集合，这个扩展就是配套的「写 → 查 → 预览 → 发布」入口。

左侧活动栏的学士帽图标 → **学术主页** 视图，四组入口：

## 新建内容

| 入口 | 生成什么 |
| --- | --- |
| **新建博客文章** | 依次问标题、日期、网址、摘要、分类、标签、封面，生成 `src/content/blogs/<日期>-<网址>.md`，front matter 里 `title` / `description` / `permalink` / `categories` / `tags` / `cover` / `date` 一次填好；同时建好配图目录 `public/assets/img/blog/<网址>/` |
| **新建研究项目** | 问标题、主题、时间、角色、摘要、排序，生成 `src/content/projects/<id>.md`（详情页 `/projects/<id>/`），并建好 `src/content/projects/assets/<id>/` |
| **追加首页动态** | 在 `src/content/bio.md` 的 `updates` 顶部插入一条 `date` + `text`，日期用 `YYYY-MM` |
| **插入图片到当前文章** | 选本地图片 → 自动拷到当前文章对应的配图目录并统一重命名为 `image`、`image-1`、`image-2` … → 在光标处插入 Markdown，可选显示宽度（写成图片 title，构建时转成 `max-width`） |

博客和项目的配图路径规则不同，扩展会按当前文件自动选对：

- 博客：`public/assets/img/blog/<网址>/image.png`，正文写 `/assets/img/blog/<网址>/image.png`
- 项目：`src/content/projects/assets/<id>/image.png`，正文写 `./assets/<id>/image.png`

配图文件名**只用 ASCII 且不带空格**，这是刻意的：Windows 截图默认叫「屏幕截图 2026-12-12 122820.png」，地址里的空格会让 Markdown 的图片写法整段失效（后面的宽度参数也会被当成说明文字），页面上图片直接变成一行文字。中文目录可以正常访问（构建后会做 URL 编码），出问题的只有空格，但统一成 `image-N` 最省心。想改说明文字改 `alt` 即可，不必动文件名。

## 内容维护

| 入口 | 说明 |
| --- | --- |
| **选择标签和分类** | 给当前博客挑 `tags` / `categories`：多选、显示每个标签被几篇文章用过、可以现场新建；只改这两个字段，其余 front matter 原样保留 |
| **校验内容** | 按 `src/content.config.ts` 的约定检查：日期格式、`permalink` 格式与唯一性、文件名与网址是否对应、封面和正文配图是否存在、图片地址是否含空格（含空格会导致图片不渲染）、项目 `order` 是否重复、首页动态日期是否为 `YYYY-MM`；结果写到「学术主页」输出面板 |

## 预览与发布

| 入口 | 说明 |
| --- | --- |
| **本地预览** | 在「学术主页」终端里跑 `npm run dev`（没装依赖时提示先 `npm ci`） |
| **构建检查** | 跑 `npm run build` |
| **发布上线** | 校验 → 选提交范围（全部 / 仅 `src/` 与 `public/`）→ 填提交信息 → `git add` / `commit` / `push`，推送后 GitHub Actions 自动构建部署；成功可以直接跳站点或 Actions。超过 10 MB 的文件会先弹窗确认，避免把大文件推到 GitHub |

视图标题栏有 🚀 发布、新建文章、刷新三个按钮；`Ctrl+Alt+P` 发布，`Ctrl+Alt+N` 新建文章。

## 远端入口

站点首页、当前内容的线上页面（博客用 `permalink`，项目用 `/projects/<id>/`）、当前文件的 GitHub 源码、Actions 构建记录、仓库首页。

## 设置

| 设置项 | 默认值 | 说明 |
| --- | --- | --- |
| `academicHome.siteUrl` | `https://hejie-wang.github.io` | 站点根地址，用来拼线上地址 |
| `academicHome.remote` | `origin` | 推送用的 git 远端 |
| `academicHome.branch` | `master` | 推送用的分支 |
| `academicHome.validateBeforePublish` | `true` | 发布前先校验 |
| `academicHome.openAfterCreate` | `true` | 新建后自动打开文件 |

## 打包与安装

```bash
cd tools/vscode-extension
npx @vscode/vsce package                                  # 产物 blog-publisher-1.0.0.vsix
code --install-extension blog-publisher-1.0.0.vsix --force
```

安装后在 VS Code 执行一次 `Developer: Reload Window`，活动栏就会出现图标。

卸载：`code --uninstall-extension hejie-wang.blog-publisher`。

## 目录

```
tools/vscode-extension/
  package.json          清单：视图容器、视图、命令、菜单、配置
  extension.js          命令实现 + 侧边栏 TreeDataProvider
  lib/content.js        内容模型：路径约定、slug/permalink、标签汇总、校验
  lib/front-matter.js   YAML front matter 的解析与就地改写（无第三方依赖）
  media/home.svg        活动栏图标
```

扩展只负责「写 → 上线」这条链路，构建仍然交给 `.github/workflows/deploy.yml`，本地不生成也不提交 `dist/`。

## 更新记录

| 版本 | 改动 |
| --- | --- |
| 1.1.0 | 插入图片时自动重命名为 `image`、`image-1` …，避免截图文件名里的空格让 Markdown 图片失效；校验命令会直接报出地址含空格的图片 |
| 1.0.0 | 首个版本：新建博客 / 项目 / 动态、插入图片、标签分类、校验、预览、发布 |
