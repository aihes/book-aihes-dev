import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, CATEGORY_MAP, SITE } from '../src/categories.mjs';
import { loadAndValidateBooks } from './validate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const ASSETS_SRC = path.join(ROOT, 'src', 'assets');

const CN_NUMS = ['一', '二', '三', '四', '五', '六'];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeOut(relPath, content) {
  const full = path.join(DIST, relPath);
  ensureDir(path.dirname(full));
  fs.writeFileSync(full, content, 'utf8');
}

function shortTocTitle(title) {
  const clean = String(title || '').trim();
  const splitIdx = clean.search(/[：:]/);
  if (splitIdx > 0 && splitIdx <= 14) {
    return clean.slice(0, splitIdx);
  }
  return clean.length > 16 ? `${clean.slice(0, 15)}…` : clean;
}

const ICON_MOON = `<svg class="icon-svg" data-icon-moon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
const ICON_SUN = `<svg class="icon-svg" data-icon-sun style="display:none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
const ICON_SHUFFLE = `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>`;
const ICON_SEARCH = `<svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;

function renderThemeButton() {
  return `<button type="button" class="theme-toggle" data-theme-toggle aria-label="切换亮暗阅读模式">
  ${ICON_MOON}${ICON_SUN}<span data-theme-label>夜读</span>
</button>`;
}

function renderHead({ title, description, canonicalPath, ogImage }) {
  const canonicalUrl = `${SITE.domain}${canonicalPath}`;
  const ogImgMeta = ogImage
    ? `\n  <meta property="og:image" content="${escapeHtml(ogImage)}">\n  <meta name="twitter:card" content="summary_large_image">`
    : '';
  return `<!DOCTYPE html>
<html lang="zh-CN" data-theme="light" data-font="normal">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">${ogImgMeta}
  <link rel="stylesheet" href="/assets/style.css">
  <script>
    (function () {
      try {
        var t = localStorage.getItem('book_aihes_theme');
        if (t !== 'dark' && t !== 'light') {
          t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        }
        document.documentElement.setAttribute('data-theme', t);
        var f = localStorage.getItem('book_aihes_font');
        if (f === 'large') document.documentElement.setAttribute('data-font', 'large');
      } catch (e) {}
    })();
  </script>
  <script defer src="${escapeHtml(SITE.analyticsSrc)}"></script>
</head>`;
}

function renderFooter(books, containerClass = 'container') {
  const latestDate = books[0]?.date || '';
  return `<footer class="site-footer">
  <div class="${containerClass} footer-inner">
    <div>
      <strong>${escapeHtml(SITE.title)} · book.aihes.dev</strong>
      <span> — 远离算法信息流与 AI 噪音，每日精读一本跨学科真书（共收录 ${books.length} 本 · 更新至 ${escapeHtml(latestDate)}）</span>
    </div>
    <nav class="footer-links" aria-label="站点数据与源码">
      <a href="/api/books.json">目录 API</a>
      <a href="/sitemap.xml">Sitemap</a>
      <a href="${escapeHtml(SITE.repo)}" target="_blank" rel="noopener noreferrer">GitHub 仓库</a>
    </nav>
  </div>
</footer>`;
}

function renderCatalogScript(books) {
  const minimal = books.map((b) => ({
    slug: b.slug,
    title: b.title,
    category: b.category,
    url: `/books/${b.slug}/`,
  }));
  return `<script id="book-catalog-data" type="application/json">${safeJsonForScript(minimal)}</script>
