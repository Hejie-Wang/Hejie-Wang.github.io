(() => {
  const index = document.querySelector("[data-blog-index]");
  if (index) {
    const form = index.querySelector("[data-blog-filters]");
    const count = index.querySelector("[data-blog-count]");
    const empty = index.querySelector("[data-blog-empty]");
    const pagination = index.querySelector("[data-blog-pagination]");
    const fields = ["q", "category", "tag", "period"];
    const cards = Array.from(index.querySelectorAll("[data-blog-card]"), (element) => {
      const categories = JSON.parse(element.dataset.categories) || [];
      const tags = JSON.parse(element.dataset.tags) || [];
      return {
        element, categories, tags, date: element.dataset.date,
        text: [element.textContent, ...categories, ...tags].join(" ").toLocaleLowerCase(),
      };
    });

    const render = () => {
      const query = form.elements.q.value.trim().toLocaleLowerCase();
      const category = form.elements.category.value;
      const tag = form.elements.tag.value;
      const period = form.elements.period.value;
      const filtered = Boolean(query || category || tag || period);
      const terms = query.split(/\s+/).filter(Boolean);
      let visible = 0;
      for (const card of cards) {
        const matching = terms.every((term) => card.text.includes(term))
          && (!category || card.categories.includes(category))
          && (!tag || card.tags.includes(tag))
          && (!period || card.date.startsWith(period));
        card.element.hidden = filtered ? !matching : card.element.hasAttribute("data-off-page");
        if (!card.element.hidden) visible += 1;
      }
      count.textContent = filtered ? `找到 ${visible} / ${cards.length} 篇` : `共 ${cards.length} 篇`;
      empty.hidden = visible !== 0;
      if (pagination) pagination.hidden = filtered;
    };

    const fromLocation = () => {
      const params = new URLSearchParams(window.location.search);
      for (const name of fields) form.elements[name].value = params.get(name) || "";
      render();
    };

    const update = () => {
      const url = new URL(window.location.href);
      for (const name of fields) {
        const value = form.elements[name].value.trim();
        if (value) url.searchParams.set(name, value);
        else url.searchParams.delete(name);
      }
      window.history.replaceState(null, "", url);
      render();
    };

    form.addEventListener("input", update);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      update();
    });
    empty.querySelector("[data-blog-clear]").addEventListener("click", () => {
      form.reset();
      update();
      form.elements.q.focus();
    });
    window.addEventListener("popstate", fromLocation);
    form.hidden = false;
    fromLocation();
  }

  const copy = document.querySelector("[data-copy-post]");
  if (copy && navigator.clipboard) {
    const status = document.querySelector("[data-copy-status]");
    copy.hidden = false;
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(copy.dataset.copyPost);
        status.textContent = "链接已复制";
      } catch {
        status.textContent = "无法复制，可使用文章永久链接。";
      }
    });

    // Hexo archived some code as tables rather than <pre><code>.
    document.querySelectorAll(".blog-article figure.highlight td.code pre").forEach((code) => {
      const figure = code.closest("figure");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "blog-legacy-copy";
      button.textContent = "复制";
      button.setAttribute("aria-label", "复制代码");
      button.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(code.innerText.trimEnd());
          button.textContent = "已复制";
        } catch {
          button.textContent = "复制失败";
        }
        window.setTimeout(() => { button.textContent = "复制"; }, 2000);
      });
      figure.prepend(button);
    });
  }

  const toc = document.querySelector("[data-blog-toc]");
  if (toc) {
    if (window.matchMedia('(max-width: 760px)').matches) toc.closest('details').open = false;
    const entries = Array.from(toc.querySelectorAll('a[href^="#"]'), (link) => ({
      link, heading: document.getElementById(decodeURIComponent(link.hash.slice(1))),
    })).filter(({ heading }) => heading);
    let active;
    let scheduled = false;
    const updateHeading = () => {
      scheduled = false;
      const found = entries.findLast(({ heading }) => heading.getBoundingClientRect().top <= 100);
      if (active === found) return;
      active?.link.removeAttribute("aria-current");
      found?.link.setAttribute("aria-current", "location");
      active = found;
    };
    window.addEventListener("scroll", () => {
      if (!scheduled) {
        scheduled = true;
        window.requestAnimationFrame(updateHeading);
      }
    }, { passive: true });
    updateHeading();
  }
})();
