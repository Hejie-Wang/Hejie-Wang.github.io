# 王赫杰的学术主页 · Astro 入门指南

[访问主页](https://hejie-wang.github.io/) · [Astro 学术主页参考模板](https://github.com/rubzip/academic-portfolio-astro)

日常更新主要改两个地方。文章、项目和个人资料写在 `src/content/` 的 Markdown 文件里，颜色、字号和布局集中在 `src/styles/global.css`。需要调整页面结构时，再打开对应的 `.astro` 文件。

## 本地预览

安装 Node.js 24 后，在 VS Code 中打开仓库文件夹，从仓库根目录运行以下命令。第一次打开项目或依赖有更新时运行 `npm ci`，平时直接运行 `npm run dev`。

```sh
npm ci
npm run dev
```

打开终端显示的地址，通常是 [http://localhost:4321/](http://localhost:4321/)。保存文件后，开发服务器会更新预览。按 `Ctrl+C` 可以停止服务器。

## 维护内容

| 位置 | 内容 |
| --- | --- |
| `src/content/bio.md` | 个人简介、头像、院校和近期动态 |
| `src/content/about.md` | 教育、访学、实习和奖项 |
| `src/content/publications.md` | 论文页内容，地址为 `/publications/` |
| `src/content/projects/` | 项目简介、排序和资源链接 |
| `src/content/blogs/` | 博客文章及文章元数据 |
| `src/pages/` | `index.astro` 是首页，`research.astro` 是研究页，`blogs.astro` 是博客列表，`about.astro` 是关于页 |
| `src/components/` | `Header.astro` 是导航，`Profile.astro` 是头像和联系方式，`PostCard.astro` 是文章摘要，`Footer.astro` 是页脚 |
| `src/layouts/BaseLayout.astro` | 全站通用布局和网页标签页图标 |
| `src/styles/global.css` | 全站样式和手机端布局 |
| `src/config/site.ts` | 网站名称、联系方式和主导航 |
| `src/config/redirects.json` | 旧网址与新网址的跳转对应关系 |
| `public/` | 图片、附件和学士帽图标 `favicon.svg` |

### 更新个人资料和研究项目

在 `bio.md` 中，两个 `---` 之间是头像、院校和动态配置，下方是首页简介。新增动态时，把一条 `date` 和 `text` 放到 `updates` 顶部，日期用 `YYYY-MM`。换头像时，把新图片放到 `public/assets/img/`，再把 `avatar` 改成对应的 `/assets/img/文件名`。

新增研究项目时，复制 `src/content/projects/` 里的一篇现有项目，保留文件头字段，修改标题、摘要和正文。列表按 `order` 从小到大排，文件名决定详情页地址，例如 `my-project.md` 对应 `/projects/my-project/`。

如有公开版简历，把 PDF 放在 `public/files/cv.pdf`，在 `about.md` 加上 `[下载简历（PDF）](/files/cv.pdf)`。

### 新发一篇博客

在 `src/content/blogs/` 创建一个 Markdown 文件，例如 `2026-11-27-astro-first-post.md`。文件头至少填写标题、日期和文章网址。日期用 `YYYY-MM-DD`，网址前后都要有 `/`，每篇文章使用独立的 `permalink`。

```markdown
---
title: 我的第一篇 Astro 博客
date: '2026-11-27'
permalink: /2026/11/27/astro-first-post/
description: 记录第一次维护学术主页的过程。
tags: [Astro, Workflow]
---

这里写正文。
```

保存后，在本地打开 `/blogs/` 查看列表，再点进文章检查正文。修改标题时可以保留原 `permalink`。如果确实要换已发布的网址，在 `src/config/redirects.json` 增加一条旧地址到新地址的映射。

### 添加图片、公式和参考文献

图片放到 `public/assets/img/blog/astro-first-post/`。网页里从 `/assets/` 开始写路径，方括号里的文字用于说明图的内容。行内公式用 `$…$`，独立公式开头和结尾的 `$$` 各占一行；从 Typora、MathType 之类导出的 `\(…\)` 和 `\[…\]` 也认，构建时会自动换成对应写法（代码块和行内代码里的反斜杠不受影响）。参考文献用普通编号列表，给标题加上论文页或 DOI 链接。

图表题注不用手写 HTML，构建时会自动生成并编号：

- **图**：单独成段的一张图片，方括号里的文字就显示成图下的题注，形如「图 1　说明文字」。alt 里的 `fig3：`、`图 3：` 前缀会自动去掉；句子中间的小图不生成题注，也不占编号。
- **表**：在表格上方单独写一行「表 1：说明文字」（`表`、`表 1`、`表 1：`、`Table 1:` 都可以），构建时会把它变成表格上方的题注并重新编号；没有这一行的表格保持原样、不加题注。

```markdown
![实验结果曲线](/assets/img/blog/astro-first-post/result.png)

行内公式 $f(x)=x^2$。

$$
f(x)=x^2
$$

表 1：不同参数下的结果对比

| 参数 | 结果 |
|---|---|
| α = 0.5 | 0.82 |

## 参考文献

1. [Mastering the game of Go with deep neural networks and tree search](https://doi.org/10.1038/nature16961)
```

公式写在正文，避开三反引号围起来的代码块。正文配图写在需要展示的位置。博客详情页直接显示正文配图。

## 自己改样式

先开着 `npm run dev`。在预览页面右键点想改的元素，选择「检查」，从开发者工具里查看它的标签和类名。可以先在浏览器的样式面板里试改，满意后再把值写入 `src/styles/global.css`。

### 从 HTML 的 class 找到 CSS 规则

在 `.astro` 文件的模板部分，`class` 给元素加上一个可重复使用的名称。CSS 用前面的点号选中这个类。写 HTML 时用 `class="profile"`，写 CSS 时用 `.profile`。空格可以给同一个元素加多个类，例如 `class="frame columns"` 同时获得 `.frame` 的页面宽度和 `.columns` 的两栏布局。

以 `Profile.astro` 的头像为例，模板的结构简化后是这样。

```astro
<aside class="profile">
  <img src="/assets/img/prof_pic.jpg" alt="个人头像" />
</aside>
```

`global.css` 中的 `.profile > img` 会选中 `aside` 的直属图片。读这种选择器时，可以先看右边的元素，再看左边给它加了什么限制。

| 选择器 | 会选中什么 | 常见用途 |
| --- | --- | --- |
| `img` | 页面上所有图片 | 统一限制图片最大宽度 |
| `.profile` | 带有 `profile` 类的元素 | 个人资料区块 |
| `.profile > img` | `.profile` 的直属图片 | 调整头像尺寸和形状 |
| `.prose img` | `.prose` 内任意层级的图片 | 调整 Markdown 正文配图 |
| `.frame.columns` | 同时具有这两个类的元素 | 只选中共用页面宽度的双栏容器 |
| `.meta, .back` | 带有任一类的元素 | 多种元素共用一套声明 |
| `nav a.active` | 导航中带 `active` 类的链接 | 高亮当前栏目 |
| `nav a:hover` | 鼠标悬停的导航链接 | 悬停反馈 |
| `a:focus-visible` | 浏览器判断应显示焦点提示的链接 | 保留键盘导航时的焦点轮廓 |
| `a[aria-current="page"]` | 带指定属性和值的链接 | 高亮指向当前页面的链接 |
| `#main` | ID 为 `main` 的元素 | 正文的跳转目标，页面上只用一次 |

注意点号之间有没有空格。`.frame.columns` 选的是同一个元素。`.frame .columns` 选的是 `.frame` 里面的另一个元素。类似地，`.blog-list h2` 只改博客列表里的标题，全站的 `h2` 规则还会作用于其他页面。

### 这个站点常用的类

| 想改什么 | 在 `global.css` 里找什么 |
| --- | --- |
| 链接颜色、正文颜色、页面底色 | `:root` 中的 `--accent`、`--ink`、`--paper` |
| 全站字体、正文行距 | `:root` 中的 `font-family`、`line-height` |
| 内容宽度、两栏间距 | `.frame` 的 `64rem`、`.columns` 的 `gap` |
| 头像大小、圆角 | `.profile > img` 的 `width`、`border-radius` |
| 博客列表标题、文章正文 | `.blog-list h2`、`.prose` |
| 手机端布局和头像尺寸 | 文件末尾的 `@media (max-width: 42rem)` |

| 类名 | 从哪里开始找 | 作用范围 |
| --- | --- | --- |
| `.frame`、`.columns` | `BaseLayout.astro` | `.frame` 控制页面外框宽度，`.columns` 控制正文和侧栏 |
| `.site-header`、`.header-inner`、`.brand` | `Header.astro` | 顶部边线、导航排列、站点名称 |
| `.profile`、`.profile-links` | `Profile.astro` | 左侧资料、头像和联系方式 |
| `.home-section`、`.updates` | `src/pages/index.astro` | 首页动态区块及动态列表 |
| `.entry-list`、`.blog-list` | `BlogsList.astro`、`research.astro` | `.entry-list` 是项目和博客共享的列表样式，`.blog-list` 只作用于博客 |
| `.prose` | 博客详情页、关于页等 | Markdown 渲染出来的正文，包括表格、引用和图片 |
| `.meta` | `PostCard.astro`、项目和文章页等 | 日期、摘要等次要信息 |

### 样式为什么会覆盖

先看元素是否匹配规则，再看当前屏幕宽度是否满足 `@media`。普通规则冲突时，选择器通常越具体越优先，例如 `.blog-list h2` 会覆盖 `h2` 对同一属性的设置。两个同等具体的规则在同一个样式层里发生冲突时，写在后面的属性值生效。其中有些属性还会从父元素继承，例如字体、文字颜色和行距。外边距、边框通常需要在目标元素上设置。

在开发者工具的「样式」面板里，划掉的声明表示它没有生效。切到「计算样式」并搜索 `width`、`color` 等属性，可以看到浏览器实际使用的值和来源。比如头像在宽屏是 `8.25rem`，窄屏时，样式文件末尾的媒体查询给同一个选择器设置了 `4.5rem`。只改宽屏的 `width`，手机上的头像大小仍由媒体查询决定。

### 尺寸、间距和响应式布局

- `rem` 以页面根字号为基准。根字号是 `16px` 时，`1.25rem` 约等于 `20px`。
- `%` 的参照取决于属性。例如 `width: 100%` 会根据包含块的宽度计算。正文图片已有 `max-width: 100%`，可以随正文列缩窄。
- `padding` 是边框内侧的空白，`margin` 是边框外侧的空白，`gap` 是网格或弹性容器中子元素之间的间隔。本站全局使用 `box-sizing: border-box`，设置的宽度包含内边距与边框。
- `.header-inner` 用 Flexbox 排列站点名和导航，`flex-wrap: wrap` 允许空间不足时换行。`.columns` 用 Grid 划出侧栏和正文，`11.5rem minmax(0, 1fr)` 表示左栏固定宽度、右栏使用剩余空间。
- `@media (max-width: 42rem)` 内的规则只在较窄的窗口生效。本站在这里将主布局切换为一列。测试时可以用浏览器的设备模式，也可以直接拖窄窗口。

### Astro 如何给组件加样式

`BaseLayout.astro` 导入了 `global.css`，因此使用统一布局的页面都能用这份样式。站点的公共颜色通过 CSS 自定义属性管理。例如在 `:root` 给 `--accent` 赋值，然后在链接规则里用 `var(--accent)` 取出它。

Astro 也允许在组件里写 `<style>`。默认情况下，这段 CSS 的选择器只匹配该组件模板中写出的元素。适合只在一个组件里使用的小样式，例如下面这个提示组件。示例只用于说明写法，当前仓库里的公共样式仍集中在 `global.css`。 [Astro 组件样式文档](https://docs.astro.build/en/guides/styling/#scoped-styles)

```astro
<p class="project-note">此项目正在整理实验结果。</p>

<style>
  .project-note {
    padding: .75rem 1rem;
    border-left: 3px solid var(--accent);
    background: var(--surface);
  }
</style>
```

Markdown 标题和图片由 `<Content />` 渲染。要给这些元素统一加样式，直接在 `global.css` 里使用 `.prose h2`、`.prose img` 这一类选择器。如果只想改博客详情页，可以在 `src/pages/[...post].astro` 把正文容器的 `class="prose"` 改成 `class="prose post-body"`，再在 `global.css` 写 `.post-body img { display: block; margin-inline: auto; }`，这样只会居中博客正文图片。

`class:list` 是 Astro 根据条件添加类名的写法。当前导航用 `class:list={{ active: section === href }}`，条件成立时才给链接加上 `active` 类。颜色和下划线仍由 CSS 中的 `nav a.active` 定义。这种写法也能把固定类和条件类一起传入，例如 `class:list={['nav-link', { active: section === href }]}`。 [Astro 指令文档](https://docs.astro.build/en/reference/directives-reference/#classlist)

### 动手练习

例如，把站点强调色换成墨绿，把博客列表的标题调大一点。在现有规则里各改一行即可。

```css
:root {
  --accent: #285c4b;
}

.blog-list h2 {
  font-size: 1.2rem;
}
```

保留 `:root` 中其余变量和设置。保存后打开 `/blogs/` 看列表，再点进一篇文章确认正文标题的大小。可以接着试把头像的 `border-radius` 从 `50%` 改成 `.5rem`，并保留 `aspect-ratio: 1` 和 `object-fit: contain`，这样边框会变成圆角方形，照片仍按原比例放在框里。

想改导航文字和顺序，编辑 `src/config/site.ts` 的 `NAV_LINKS`。想移动页面上的区块或改变它们的排列，再编辑对应的页面或组件。

## 发布

发布前运行 `npm run build`，再用 `npm run preview` 检查构建结果。重点看改过的页面、手机端、图片和公式。日常修改写到源文件，`dist/` 由 Astro 构建生成。

改了 `astro.config.mjs` 里的 Markdown 插件（公式分隔符、图表题注、表格容器）之后，第一次构建要加 `--force` 清内容缓存，否则 Astro 会沿用它上次渲染好的 HTML：`npm run build -- --force`。只改文章正文或样式不需要。

例如，只改了全站样式时，可以这样发布。

```sh
git status --short
git add src/styles/global.css
git diff --cached
git commit -m "更新网站样式"
git push origin master
```

如果还改了文章或图片，提交前用 `git add` 加上对应文件。推送到 `master` 后，GitHub Actions 会构建并发布到原域名。等部署成功后，再打开线上页面确认效果。 [GitHub Actions](https://github.com/Hejie-Wang/Hejie-Wang.github.io/actions)

### 遇到问题时

| 现象 | 先检查 |
| --- | --- |
| 新文章没有出现在列表 | 文件是否放在 `src/content/blogs/`，文件头是否有两个 `---`、有效日期和唯一网址 |
| 图片不显示 | 文件是否在 `public/`，链接是否去掉了 `public`，文件名大小写是否一致 |
| 公式显示成源码 | 是否用了正确的美元符号，公式是否被放进代码块 |
| 本地正常，线上还没更新 | 提交是否推到 `master`，Actions 部署是否成功，浏览器是否还在使用缓存 |