<script defer src="/assets/app.js"></script>`;
}

function renderBookCard(book) {
  const cat = CATEGORY_MAP[book.category];
  const coverAlt = book.coverAlt || `《${book.title}》主题纸感插画`;
  const searchBlob = [
    book.title,
    book.subtitle,
    book.originalTitle || '',
    book.author,
    cat.name,
    ...(book.tags || []),
    book.oneLiner,
    book.whyBreakBubble,
  ].join(' ');

  return `<a class="book-card" href="/books/${escapeHtml(book.slug)}/" data-book-card data-slug="${escapeHtml(book.slug)}" data-cat="${escapeHtml(book.category)}" data-search="${escapeHtml(searchBlob)}">
  <div class="card-cover">
    <img class="card-cover-img" src="${escapeHtml(book.coverImage)}" alt="${escapeHtml(coverAlt)}" loading="lazy" decoding="async" width="1600" height="900">
    <span class="card-cover-seal" aria-hidden="true">${escapeHtml(cat.seal)}</span>
  </div>
  <div class="card-body">
    <div class="card-top">
      <span class="cat-pill" data-cat="${escapeHtml(book.category)}"><span class="cat-dot"></span>${escapeHtml(cat.name)}</span>
      <div class="card-date-status">
        <span class="card-date">${escapeHtml(book.date)}</span>
        <span data-status-slot style="display:inline-flex;gap:5px;"></span>
      </div>
    </div>
    <h3 class="card-title">《${escapeHtml(book.title)}》</h3>
    <p class="card-author">${escapeHtml(book.author)} · ${escapeHtml(book.publishYear)} · 约 ${book.readMinutes} 分钟精读</p>
    <p class="card-oneliner">${escapeHtml(book.oneLiner)}</p>
    <div class="card-footer">
      <div class="tag-list">
        ${book.tags.slice(0, 3).map((t) => `<span class="tag-chip">#${escapeHtml(t)}</span>`).join('')}
      </div>
      <span class="card-cta">开始精读 →</span>
    </div>
  </div>
</a>`;
}

function renderHomepage(books) {
  const hero = books[0];
  const heroCat = CATEGORY_MAP[hero.category];
  const heroAlt = hero.coverAlt || `《${hero.title}》主题纸感插画`;

  const countByCat = Object.fromEntries(CATEGORIES.map((c) => [c.id, 0]));
  for (const b of books) {
    countByCat[b.category] = (countByCat[b.category] || 0) + 1;
  }

  return `${renderHead({
    title: `${SITE.title} — ${SITE.subtitle}`,
    description: '每天跳出 AI 信息茧房，跨学科精读一本经得起时间检验的真书。覆盖历史制度、经济社会、心理认知、人物传记、自然科学、文学科幻、哲学逻辑与艺术设计八大非 AI 领域。',
    canonicalPath: '/',
    ogImage: hero.coverImage,
  })}
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="/">
        <span class="brand-seal" aria-hidden="true">书</span>
        <span class="brand-text">
          <span class="brand-name">${escapeHtml(SITE.title)}</span>
          <span class="brand-sub">${escapeHtml(SITE.subtitle)}</span>
        </span>
      </a>
      <div class="header-actions">
        ${renderThemeButton()}
      </div>
    </div>
  </header>

  <main>
    <section class="hero-section" aria-label="今日破壁推荐">
      <div class="container">
        <div class="hero-card" data-cat="${escapeHtml(hero.category)}">
          <div class="hero-content">
            <div class="hero-eyebrow">
              <span class="hero-seal" aria-hidden="true">${escapeHtml(heroCat.seal)}</span>
              <span class="issue-tag">今日破壁推荐 · ${escapeHtml(hero.date)}</span>
              <span class="cat-pill" data-cat="${escapeHtml(hero.category)}"><span class="cat-dot"></span>${escapeHtml(heroCat.name)}</span>
            </div>
            <h1 class="hero-title">《${escapeHtml(hero.title)}》</h1>
            <p class="hero-subtitle">${escapeHtml(hero.subtitle)}</p>
            <div class="hero-meta">
              <span><strong>${escapeHtml(hero.author)}</strong> 著</span>
              <span>·</span>
              <span>${escapeHtml(hero.publishYear)} 年初版</span>
              <span>·</span>
              <span>约 ${hero.readMinutes} 分钟深度精读</span>
            </div>
            <div class="hero-insight">
              <span class="hero-insight-label">为什么它能打破你的信息茧房</span>
              <p>${escapeHtml(hero.oneLiner)}</p>
            </div>
            <div class="hero-actions">
              <a class="btn-primary" href="/books/${escapeHtml(hero.slug)}/">开始今日精读 →</a>
              <button type="button" class="btn-secondary" data-random-jump data-exclude-category="${escapeHtml(hero.category)}" data-exclude-slug="${escapeHtml(hero.slug)}">
                ${ICON_SHUFFLE}<span>换一个陌生方向</span>
              </button>
            </div>
          </div>

          <div class="hero-visual">
            <a class="hero-cover-link" href="/books/${escapeHtml(hero.slug)}/" aria-label="阅读《${escapeHtml(hero.title)}》精读">
              <figure class="hero-cover-figure">
                <div class="hero-cover-frame">
                  <img class="hero-cover-img" src="${escapeHtml(hero.coverImage)}" alt="${escapeHtml(heroAlt)}" width="1600" height="900" fetchpriority="high" decoding="async">
                </div>
                ${hero.coverCaption ? `<figcaption class="hero-cover-caption">${escapeHtml(hero.coverCaption)}</figcaption>` : ''}
              </figure>
            </a>
          </div>
        </div>
      </div>
    </section>

    <section class="shelf-section" aria-label="跨学科馆藏书目">
      <div class="container">
        <div class="shelf-header">
          <h2 class="shelf-heading">跨学科馆藏书架</h2>
          <div class="shelf-stats" id="shelf-stats">共收录 ${books.length} 本非 AI 精读好书</div>
        </div>

        <div class="filter-toolbar">
          <div class="cat-filter-row" role="group" aria-label="按学科方向筛选">
            <button type="button" class="filter-pill is-active" data-filter-cat="all" aria-pressed="true">
              全部 <span class="pill-count">${books.length}</span>
            </button>
            ${CATEGORIES.map(
              (c) => `<button type="button" class="filter-pill" data-filter-cat="${escapeHtml(c.id)}" data-cat="${escapeHtml(c.id)}" aria-pressed="false">
              <span class="cat-dot" style="background:var(--cat-color)"></span>${escapeHtml(c.name)} <span class="pill-count">${countByCat[c.id]}</span>
            </button>`
            ).join('\n            ')}
            <button type="button" class="filter-pill unread-pill" data-filter-unread aria-pressed="false">
              仅看未读 <span class="pill-count" id="unread-count">${books.length}</span>
            </button>
          </div>

          <div class="search-action-row">
            <div class="search-box">
              ${ICON_SEARCH}
              <input id="book-search" type="search" placeholder="搜索书名、作者、标签或核心破壁观点…" autocomplete="off" aria-label="搜索馆藏书籍">
              <button type="button" id="book-search-clear" class="search-clear" aria-label="清空搜索">✕</button>
            </div>
            <button type="button" class="random-cross-btn" data-random-jump data-exclude-category="${escapeHtml(hero.category)}" data-exclude-slug="${escapeHtml(hero.slug)}">
              ${ICON_SHUFFLE}<span>随机抽一本不同领域的书</span>
            </button>
          </div>
        </div>

        <div class="book-grid" id="book-grid">
          ${books.map(renderBookCard).join('\n          ')}
        </div>

        <div class="empty-state" id="empty-state" hidden>
          <p>当前筛选条件下没有找到匹配的馆藏书目。</p>
          <button type="button" class="btn-secondary" id="reset-filters">重置全部筛选条件</button>
        </div>
      </div>
    </section>
  </main>

  ${renderFooter(books, 'container')}
  ${renderCatalogScript(books)}
