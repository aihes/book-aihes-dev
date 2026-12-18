import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORY_IDS, SITE } from '../src/categories.mjs';
import { loadAndValidateBooks } from './validate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

function readDist(rel) {
  const full = path.join(DIST, rel);
  assert.ok(fs.existsSync(full), `缺少构建产物: dist/${rel}`);
  const content = fs.readFileSync(full, 'utf8');
  assert.ok(content.trim().length > 0, `构建产物为空: dist/${rel}`);
  return content;
}

function resolveDistPath(urlPath) {
  const clean = urlPath.split('#')[0].split('?')[0];
  if (clean === '/') return path.join(DIST, 'index.html');
  if (clean.endsWith('/')) return path.join(DIST, clean, 'index.html');
  return path.join(DIST, clean);
}

function checkHtml(rel, html) {
  assert.match(html, /^<!DOCTYPE html>/i, `${rel}: 缺少 DOCTYPE`);
  assert.match(html, /<\/html>\s*$/i, `${rel}: HTML 未正常闭合`);
  assert.ok(
    html.includes(`<script defer src="${SITE.analyticsSrc}"></script>`),
    `${rel}: 缺少统计探针 ${SITE.analyticsSrc}`
  );
  assert.ok(html.includes('data-theme-toggle'), `${rel}: 缺少单按钮亮暗主题切换`);
  assert.ok(!html.includes('{{') && !html.includes('}}'), `${rel}: 存在未替换模板占位符 {{ }}`);
  assert.ok(!/\$\{[a-zA-Z_]/.test(html), `${rel}: 存在未替换模板字面量 \${...}`);
  assert.ok(!/>undefined</.test(html) && !/>NaN</.test(html), `${rel}: 存在 undefined/NaN 渲染残留`);

  // Check all internal href/src resolve in dist/
  const attrRe = /\b(?:href|src)="(\/[^"]*)"/g;
  for (const match of html.matchAll(attrRe)) {
    const target = match[1];
    const resolved = resolveDistPath(target);
    assert.ok(fs.existsSync(resolved), `${rel}: 站内链接损坏 -> ${target} (期望 ${resolved})`);
  }

  // Check target="_blank" links always include noopener noreferrer
  const blankRe = /<a\b[^>]*target="_blank"[^>]*>/g;
  for (const match of html.matchAll(blankRe)) {
    assert.ok(
      match[0].includes('rel="noopener noreferrer"'),
      `${rel}: target="_blank" 外链缺少 rel="noopener noreferrer": ${match[0]}`
    );
  }
}

