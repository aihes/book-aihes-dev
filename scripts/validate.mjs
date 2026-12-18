import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORY_IDS, FORBIDDEN_AI_PATTERNS } from '../src/categories.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const BOOKS_DIR = path.join(ROOT, 'books');
const WISHLIST_PATH = path.join(BOOKS_DIR, 'wishlist.json');

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const IMAGE_EXT_RE = /\.(?:jpe?g|png|webp|avif|gif|svg)$/i;

function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

function isValidHttpsImageUrl(val) {
  if (!isNonEmptyString(val)) return false;
  try {
    const parsed = new URL(val.trim());
    if (parsed.protocol !== 'https:') return false;
    if (!parsed.hostname) return false;
    return IMAGE_EXT_RE.test(parsed.pathname);
  } catch {
    return false;
  }
}

function countReadingChars(book) {
  const parts = [
    book.oneLiner,
    book.whyBreakBubble,
    book.authorAndContext,
    ...(book.coreChapters || []).flatMap((c) => [c.title, c.summary, c.caseDetail, c.takeaway]),
    ...(book.excerpts || []).flatMap((e) => [e.quote, e.source, e.note]),
    ...(book.reflections || []).flatMap((r) => [r.question, r.hint]),
    book.readingGuide?.recommendedEdition,
    book.readingGuide?.startChapter,
    book.readingGuide?.whoShouldRead,
  ];
  const combined = parts.filter((s) => typeof s === 'string').join('');
  return combined.replace(/\s+/g, '').length;
}

function checkForbiddenAiContent(text, fieldLabel, fileLabel, errors) {
  if (typeof text !== 'string') return;
  for (const pattern of FORBIDDEN_AI_PATTERNS) {
    if (pattern.test(text)) {
      errors.push(`${fileLabel}: 字段 "${fieldLabel}" 命中禁止的 AI 资讯/技术通稿关键词 (${pattern})`);
    }
  }
}