</body>
</html>
`;
}

function pickCrossCategoryBooks(currentBook, allBooks) {
  const currentIndex = allBooks.findIndex((b) => b.slug === currentBook.slug);
  const rotated = [
    ...allBooks.slice(currentIndex + 1),
    ...allBooks.slice(0, currentIndex),
  ];

  const picked = [];
  const usedCategories = new Set([currentBook.category]);

  for (const candidate of rotated) {
    if (!usedCategories.has(candidate.category)) {
      picked.push(candidate);
      usedCategories.add(candidate.category);
      if (picked.length === 2) break;
    }
  }
  if (picked.length < 2) {
    for (const candidate of rotated) {
      if (candidate.slug !== currentBook.slug && !picked.includes(candidate)) {
        picked.push(candidate);
        if (picked.length === 2) break;
      }
    }
  }
  return picked;
}

function renderTocLinks(book) {
  const chapterSubItems = book.coreChapters
    .map(
      (ch, idx) => `<li>
                <a class="toc-sublink" href="#chapter-${idx + 1}" data-toc-link="chapter-${idx + 1}">
                  <span class="toc-subnum">${CN_NUMS[idx] || idx + 1}</span>
                  <span>${escapeHtml(shortTocTitle(ch.title))}</span>
                </a>
              </li>`
    )
    .join('\n              ');

  return `<ol class="toc-list">
            <li><a class="toc-link" href="#why" data-toc-link="why"><span class="toc-num">01</span><span>破壁视角</span></a></li>
            <li><a class="toc-link" href="#context" data-toc-link="context"><span class="toc-num">02</span><span>作者坐标</span></a></li>
            <li>
              <a class="toc-link" href="#chapters" data-toc-link="chapters"><span class="toc-num">03</span><span>核心拆解</span></a>
              <ol class="toc-sublist">
              ${chapterSubItems}
              </ol>
            </li>
            <li><a class="toc-link" href="#excerpts" data-toc-link="excerpts"><span class="toc-num">04</span><span>原著摘录</span></a></li>
            <li><a class="toc-link" href="#reflections" data-toc-link="reflections"><span class="toc-num">05</span><span>反常识思考</span></a></li>
            <li><a class="toc-link" href="#guide" data-toc-link="guide"><span class="toc-num">06</span><span>延伸阅读</span></a></li>
          </ol>`;
}

function renderInlineVisualFigure(vis, bookTitle) {
  const src = vis.url || vis.src;
  const alt = vis.alt || `《${bookTitle}》核心拆解插画`;
  return `<figure class="inline-visual-figure">
              <div class="inline-visual-frame">
                <img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" width="1600" height="900">
              </div>
              ${vis.caption ? `<figcaption class="inline-visual-caption">${escapeHtml(vis.caption)}</figcaption>` : ''}
            </figure>`;
}

function renderChaptersWithVisuals(book) {
  const rawVisuals = Array.isArray(book.visuals)
    ? book.visuals
    : Array.isArray(book.inlineImages)
      ? book.inlineImages
      : [];

  const visualsBySlot = new Map();
  rawVisuals.forEach((vis, i) => {
    const slot = Number.isInteger(vis.afterChapter)
      ? Math.min(book.coreChapters.length, Math.max(1, vis.afterChapter))
      : Math.min(book.coreChapters.length, i * 2 + 2);
    if (!visualsBySlot.has(slot)) visualsBySlot.set(slot, []);
    visualsBySlot.get(slot).push(vis);
  });

  return book.coreChapters
    .map((ch, idx) => {
      const slot = idx + 1;
      const cardHtml = `<div class="chapter-card" id="chapter-${slot}">
              <div class="chapter-index">核心脉络 ${CN_NUMS[idx] || slot}</div>
              <h3 class="chapter-title">${escapeHtml(ch.title)}</h3>
              <p class="chapter-summary">${escapeHtml(ch.summary)}</p>
              <p class="chapter-detail">${escapeHtml(ch.caseDetail)}</p>
              <div class="chapter-takeaway"><strong>现实迁移：</strong>${escapeHtml(ch.takeaway)}</div>
            </div>`;
      const extraVisuals = (visualsBySlot.get(slot) || [])
        .map((v) => renderInlineVisualFigure(v, book.title))
        .join('\n            ');
      return extraVisuals ? `${cardHtml}\n            ${extraVisuals}` : cardHtml;
    })
    .join('\n            ');
}

function renderBookPage(book, allBooks) {
  const cat = CATEGORY_MAP[book.category];
  const showOrig = book.originalTitle && book.originalTitle !== book.title;
  const crossPicks = pickCrossCategoryBooks(book, allBooks);
  const coverAlt = book.coverAlt || `《${book.title}》主题纸感插画`;

  const doubanUrl = `https://search.douban.com/book/subject_search?search_text=${encodeURIComponent(book.readingGuide.doubanQuery)}`;
  const wereadUrl = `https://weread.qq.com/web/search/books?keyword=${encodeURIComponent(book.readingGuide.wereadQuery)}`;
  const tocMarkup = renderTocLinks(book);

  return `${renderHead({
    title: `《${book.title}》深度精读 — ${SITE.title}`,
    description: `${book.author}（${book.publishYear}）· ${book.oneLiner}`,
    canonicalPath: `/books/${book.slug}/`,
    ogImage: book.coverImage,
  })}
<body data-cat="${escapeHtml(book.category)}">
  <div class="reading-progress" aria-hidden="true">
    <div class="reading-progress-bar" id="reading-progress-bar"></div>
  </div>

  <header class="site-header">
    <div class="reading-shell header-inner">
      <a class="back-link" href="/">← 返回书库</a>
      <div class="header-actions">
        <button type="button" class="tool-btn is-font" data-font-toggle aria-pressed="false" aria-label="切换阅读字号">
          <span>A</span><span data-font-label class="btn-label-mobile-hide">标准</span>
        </button>
        <button type="button" class="tool-btn is-read" data-toggle-read aria-pressed="false">
          <span aria-hidden="true">✓</span><span data-label>标记已读</span>
        </button>
        <button type="button" class="tool-btn is-want" data-toggle-want aria-pressed="false">
          <span aria-hidden="true">★</span><span data-label class="btn-label-mobile-hide">想读原著</span>
        </button>
        ${renderThemeButton()}
      </div>
    </div>
  </header>

  <main class="article-wrap">
    <div class="reading-shell">
      <div class="reading-layout">
        <aside class="reading-sidebar" aria-label="精读导航与书籍信息">
          <div class="sidebar-meta-card">
            <div class="sidebar-meta-top">
              <span class="book-seal" aria-hidden="true">${escapeHtml(cat.seal)}</span>
              <span class="cat-pill" data-cat="${escapeHtml(book.category)}"><span class="cat-dot"></span>${escapeHtml(cat.name)}</span>
            </div>
            <div class="sidebar-book-title">《${escapeHtml(book.title)}》</div>
            <dl class="sidebar-meta-list">
              <div><dt>作者</dt><dd>${escapeHtml(book.author)}</dd></div>
              <div><dt>初版</dt><dd>${escapeHtml(book.publishYear)} 年</dd></div>
              <div><dt>精读</dt><dd>约 ${book.readMinutes} 分钟</dd></div>
              <div><dt>收录</dt><dd>${escapeHtml(book.date)}</dd></div>
            </dl>
          </div>

          <nav class="sidebar-toc" aria-label="章节目录">
            <div class="sidebar-toc-heading">章节目录</div>
            ${tocMarkup}
          </nav>
        </aside>

        <article class="reading-main" data-book-slug="${escapeHtml(book.slug)}">
          <header class="article-header">
            <div class="article-eyebrow">
              <span class="cat-pill" data-cat="${escapeHtml(book.category)}"><span class="cat-dot"></span>${escapeHtml(cat.name)}</span>
              <span>收录于 ${escapeHtml(book.date)}</span>
              <span>·</span>
              <span>约 ${book.readMinutes} 分钟深度精读</span>
            </div>
            <h1 class="article-title">《${escapeHtml(book.title)}》</h1>
            <p class="article-subtitle">${escapeHtml(book.subtitle)}</p>
            <div class="article-byline">
              <span><strong>${escapeHtml(book.author)}</strong> 著 · ${escapeHtml(book.publishYear)} 年</span>
              ${showOrig ? `<span class="article-orig">${escapeHtml(book.originalTitle)}</span>` : ''}
            </div>
            <div class="tag-list">
              ${book.tags.map((t) => `<span class="tag-chip">#${escapeHtml(t)}</span>`).join('')}
            </div>
            <div class="article-oneliner">${escapeHtml(book.oneLiner)}</div>
          </header>

          <figure class="article-cover-figure">
            <div class="article-cover-frame">
              <img class="article-cover-img" src="${escapeHtml(book.coverImage)}" alt="${escapeHtml(coverAlt)}" width="1600" height="900" fetchpriority="high" decoding="async">
            </div>
            ${book.coverCaption ? `<figcaption class="article-cover-caption">${escapeHtml(book.coverCaption)}</figcaption>` : ''}
          </figure>

          <details class="mobile-toc" id="mobile-toc">
            <summary>章节目录 · 快速跳转</summary>
            <nav class="mobile-toc-nav" aria-label="移动端章节目录">
              ${tocMarkup}
            </nav>
          </details>

          <div class="reading-body">
            <section class="reading-section" id="why">
              <h2 class="section-heading"><span class="section-num">01</span>为什么跳出 AI 茧房要读它</h2>
              <div class="bubble-box">
                <p>${escapeHtml(book.whyBreakBubble)}</p>
              </div>
            </section>

            <section class="reading-section" id="context">
              <h2 class="section-heading"><span class="section-num">02</span>作者与成书坐标</h2>
              <p>${escapeHtml(book.authorAndContext)}</p>
            </section>

            <section class="reading-section" id="chapters">
              <h2 class="section-heading"><span class="section-num">03</span>核心思想与真实案例拆解</h2>
              <div class="chapter-list">
                ${renderChaptersWithVisuals(book)}
              </div>
            </section>

            <section class="reading-section" id="excerpts">
              <h2 class="section-heading"><span class="section-num">04</span>原著精华摘录与批注</h2>
              <div class="excerpt-list">
                ${book.excerpts
                  .map(
                    (ex) => `<blockquote class="excerpt-card">
                  <p class="excerpt-quote">“${escapeHtml(ex.quote)}”</p>
                  <div class="excerpt-source">—— ${escapeHtml(ex.source)}</div>
                  <div class="excerpt-note"><strong>精读批注：</strong>${escapeHtml(ex.note)}</div>
                </blockquote>`
                  )
                  .join('\n                ')}
              </div>
            </section>

            <section class="reading-section" id="reflections">
              <h2 class="section-heading"><span class="section-num">05</span>合上书想一分钟：3 个反常识思考题</h2>
              <div class="reflection-list">
                ${book.reflections
                  .map(
                    (r, idx) => `<div class="reflection-card">
                  <div class="reflection-q">
                    <span class="reflection-num">Q${idx + 1}</span>
                    <span>${escapeHtml(r.question)}</span>
                  </div>
                  <details class="reflection-hint">
                    <summary>查看思考线索</summary>
                    <p>${escapeHtml(r.hint)}</p>
                  </details>
                </div>`
                  )
                  .join('\n                ')}
              </div>
            </section>

            <section class="reading-section" id="guide">
              <h2 class="section-heading"><span class="section-num">06</span>延伸读原著指南</h2>
              <div class="guide-card">
                <dl class="guide-rows">
                  <div class="guide-row">
                    <dt>推荐版本 / 译本</dt>
                    <dd>${escapeHtml(book.readingGuide.recommendedEdition)}</dd>
                  </div>
                  <div class="guide-row">
                    <dt>最值得先翻的章节</dt>
                    <dd>${escapeHtml(book.readingGuide.startChapter)}</dd>
                  </div>
                  <div class="guide-row">
                    <dt>适合谁读</dt>
                    <dd>${escapeHtml(book.readingGuide.whoShouldRead)}</dd>
                  </div>
                </dl>
                <div class="guide-links">
                  <a class="ext-link-btn" href="${escapeHtml(doubanUrl)}" target="_blank" rel="noopener noreferrer">在豆瓣读书查书评 ↗</a>
                  <a class="ext-link-btn" href="${escapeHtml(wereadUrl)}" target="_blank" rel="noopener noreferrer">在微信读书搜原著 ↗</a>
                </div>
              </div>
            </section>
          </div>

          <div class="finish-bar">
            <div class="finish-bar-text">
              <strong>读完《${escapeHtml(book.title)}》了吗？</strong>
              <span>阅读记录保存在本地浏览器，无需登录。</span>
            </div>
            <div class="finish-bar-actions">
              <button type="button" class="tool-btn is-read" data-toggle-read aria-pressed="false">
                <span aria-hidden="true">✓</span><span data-label>标记已读</span>
              </button>
              <button type="button" class="tool-btn is-want" data-toggle-want aria-pressed="false">
                <span aria-hidden="true">★</span><span data-label>想读原著</span>
              </button>
            </div>
          </div>
        </article>
      </div>

      <section class="cross-section" aria-label="跨学科推荐">
        <div class="cross-header">
          <div>
            <h2 class="cross-heading">打破惯性 · 换个完全不同的方向</h2>
            <p class="cross-sub">离开「${escapeHtml(cat.name)}」，随机切入另外两个陌生领域</p>
          </div>
          <button type="button" class="btn-secondary" data-random-jump data-exclude-category="${escapeHtml(book.category)}" data-exclude-slug="${escapeHtml(book.slug)}">
            ${ICON_SHUFFLE}<span>再换一个方向</span>
          </button>
        </div>
        <div class="cross-grid">
          ${crossPicks.map(renderBookCard).join('\n          ')}
        </div>
      </section>
    </div>
  </main>

  ${renderFooter(allBooks, 'reading-shell')}
  ${renderCatalogScript(allBooks)}
