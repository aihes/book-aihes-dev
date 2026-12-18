(() => {
  const THEME_KEY = 'book_aihes_theme';
  const FONT_KEY = 'book_aihes_font';
  const STATE_KEY = 'book_aihes_reading_state';

  const root = document.documentElement;

  function loadReadingState() {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (!raw) return { read: {}, want: {} };
      const parsed = JSON.parse(raw);
      return {
        read: parsed && typeof parsed.read === 'object' && parsed.read ? parsed.read : {},
        want: parsed && typeof parsed.want === 'object' && parsed.want ? parsed.want : {},
      };
    } catch {
      return { read: {}, want: {} };
    }
  }

  function saveReadingState(state) {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota / private mode failures
    }
  }

  function getCatalog() {
    const el = document.getElementById('book-catalog-data');
    if (!el) return [];
    try {
      const data = JSON.parse(el.textContent || '[]');
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  // 1. Single-button Light / Dark Theme Toggle
  function applyTheme(theme) {
    const next = theme === 'dark' ? 'dark' : 'light';
    root.setAttribute('data-theme', next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore
    }
    const buttons = document.querySelectorAll('[data-theme-toggle]');
    buttons.forEach((btn) => {
      const label = btn.querySelector('[data-theme-label]');
      const iconMoon = btn.querySelector('[data-icon-moon]');
      const iconSun = btn.querySelector('[data-icon-sun]');
      if (next === 'dark') {
        btn.setAttribute('aria-label', '切换至亮色纸感模式');
        if (label) label.textContent = '纸昼';
        if (iconMoon) iconMoon.style.display = 'none';
        if (iconSun) iconSun.style.display = 'block';
      } else {
        btn.setAttribute('aria-label', '切换至暗色夜读模式');
        if (label) label.textContent = '夜读';
        if (iconMoon) iconMoon.style.display = 'block';
        if (iconSun) iconSun.style.display = 'none';
      }
    });
  }

  function initTheme() {
    const current = root.getAttribute('data-theme') || 'light';
    applyTheme(current);
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const now = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(now);
      });
    });
  }

  // 2. Font size toggle (Reading Page)
  function applyFontSize(size) {
    const next = size === 'large' ? 'large' : 'normal';
    root.setAttribute('data-font', next);
    try {
      localStorage.setItem(FONT_KEY, next);
    } catch {
      // ignore
    }
    document.querySelectorAll('[data-font-toggle]').forEach((btn) => {
      btn.setAttribute('aria-pressed', next === 'large' ? 'true' : 'false');
      const label = btn.querySelector('[data-font-label]');
      if (label) label.textContent = next === 'large' ? '大字' : '标准';
    });
  }

  function initFontToggle() {
    const saved = root.getAttribute('data-font') || 'normal';
    applyFontSize(saved);
    document.querySelectorAll('[data-font-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = root.getAttribute('data-font') === 'large' ? 'normal' : 'large';
        applyFontSize(next);
      });
    });
  }

  // 3. Random jump to a different category
  function jumpToDifferentCategory(excludeCategory, excludeSlug) {
    const catalog = getCatalog();
    if (!catalog.length) return;
    const state = loadReadingState();

    let pool = catalog.filter(
      (b) => b.category !== excludeCategory && b.slug !== excludeSlug
    );
    if (!pool.length) {
      pool = catalog.filter((b) => b.slug !== excludeSlug);
    }
    if (!pool.length) {
      pool = catalog;
    }

    // Prefer unread books when available
    const unreadPool = pool.filter((b) => !state.read[b.slug]);
    const finalPool = unreadPool.length ? unreadPool : pool;
    const pick = finalPool[Math.floor(Math.random() * finalPool.length)];
    if (pick && pick.url) {
      window.location.href = pick.url;
    }
  }

  function initRandomButtons() {
    document.querySelectorAll('[data-random-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const activeCatPill = document.querySelector('[data-filter-cat].is-active');
        const activeCat = activeCatPill ? activeCatPill.getAttribute('data-filter-cat') : '';
        const fallbackCat = btn.getAttribute('data-exclude-category') || '';
        const excludeCat = activeCat && activeCat !== 'all' ? activeCat : fallbackCat;
        const excludeSlug = btn.getAttribute('data-exclude-slug') || '';
        jumpToDifferentCategory(excludeCat, excludeSlug);
      });
    });
  }

  function hydrateStatusBadges(container) {
    const state = loadReadingState();
    const cards = Array.from((container || document).querySelectorAll('[data-book-card]'));
    let readCount = 0;
    let wantCount = 0;

    cards.forEach((card) => {
      const slug = card.getAttribute('data-slug') || '';
      const isRead = Boolean(state.read[slug]);
      const isWant = Boolean(state.want[slug]);
      if (isRead) readCount += 1;
      if (isWant) wantCount += 1;

      card.setAttribute('data-is-read', isRead ? 'true' : 'false');
      const slot = card.querySelector('[data-status-slot]');
      if (slot) {
        slot.innerHTML = '';
        if (isRead) {
          const b = document.createElement('span');
          b.className = 'status-badge badge-read';
          b.textContent = '已读';
          slot.appendChild(b);
        }
        if (isWant) {
          const b = document.createElement('span');
          b.className = 'status-badge badge-want';
          b.textContent = '想读原著';
          slot.appendChild(b);
        }
      }
    });

    return { readCount, wantCount, total: cards.length };
  }

  // 4. Homepage filtering, search, unread filter, and status badges
  function initHomepage() {
    const grid = document.getElementById('book-grid');
    if (!grid) return;

    const cards = Array.from(grid.querySelectorAll('[data-book-card]'));
    const catButtons = Array.from(document.querySelectorAll('[data-filter-cat]'));
    const unreadBtn = document.querySelector('[data-filter-unread]');
    const searchInput = document.getElementById('book-search');
    const clearBtn = document.getElementById('book-search-clear');
    const emptyState = document.getElementById('empty-state');
    const resetBtn = document.getElementById('reset-filters');
    const statsEl = document.getElementById('shelf-stats');
    const unreadCountEl = document.getElementById('unread-count');

    let selectedCat = 'all';
    let unreadOnly = false;
    let query = '';

    function syncCardBadges() {
      const { readCount, wantCount } = hydrateStatusBadges(grid);
      const unreadTotal = cards.length - readCount;
      if (unreadCountEl) unreadCountEl.textContent = String(unreadTotal);
      return { readCount, wantCount };
    }

    function applyFilters() {
      const { readCount, wantCount } = syncCardBadges();
      const q = query.trim().toLowerCase();
      let visibleCount = 0;

      cards.forEach((card) => {
        const cat = card.getAttribute('data-cat') || '';
        const isRead = card.getAttribute('data-is-read') === 'true';
        const haystack = (card.getAttribute('data-search') || '').toLowerCase();

        const matchCat = selectedCat === 'all' || cat === selectedCat;
        const matchUnread = !unreadOnly || !isRead;
        const matchQuery = !q || haystack.includes(q);

        const visible = matchCat && matchUnread && matchQuery;
        card.hidden = !visible;
        if (visible) visibleCount += 1;
      });

      if (emptyState) {
        emptyState.hidden = visibleCount > 0;
      }
      if (clearBtn) {
        clearBtn.classList.toggle('is-visible', Boolean(q));
      }
      if (statsEl) {
        statsEl.textContent = `显示 ${visibleCount} / ${cards.length} 本 · 已读 ${readCount} 本 · 想读原著 ${wantCount} 本`;
      }
    }

    catButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCat = btn.getAttribute('data-filter-cat') || 'all';
        catButtons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        applyFilters();
      });
    });

    if (unreadBtn) {
      unreadBtn.addEventListener('click', () => {
        unreadOnly = !unreadOnly;
        unreadBtn.classList.toggle('is-active', unreadOnly);
        unreadBtn.setAttribute('aria-pressed', unreadOnly ? 'true' : 'false');
        applyFilters();
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        query = searchInput.value;
        applyFilters();
      });
    }

    if (clearBtn && searchInput) {
      clearBtn.addEventListener('click', () => {
        query = '';
        searchInput.value = '';
        searchInput.focus();
        applyFilters();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        selectedCat = 'all';
        unreadOnly = false;
        query = '';
        if (searchInput) searchInput.value = '';
        catButtons.forEach((b) => {
          const isAll = b.getAttribute('data-filter-cat') === 'all';
          b.classList.toggle('is-active', isAll);
          b.setAttribute('aria-pressed', isAll ? 'true' : 'false');
        });
        if (unreadBtn) {
          unreadBtn.classList.remove('is-active');
          unreadBtn.setAttribute('aria-pressed', 'false');
        }
        applyFilters();
      });
    }

    applyFilters();
  }

  // 5. Book Reading Page: read/want toggles + reading progress bar
  function initReadingPage() {
    const article = document.querySelector('[data-book-slug]');
    if (!article) return;

    const slug = article.getAttribute('data-book-slug');
    const readButtons = Array.from(document.querySelectorAll('[data-toggle-read]'));
    const wantButtons = Array.from(document.querySelectorAll('[data-toggle-want]'));

    function renderStatus() {
      const state = loadReadingState();
      const isRead = Boolean(state.read[slug]);
      const isWant = Boolean(state.want[slug]);

      readButtons.forEach((btn) => {
        btn.setAttribute('aria-pressed', isRead ? 'true' : 'false');
        const label = btn.querySelector('[data-label]');
        if (label) label.textContent = isRead ? '已读完' : '标记已读';
      });

      wantButtons.forEach((btn) => {
        btn.setAttribute('aria-pressed', isWant ? 'true' : 'false');
        const label = btn.querySelector('[data-label]');
        if (label) label.textContent = isWant ? '已入原著清单' : '想读原著';
      });
    }

    readButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const state = loadReadingState();
        if (state.read[slug]) {
          delete state.read[slug];
        } else {
          state.read[slug] = new Date().toISOString().slice(0, 10);
        }
        saveReadingState(state);
        renderStatus();
      });
    });

    wantButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const state = loadReadingState();
        if (state.want[slug]) {
          delete state.want[slug];
        } else {
          state.want[slug] = new Date().toISOString().slice(0, 10);
        }
        saveReadingState(state);
        renderStatus();
      });
    });

    renderStatus();
    hydrateStatusBadges(document.querySelector('.cross-section'));

    // Reading progress bar
    const progressBar = document.getElementById('reading-progress-bar');
    if (progressBar) {
      let ticking = false;
      const updateProgress = () => {
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
        progressBar.style.width = `${pct.toFixed(1)}%`;
        ticking = false;
      };
      window.addEventListener(
        'scroll',
        () => {
          if (!ticking) {
            window.requestAnimationFrame(updateProgress);
            ticking = true;
          }
        },
        { passive: true }
      );
      updateProgress();
    }

    // Sticky TOC scroll-spy & mobile TOC auto-collapse
    const tocLinks = Array.from(document.querySelectorAll('[data-toc-link]'));
    const mobileToc = document.getElementById('mobile-toc');
    if (mobileToc) {
      mobileToc.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', () => {
          mobileToc.open = false;
        });
      });
    }

    if (tocLinks.length > 0) {
      const targetIds = Array.from(
        new Set(tocLinks.map((a) => a.getAttribute('data-toc-link')).filter(Boolean))
      );
      const targets = targetIds
        .map((id) => document.getElementById(id))
        .filter(Boolean);

      const setActiveToc = (activeId) => {
        tocLinks.forEach((link) => {
          const isActive = link.getAttribute('data-toc-link') === activeId;
          link.classList.toggle('is-active', isActive);
          if (isActive) {
            link.setAttribute('aria-current', 'location');
          } else {
            link.removeAttribute('aria-current');
          }
        });
      };

      if (targets.length > 0 && 'IntersectionObserver' in window) {
        const visibleSet = new Set();
        const observer = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                visibleSet.add(entry.target.id);
              } else {
                visibleSet.delete(entry.target.id);
              }
            });
            if (visibleSet.size > 0) {
              const firstVisible = targets.find((el) => visibleSet.has(el.id));
              if (firstVisible) setActiveToc(firstVisible.id);
            }
          },
          { rootMargin: '-84px 0px -60% 0px', threshold: 0.01 }
        );
        targets.forEach((el) => observer.observe(el));
        setActiveToc(targets[0].id);
      }
    }
  }

  initTheme();
  initFontToggle();
  initRandomButtons();
  initHomepage();
  initReadingPage();
})();
