# 王赫杰的个人学术主页

[访问站点](https://hejie-wang.github.io/)。本站使用 al-folio v1.2 和 Jekyll，收录个人简介、教育经历、研究项目及博客笔记。

## 本地预览

在仓库根目录使用 Ruby 3.3 和 Bundler 4 运行以下命令。

```sh
bundle install
bundle exec jekyll serve
```

打开 [本地站点](http://localhost:4000/)。用 `bundle exec jekyll build` 生成静态文件，输出位于 `_site/`。

## 更新内容

- `_pages/about.md` 和 `_pages/cv.md` 分别维护简介和教育经历。
- `_data/updates.yml` 维护首页动态，日期使用 `YYYY-MM`。
- `_data/research.yml` 维护研究项目及其资源链接，由 `_pages/projects.md` 渲染。
- `_projects/<项目 ID>.md` 维护项目介绍，文件名对应 `_data/research.yml` 中的 `id`。
- `_data/socials.yml` 维护联系链接。
- `_posts/` 存放博客，文件名使用 `YYYY-MM-DD-标题.md`。既有文章的 `permalink` 保留了原 Hexo 网址。
- `_bibliography/papers.bib` 预留给已公开的论文。

### 维护项目介绍和链接

新增项目时，在 `_data/research.yml` 添加唯一的 `id`，并在 `_projects/` 创建同名 Markdown 文件。介绍文件的 front matter 使用 `layout: project-detail` 并填写 `title`，页面地址为 `/projects/<项目 ID>/`。

在该项目的 `links` 列表中填写按钮文字 `label` 和链接 `url`。站内页面与博客使用以 `/` 开头的路径，论文官网与 GitHub 仓库使用完整网址。

```yaml
  links:
    - label: 论文页面
      url: /publications/project-name/
    - label: 论文 PDF
      url: /assets/files/projects/project-name/paper.pdf
    - label: 报告 PPTX
      url: /assets/files/projects/project-name/slides.pptx
    - label: 阅读技术笔记
      url: /2026/10/31/一种混合量子经典可扩展的JSP求解框架/
    - label: GitHub 仓库
      url: https://github.com/Hejie-Wang/project-name
```

添加 PDF 或 PPTX 时，将文件放到链接对应的仓库目录。链接按填写顺序在项目列表和介绍页展示。

### 维护博客

文章 front matter 使用 `layout: post`，填写 `title`、`date`、`description`，按需要添加 `categories` 和 `tags`。有封面时，将图片放入 `assets/img/blog/covers/`，并在 `cover` 中填写站内路径。用 `featured: true` 标记精选文章，未指定时博客首页选用最新的有封面文章。

## 发布

GitHub Pages 的构建来源使用 GitHub Actions。推送到 `master` 后，[部署工作流](.github/workflows/deploy.yml) 会生成生产站点并发布，可在 [Actions](https://github.com/Hejie-Wang/Hejie-Wang.github.io/actions) 查看结果。

上游 al-folio 模板的 MIT 许可证见 [LICENSE.al-folio](LICENSE.al-folio)。