</body>
</html>
`;
}

function renderNotFoundPage(books) {
  return `${renderHead({
    title: `页面未找到 — ${SITE.title}`,
    description: '未找到该精读页面，返回书库或随机抽一本不同领域的书。',
    canonicalPath: '/404.html',
  })}
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="/">
        <span class="brand-seal" aria-hidden="true">书</span>
        <span class="brand-text">
          <span class="brand-name">${escapeHtml(SITE.title)}</span>
          <span class="brand-sub">${escapeHtml(SITE.subtitle)}</span>
        </span>
      </a>
      <div class="header-actions">${renderThemeButton()}</div>
    </div>
  </header>
  <main class="container not-found">
    <div class="not-found-code">404 · NOT FOUND</div>
    <h1>这页书签似乎走丢了</h1>
    <p>书架上暂时没有这本精读，不妨回到馆藏首页，或者干脆随机翻开一本完全陌生领域的好书。</p>
    <div class="not-found-actions">
      <a class="btn-primary" href="/">返回书库首页</a>
      <button type="button" class="btn-secondary" data-random-jump data-exclude-category="" data-exclude-slug="">
        ${ICON_SHUFFLE}<span>随机抽一本好书</span>
      </button>
    </div>
  </main>
  ${renderFooter(books, 'container')}
  ${renderCatalogScript(books)}
