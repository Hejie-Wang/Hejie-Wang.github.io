# 王赫杰的个人学术主页

[访问主页](https://hejie-wang.github.io/) · [Astro 学术主页参考模板](https://github.com/rubzip/academic-portfolio-astro)

本站使用 Astro 静态构建。桌面端采用个人资料侧栏和正文双栏布局，手机端使用单栏。页面内容由 Markdown 和 YAML 文件头维护。

## 本地预览

使用 Node.js 24，在仓库根目录运行。

```sh
npm ci
npm run dev
```

打开 [本地预览](http://localhost:4321/)。运行 `npm run build` 生成 `dist/`，再运行 `npm run preview` 可检查生产构建。

## 维护内容

| 位置 | 内容 |
| --- | --- |
| `src/content/bio.md` | 个人简介、头像、院校和近期动态 |
| `src/content/about.md` | 教育、访学、实习和奖项 |
| `src/content/projects/` | 项目简介、排序和资源链接 |
| `src/content/notes/` | 技术笔记及文章元数据 |
| `src/pages/` | 首页、研究、笔记和关于页等路由 |
| `src/components/` | 导航、页脚、文章摘要等公共组件 |
| `src/styles/global.css` | 全站样式 |
| `src/config/site.ts` | 网站名称、联系方式和主导航 |
| `public/assets/` | 照片、博客配图和现有附件 |

如有公开版简历，可将 PDF 放在 `public/files/cv.pdf`，然后在 `src/content/about.md` 添加指向 `/files/cv.pdf` 的链接。

新增博客时，参考现有文章填写 `title`、`date` 和唯一的 `permalink`。日期使用 `YYYY-MM-DD`，网址以斜杠开头和结尾。站内图片和附件使用 `/assets/` 开头的链接。行内公式使用单个美元符号，独立公式块使用一对双美元符号。

## 发布

推送到 `master` 后，GitHub Actions 会安装依赖、构建 Astro 并将 `dist/` 发布到原 GitHub Pages 域名。发布状态可在 [GitHub Actions](https://github.com/Hejie-Wang/Hejie-Wang.github.io/actions) 查看。