export function loadAndValidateBooks() {
  const errors = [];
  const warnings = [];

  if (!fs.existsSync(BOOKS_DIR)) {
    throw new Error(`books 目录不存在: ${BOOKS_DIR}`);
  }

  // Validate wishlist.json
  if (!fs.existsSync(WISHLIST_PATH)) {
    errors.push('books/wishlist.json 缺失');
  } else {
    try {
      const raw = JSON.parse(fs.readFileSync(WISHLIST_PATH, 'utf8'));
      const items = Array.isArray(raw) ? raw : raw?.items;
      if (!Array.isArray(items)) {
        errors.push('books/wishlist.json 必须为数组，或包含数组字段 items');
      } else {
        items.forEach((item, idx) => {
          if (!item || typeof item !== 'object' || !isNonEmptyString(item.title)) {
            errors.push(`books/wishlist.json: items[${idx}] 必须包含非空 title`);
          }
          if (item?.category && !CATEGORY_IDS.includes(item.category)) {
            errors.push(`books/wishlist.json: items[${idx}].category "${item.category}" 不在 8 大非 AI 分类白名单内`);
          }
          checkForbiddenAiContent(item?.title, `items[${idx}].title`, 'books/wishlist.json', errors);
          checkForbiddenAiContent(item?.reason, `items[${idx}].reason`, 'books/wishlist.json', errors);
        });
      }
    } catch (err) {
      errors.push(`books/wishlist.json JSON 解析失败: ${err.message}`);
    }
  }

  const files = fs
    .readdirSync(BOOKS_DIR)
    .filter((f) => f.endsWith('.json') && f !== 'wishlist.json' && !f.endsWith('.schema.json'))
    .sort();

  if (files.length === 0) {
    errors.push('books/ 目录下未找到任何书籍 JSON 文件');
  }

  const seenSlugs = new Set();
  const seenTitles = new Set();
  const books = [];

  for (const filename of files) {
    const fullPath = path.join(BOOKS_DIR, filename);
    const label = `books/${filename}`;
    let book;
    try {
      book = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    } catch (err) {
      errors.push(`${label}: JSON 解析失败 (${err.message})`);
      continue;
    }

    const expectedSlug = filename.replace(/\.json$/, '');
    if (!isNonEmptyString(book.slug) || !SLUG_RE.test(book.slug)) {
      errors.push(`${label}: slug 格式无效（仅允许小写字母、数字与连字符）`);
    } else if (book.slug !== expectedSlug) {
      errors.push(`${label}: slug "${book.slug}" 与文件名 "${expectedSlug}" 不一致`);
    } else if (seenSlugs.has(book.slug)) {
      errors.push(`${label}: slug "${book.slug}" 重复`);
    } else {
      seenSlugs.add(book.slug);
    }

    const requiredStrings = [
      'title',
      'subtitle',
      'author',
      'publishYear',
      'date',
      'category',
      'oneLiner',
      'whyBreakBubble',
      'authorAndContext',
    ];
    for (const field of requiredStrings) {
      if (!isNonEmptyString(book[field])) {
        errors.push(`${label}: 缺少必填非空字符串字段 "${field}"`);
      }
    }

    if (isNonEmptyString(book.title)) {
      const normalizedTitle = book.title.trim();
      if (seenTitles.has(normalizedTitle)) {
        errors.push(`${label}: 书名 "${normalizedTitle}" 重复`);
      } else {
        seenTitles.add(normalizedTitle);
      }
    }

    if (isNonEmptyString(book.date)) {
      if (!DATE_RE.test(book.date) || Number.isNaN(Date.parse(`${book.date}T00:00:00Z`))) {
        errors.push(`${label}: date "${book.date}" 必须为合法 YYYY-MM-DD 日期`);
      }
    }

    if (!CATEGORY_IDS.includes(book.category)) {
      errors.push(`${label}: category "${book.category}" 非法，必须是 8 大非 AI 分类之一: ${CATEGORY_IDS.join(', ')}`);
    }

    if (!Array.isArray(book.tags) || book.tags.length < 2 || book.tags.length > 6 || !book.tags.every(isNonEmptyString)) {
      errors.push(`${label}: tags 必须是包含 2–6 个非空字符串的数组`);
    }

    if (typeof book.readMinutes !== 'number' || !Number.isInteger(book.readMinutes) || book.readMinutes < 4 || book.readMinutes > 20) {
      errors.push(`${label}: readMinutes 必须是 4–20 之间的整数`);
    }

    // Cover illustration (required HTTPS image URL)
    if (!isValidHttpsImageUrl(book.coverImage)) {
      errors.push(`${label}: coverImage 必须为有效的 HTTPS 图片 URL（如 https://img.aihes.dev/book/...jpg）`);
    }
    if (book.coverAlt !== undefined && !isNonEmptyString(book.coverAlt)) {
      errors.push(`${label}: coverAlt 若提供则必须为非空字符串`);
    }
    if (book.coverCaption !== undefined && !isNonEmptyString(book.coverCaption)) {
      errors.push(`${label}: coverCaption 若提供则必须为非空字符串`);
    }

    // Optional inline visuals (visuals / inlineImages)
    const inlineVisuals = book.visuals ?? book.inlineImages;
    if (inlineVisuals !== undefined) {
      const fieldName = book.visuals !== undefined ? 'visuals' : 'inlineImages';
      if (!Array.isArray(inlineVisuals)) {
        errors.push(`${label}: ${fieldName} 必须为数组`);
      } else {
        inlineVisuals.forEach((vis, i) => {
          const imgUrl = vis?.url ?? vis?.src;
          if (!isValidHttpsImageUrl(imgUrl)) {
            errors.push(`${label}: ${fieldName}[${i}].url 必须为有效的 HTTPS 图片 URL`);
          }
          if (vis?.alt !== undefined && !isNonEmptyString(vis.alt)) {
            errors.push(`${label}: ${fieldName}[${i}].alt 若提供则必须为非空字符串`);
          }
          if (vis?.caption !== undefined && !isNonEmptyString(vis.caption)) {
            errors.push(`${label}: ${fieldName}[${i}].caption 若提供则必须为非空字符串`);
          }
          if (
            vis?.afterChapter !== undefined &&
            (!Number.isInteger(vis.afterChapter) || vis.afterChapter < 1 || vis.afterChapter > 4)
          ) {
            errors.push(`${label}: ${fieldName}[${i}].afterChapter 必须为 1–4 之间的整数`);
          }
        });
      }
    }

    // Core chapters: strictly 4 structured sections
    if (!Array.isArray(book.coreChapters) || book.coreChapters.length !== 4) {
      errors.push(`${label}: coreChapters 必须严格包含 4 个拆解章节`);
    } else {
      book.coreChapters.forEach((chap, i) => {
        for (const key of ['title', 'summary', 'caseDetail', 'takeaway']) {
          if (!isNonEmptyString(chap?.[key])) {
            errors.push(`${label}: coreChapters[${i}].${key} 缺失或为空`);
          }
        }
      });
    }

    // Excerpts: 2–3 authentic quotes with annotations
    if (!Array.isArray(book.excerpts) || book.excerpts.length < 2 || book.excerpts.length > 3) {
      errors.push(`${label}: excerpts 必须包含 2–3 段原著精华摘录与批注`);
    } else {
      book.excerpts.forEach((ex, i) => {
        for (const key of ['quote', 'source', 'note']) {
          if (!isNonEmptyString(ex?.[key])) {
            errors.push(`${label}: excerpts[${i}].${key} 缺失或为空`);
          }
        }
      });
    }

    // Reflections: strictly 3 counter-intuitive questions
    if (!Array.isArray(book.reflections) || book.reflections.length !== 3) {
      errors.push(`${label}: reflections 必须严格包含 3 个反常识思考题`);
    } else {
      book.reflections.forEach((ref, i) => {
        for (const key of ['question', 'hint']) {
          if (!isNonEmptyString(ref?.[key])) {
            errors.push(`${label}: reflections[${i}].${key} 缺失或为空`);
          }
        }
      });
    }

    // Reading guide
    const rg = book.readingGuide;
    if (!rg || typeof rg !== 'object') {
      errors.push(`${label}: 缺少 readingGuide 对象`);
    } else {
      for (const key of ['recommendedEdition', 'startChapter', 'whoShouldRead', 'doubanQuery', 'wereadQuery']) {
        if (!isNonEmptyString(rg[key])) {
          errors.push(`${label}: readingGuide.${key} 缺失或为空`);
        }
      }
    }

    // Anti-AI-news / bubble check on metadata (title, subtitle, category, tags)
    checkForbiddenAiContent(book.title, 'title', label, errors);
    checkForbiddenAiContent(book.subtitle, 'subtitle', label, errors);
    checkForbiddenAiContent(book.category, 'category', label, errors);
    if (Array.isArray(book.tags)) {
      book.tags.forEach((t, i) => checkForbiddenAiContent(t, `tags[${i}]`, label, errors));
    }

    // Depth check (high-density reading body, target ~1,800–3,500 chars including punctuation)
    const charCount = countReadingChars(book);
    if (charCount < 1600) {
      errors.push(`${label}: 精读总字数过短（当前 ${charCount} 字，要求不少于 1,600 字）`);
    } else if (charCount < 1800 || charCount > 3600) {
      warnings.push(`${label}: 精读总字数为 ${charCount} 字（推荐区间 1,800–3,600 字）`);
    }

    books.push({ ...book, _charCount: charCount });
  }

  // Sort newest date first, then slug ascending for determinism
  books.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return a.slug.localeCompare(b.slug);
  });

  return { books, errors, warnings };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { books, errors, warnings } = loadAndValidateBooks();
  console.log(`[validate] 检查书目共 ${books.length} 本：`);
  for (const b of books) {
    console.log(`  - ${b.date} | ${b.category.padEnd(10)} | ${b.slug.padEnd(28)} | 《${b.title}》 (${b._charCount} 字)`);
  }
  if (warnings.length > 0) {
    console.log('\n[validate] 提示：');
    warnings.forEach((w) => console.log(`  ! ${w}`));
  }
  if (errors.length > 0) {
    console.error('\n[validate] 发现以下错误：');
    errors.forEach((e) => console.error(`  ✗ ${e}`));
    process.exit(1);
  }
  console.log('\n[validate] 全部校验通过（0 报错）。');
}