function run() {
  const { books, errors } = loadAndValidateBooks();
  assert.equal(errors.length, 0, `数据校验失败: ${errors.join('; ')}`);
  assert.ok(books.length >= 8, `至少应包含 8 本首发书，当前 ${books.length}`);

  // 1. JS syntax checks via node --check
  const jsFiles = [
    path.join(DIST, 'assets', 'app.js'),
    path.join(ROOT, 'src', 'worker.mjs'),
    path.join(ROOT, 'src', 'categories.mjs'),
    path.join(ROOT, 'scripts', 'validate.mjs'),
    path.join(ROOT, 'scripts', 'build.mjs'),
    path.join(ROOT, 'scripts', 'test.mjs'),
  ];
  for (const file of jsFiles) {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  }
  console.log(`[test] JS 语法检查通过 (${jsFiles.length} 个文件)`);

  // 2. Check static assets
  readDist('assets/style.css');
  readDist('assets/app.js');
  readDist('favicon.svg');

  // 3. Check homepage & 404
  const indexHtml = readDist('index.html');
  checkHtml('index.html', indexHtml);
  assert.ok(indexHtml.includes(`《${books[0].title}》`), 'index.html 未展示最新置顶书籍');
  assert.ok(indexHtml.includes(books[0].coverImage), 'index.html Hero 缺少封面配图');
  assert.ok(indexHtml.includes('data-filter-unread'), 'index.html 缺少「仅看未读」筛选');
  assert.ok(indexHtml.includes('id="book-search"'), 'index.html 缺少搜索框');
  assert.ok(indexHtml.includes('data-random-jump'), 'index.html 缺少随机跳读按钮');
  for (const catId of CATEGORY_IDS) {
    assert.ok(indexHtml.includes(`data-filter-cat="${catId}"`), `index.html 缺少分类筛选按钮: ${catId}`);
  }
  for (const book of books) {
    assert.ok(indexHtml.includes(book.coverImage), `index.html 书单卡片缺少 ${book.slug} 的封面配图`);
  }

  const notFoundHtml = readDist('404.html');
  checkHtml('404.html', notFoundHtml);

  // 4. Check every individual reading page
  for (const book of books) {
    const rel = `books/${book.slug}/index.html`;
    const html = readDist(rel);
    checkHtml(rel, html);
    assert.ok(html.includes(`《${book.title}》`), `${rel}: 缺少书名`);
    assert.ok(html.includes(book.coverImage), `${rel}: 缺少主题视觉头图`);
    assert.ok(html.includes('class="reading-sidebar"'), `${rel}: 缺少桌面端粘性目录侧栏`);
    assert.ok(html.includes('id="mobile-toc"'), `${rel}: 缺少移动端折叠目录`);
    assert.ok(html.includes('reading-progress-bar'), `${rel}: 缺少顶部阅读进度条`);
    assert.ok(html.includes('data-font-toggle'), `${rel}: 缺少字号切换`);
    assert.ok(html.includes('data-toggle-read'), `${rel}: 缺少已读标记按钮`);
    assert.ok(html.includes('data-toggle-want'), `${rel}: 缺少想读原著按钮`);
    assert.ok(html.includes('search.douban.com/book/subject_search'), `${rel}: 缺少豆瓣读书链接`);
    assert.ok(html.includes('weread.qq.com/web/search/books'), `${rel}: 缺少微信读书链接`);

    // Verify bottom cross-category recommendations strictly differ from current book category
    const crossBlock = html.split('<section class="cross-section"')[1] || '';
    const recMatches = [...crossBlock.matchAll(/data-book-card\s+data-slug="([^"]+)"\s+data-cat="([^"]+)"/g)];
    assert.equal(recMatches.length, 2, `${rel}: 底部跨分类推荐应恰好 2 本，实际 ${recMatches.length}`);
    for (const [, recSlug, recCat] of recMatches) {
      assert.notEqual(recSlug, book.slug, `${rel}: 底部推荐不应包含本书自身`);
      assert.notEqual(recCat, book.category, `${rel}: 底部推荐不应与本书同分类 (${book.category})`);
    }
  }
  console.log(`[test] 首页、404 与 ${books.length} 篇独立精读页 HTML/链接/跨界推荐校验通过`);

  // 5. Check API JSON
  const apiJson = JSON.parse(readDist('api/books.json'));
  assert.equal(apiJson.totalBooks, books.length, 'api/books.json totalBooks 不一致');
  assert.equal(apiJson.latestDate, books[0].date, 'api/books.json latestDate 不一致');
  assert.equal(apiJson.categories.length, 8, 'api/books.json 必须包含 8 大分类统计');
  assert.equal(apiJson.books.length, books.length, 'api/books.json books 数组长度不一致');
  for (const item of apiJson.books) {
    assert.match(item.coverImage || '', /^https:\/\//i, `api/books.json 缺少有效的 coverImage: ${item.slug}`);
  }

  // 6. Check sitemap.xml & robots.txt
  const sitemap = readDist('sitemap.xml');
  assert.ok(sitemap.includes(`${SITE.domain}/`), 'sitemap.xml 缺少首页');
  for (const book of books) {
    assert.ok(sitemap.includes(`${SITE.domain}/books/${book.slug}/`), `sitemap.xml 缺少 ${book.slug}`);
  }
  const robots = readDist('robots.txt');
  assert.ok(robots.includes(`Sitemap: ${SITE.domain}/sitemap.xml`), 'robots.txt 缺少 Sitemap 声明');

  console.log('[test] api/books.json、sitemap.xml、robots.txt 校验通过');
  console.log('[test] 全部自动化验收测试通过！');
}

run();