</body>
</html>
`;
}

function buildApiCatalog(books) {
  const categoryStats = CATEGORIES.map((c) => {
    const matched = books.filter((b) => b.category === c.id);
    return {
      id: c.id,
      name: c.name,
      seal: c.seal,
      count: matched.length,
      latestDate: matched[0]?.date || null,
    };
  });

  return {
    site: {
      title: SITE.title,
      subtitle: SITE.subtitle,
      domain: SITE.domain,
    },
    generatedAt: new Date().toISOString(),
    latestDate: books[0]?.date || null,
    totalBooks: books.length,
    categories: categoryStats,
    books: books.map((b) => ({
      slug: b.slug,
      title: b.title,
      subtitle: b.subtitle,
      originalTitle: b.originalTitle || b.title,
      author: b.author,
      publishYear: b.publishYear,
      date: b.date,
      category: b.category,
      categoryName: CATEGORY_MAP[b.category].name,
      tags: b.tags,
      readMinutes: b.readMinutes,
      oneLiner: b.oneLiner,
      coverImage: b.coverImage,
      coverAlt: b.coverAlt || '',
      coverCaption: b.coverCaption || '',
      url: `/books/${b.slug}/`,
    })),
  };
}

function buildSitemap(books) {
  const latestDate = books[0]?.date || new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: `${SITE.domain}/`, lastmod: latestDate, priority: '1.0' },
    ...books.map((b) => ({
      loc: `${SITE.domain}/books/${b.slug}/`,
      lastmod: b.date,
      priority: '0.8',
    })),
  ];

  const entries = urls
    .map(
      (u) => `  <url>
    <loc>${escapeHtml(u.loc)}</loc>
    <lastmod>${escapeHtml(u.lastmod)}</lastmod>
    <priority>${u.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}

