# 王赫杰的个人学术主页

站点使用 al-folio v1.2 和 Jekyll，通过 GitHub Actions 部署到 GitHub Pages。

## 本地预览

安装 Ruby 3.3 与 Bundler 4 后运行：

```sh
bundle install
bundle exec jekyll serve
```

访问 http://localhost:4000/。生产环境构建使用 `JEKYLL_ENV=production bundle exec jekyll build`，输出位于 `_site/`。

## 更新内容

- `_pages/about.md`、`_pages/projects.md`、`_pages/cv.md` 分别维护简介、研究项目和履历。
- `_data/socials.yml` 维护联系链接。
- `_posts/` 存放博客，图片和附件位于 `assets/img/blog/`。现有文章通过各自的 `permalink` 保留原来的 Hexo URL。
- `_bibliography/papers.bib` 预留给已公开的论文。

GitHub Pages 的构建来源使用 GitHub Actions。推送到 `master` 后，`.github/workflows/deploy.yml` 负责构建和发布。

上游 al-folio 模板的 MIT 许可证见 LICENSE.al-folio。
