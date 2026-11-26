---
layout: page
title: 研究项目
permalink: /projects/
nav: true
nav_order: 1
---

{% assign ordered_projects = site.data.research | sort: 'dates' | reverse %}
{% for project in ordered_projects %}
<section id="{{ project.id }}" class="academic-project">
  <h2><a class="academic-project-title-link" href="{{ project.id | prepend: '/projects/' | append: '/' | relative_url }}">{{ project.title | escape }} <span aria-hidden="true">→</span></a></h2>
  <p class="academic-project-meta">{{ project.dates }} · {{ project.role }}</p>
  <p>{{ project.summary }}</p>
  {% include project-links.liquid links=project.links %}
</section>
{% endfor %}
