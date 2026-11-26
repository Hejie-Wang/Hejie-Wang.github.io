---
layout: default
permalink: /blog/
title: 博客
nav: true
nav_order: 3
pagination:
  enabled: true
  collection: posts
  permalink: /page/:num/
  per_page: 10
  sort_field: date
  sort_reverse: true
---
<div class="blog-index" data-blog-index>
  <header class="blog-index-heading">
    <h1>{{ site.blog_name }}</h1>
    <p>{{ site.blog_description }}</p>
  </header>

  {% if paginator.page == 1 %}
    {% assign featured = site.posts | where: 'featured', true | first %}
    {% unless featured %}
      {% assign featured = site.posts | where_exp: 'post', 'post.cover != nil' | first %}
    {% endunless %}
    {% if featured %}
      <section class="blog-feature" aria-labelledby="blog-feature-title">
        {% if featured.cover %}
          <a class="blog-feature-image" href="{{ featured.url | relative_url }}" tabindex="-1" aria-hidden="true">
            <img src="{{ featured.cover | relative_url }}" alt="" fetchpriority="high">
          </a>
        {% endif %}
        <div class="blog-feature-content">
          <p class="blog-meta">精选文章 · <time datetime="{{ featured.date | date: '%F' }}">{{ featured.date | date: '%F' }}</time></p>
          <h2 id="blog-feature-title"><a href="{{ featured.url | relative_url }}">{{ featured.title | escape }}</a></h2>
          {% if featured.description %}<p class="blog-feature-summary">{{ featured.description | strip_html | truncate: 116 | escape }}</p>{% endif %}
          <a class="blog-action" href="{{ featured.url | relative_url }}">阅读全文 <span aria-hidden="true">→</span></a>
        </div>
      </section>
    {% endif %}
  {% endif %}

  <form id="blog-filters" class="blog-filters" data-blog-filters hidden role="search" aria-label="筛选博客文章">
    <label class="blog-search">
      <span>搜索</span>
      <input type="search" name="q" placeholder="标题、摘要或关键词">
    </label>
    <label>
      <span>分类</span>
      <select name="category">
        <option value="">所有分类</option>
        {% assign categories = site.categories %}
        {% for category in categories %}<option>{{ category[0] | escape }}</option>{% endfor %}
      </select>
    </label>
    <label>
      <span>标签</span>
      <select name="tag">
        <option value="">所有标签</option>
        {% assign tags = site.tags %}
        {% for tag in tags %}<option>{{ tag[0] | escape }}</option>{% endfor %}
      </select>
    </label>
    <label>
      <span>归档时间</span>
      <select name="period">
        <option value="">全部时间</option>
        {% assign years = site.posts | group_by_exp: 'post', "post.date | date: '%Y'" %}
        <optgroup label="按年">
          {% for year in years %}<option value="{{ year.name }}">{{ year.name }} 年</option>{% endfor %}
        </optgroup>
        {% assign months = site.posts | group_by_exp: 'post', "post.date | date: '%Y-%m'" %}
        <optgroup label="按月">
          {% for month in months %}<option>{{ month.name }}</option>{% endfor %}
        </optgroup>
      </select>
    </label>
  </form>

  <div class="blog-columns">
    <section class="blog-main" id="blog-posts" aria-labelledby="blog-posts-title">
      <div class="blog-feed-heading">
        <h2 id="blog-posts-title">全部文章</h2>
        <p data-blog-count role="status">{{ site.posts.size }} 篇</p>
      </div>
      <div class="blog-grid">
        {% assign visible_posts = paginator.posts | map: 'url' %}
        {% for post in site.posts %}
          <article class="blog-card{% unless post.cover %} blog-card-text{% endunless %}"
                   data-blog-card data-categories="{{ post.categories | jsonify | escape }}" data-tags="{{ post.tags | jsonify | escape }}"
                   data-date="{{ post.date | date: '%F' }}" {% unless visible_posts contains post.url %}hidden data-off-page{% endunless %}>
            {% if post.cover %}
              <a href="{{ post.url | relative_url }}" class="blog-card-image" tabindex="-1" aria-hidden="true">
                <img src="{{ post.cover | relative_url }}" alt="" loading="lazy">
              </a>
            {% endif %}
            <div class="blog-card-content">
              <p class="blog-meta"><time datetime="{{ post.date | date: '%F' }}">{{ post.date | date: '%F' }}</time>
                {% if post.categories.first %}<span>· {{ post.categories.first | escape }}</span>{% endif %}
              </p>
              <h3><a href="{{ post.url | relative_url }}">{{ post.title | escape }}</a></h3>
              {% if post.description %}<p class="blog-card-summary">{{ post.description | strip_html | escape }}</p>{% endif %}
            </div>
          </article>
        {% endfor %}
      </div>
      <p class="blog-empty" data-blog-empty hidden>没有符合条件的文章。<button type="button" data-blog-clear>清除筛选</button></p>
      {% if paginator.total_pages > 1 %}
        <nav class="blog-pagination" data-blog-pagination aria-label="博客分页">
          {% if paginator.previous_page %}<a href="{{ paginator.previous_page_path | relative_url }}">← 上一页</a>{% endif %}
          <span>第 {{ paginator.page }} / {{ paginator.total_pages }} 页</span>
          {% if paginator.next_page %}<a href="{{ paginator.next_page_path | relative_url }}">下一页 →</a>{% endif %}
        </nav>
      {% endif %}
    </section>
    {% include blog-sidebar.liquid %}
  </div>
</div>
<script defer src="{{ '/assets/js/blog.js' | relative_url | bust_file_cache }}"></script>