function buildRobots() {
  return `User-agent: *
Allow: /

Sitemap: ${SITE.domain}/sitemap.xml
`;
}

function main() {
  const { books, errors } = loadAndValidateBooks();
  if (errors.length > 0) {
    console.error('[build] 书籍数据校验未通过，中止编译：');
    errors.forEach((e) => console.error(`  ✗ ${e}`));
    process.exit(1);
  }

  fs.rmSync(DIST, { recursive: true, force: true });
  ensureDir(DIST);

  // Copy static assets
  writeOut('assets/style.css', fs.readFileSync(path.join(ASSETS_SRC, 'style.css'), 'utf8'));
  writeOut('assets/app.js', fs.readFileSync(path.join(ASSETS_SRC, 'app.js'), 'utf8'));
  writeOut('favicon.svg', fs.readFileSync(path.join(ASSETS_SRC, 'favicon.svg'), 'utf8'));

  // Build homepage & 404
  writeOut('index.html', renderHomepage(books));
  writeOut('404.html', renderNotFoundPage(books));

  // Build individual reading pages
  for (const book of books) {
    writeOut(path.join('books', book.slug, 'index.html'), renderBookPage(book, books));
  }

  // Build API catalog, sitemap, robots
  writeOut('api/books.json', `${JSON.stringify(buildApiCatalog(books), null, 2)}\n`);
  writeOut('sitemap.xml', buildSitemap(books));
  writeOut('robots.txt', buildRobots());

  console.log(`[build] 编译完成：dist/index.html + ${books.length} 篇独立精读页 + api/books.json + sitemap.xml + robots.txt`);
}

main();
