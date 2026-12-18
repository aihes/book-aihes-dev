# 每日一书 · book.aihes.dev

跳出 AI 信息茧房的个人跨学科中文精读书库（<https://book.aihes.dev/>）。

本项目采用纯 Node.js 目录驱动静态站架构（零重型构建框架依赖），部署在 Cloudflare Workers 静态资源托管之上。每天只需新增 1 个 `books/<slug>.json` 文件，即可自动完成严格校验、静态编译与线上发布。

## 核心理念

- **反信息茧房**：严禁收录 AI 新闻、大模型周报或技术通稿，专注经得起时间检验的人类经典与跨学科好书。
- **纯中文深度精读**：每本书提供 1,800–3,200 字高密度中文拆解，涵盖破壁视角、作者坐标、4 个核心脉络与真实案例、原著摘录批注、3 个反常识思考题与原著阅读指南。
- **纸质书房阅读体验**：支持纸昼 / 夜读单按钮切换、阅读进度条、字号切换、以及基于 `localStorage` 的零登录「已读 / 想读原著」本地状态记录。

## 8 大非 AI 破壁分类

| 枚举 Key | 中文分类 | 关注维度 |
| --- | --- | --- |
| `history` | 历史与制度 | 长时段制度演进、财政结构与历史现场 |
| `economics` | 经济与社会 | 真实世界的激励机制、约束条件与社会运行 |
| `psychology` | 心理与认知 | 直觉偏差、决策心理学与人类心智机制 |
| `biography` | 人物传记 | 真实创业者、学者与行动者的非神化历程 |
| `science` | 自然科学 | 演化、物理与生物学的硬核底层规律 |
| `literature` | 文学与科幻 | 叙事张力、具体人的温度与跨时空想象 |
| `philosophy` | 哲学与逻辑 | 批判性思维、论证审视与价值追问 |
| `design` | 艺术与设计 | 器物、交互、空间与日常之美的观察训练 |

## 目录结构

```text
book-aihes-dev/
├── books/
│   ├── wishlist.json                 # 自定义想读书单/方向优先队列（默认 items 为 []）
│   └── <slug>.json                   # 每本书一个独立 JSON 数据文件
├── scripts/
│   ├── validate.mjs                  # 严格校验全部书籍 JSON（分类白名单、防重、字数、反 AI 资讯守卫）
│   ├── build.mjs                     # 静态站生成器，输出 dist/
│   └── test.mjs                      # 构建产物自动化校验（HTML 完整度、断链、跨界推荐、JS 语法检查）
├── src/
│   ├── categories.mjs                # 8 大分类配置与站点元信息
│   ├── worker.mjs                    # Cloudflare Worker 静态资源入口与响应头配置
│   └── assets/                       # style.css / app.js / favicon.svg
├── dist/                             # 编译产物（不入库，由构建脚本生成）
│   ├── index.html                    # 书库首页
│   ├── books/<slug>/index.html       # 独立沉浸式精读页
│   ├── api/books.json                # 轻量目录与分类统计 JSON API
│   ├── sitemap.xml                   # 站点地图
│   └── robots.txt
├── wrangler.toml                     # Cloudflare Worker 配置（book-aihes-dev -> book.aihes.dev）
└── package.json
```

## 如何指定下一本想读的书（`books/wishlist.json`）

每日 06:30 的自动精读任务会优先读取 `books/wishlist.json` 中的 `items` 队列：

```json
{
  "items": [
    {
      "title": "乡土中国",
      "author": "费孝通",
      "category": "economics",
      "reason": "理解中国传统基层社会的差序格局",
      "addedAt": "2026-12-20"
    }
  ]
}
```

- 当 `items` 非空时：按队列顺序优先生成队首书目，生成并发布后将其移出队列。
- 当 `items` 为空数组 `[]` 时：自动统计 `dist/api/books.json`（或 `books/*.json`）中 8 大分类各自最近更新日期，轮换挑选**最久未更新**的学科方向补充新书。

## 每日配图生成与图床接入规范（`crate-cli` + `r2-upload`）

每本收录书籍必须附带一张 **16:9 专属纸感编辑部插画**，写入 `books/<slug>.json` 的 `coverImage`、`coverAlt` 与 `coverCaption` 字段（并可选配置 `visuals` 数组在核心拆解章节中插入配图）：

1. **统一美学锚点（严禁画面中出现文字与乱码）**：
   - 风格：`Editorial literary book illustration in refined flat gouache and fine Risograph print aesthetic on warm archival cotton paper (#FAF7F2), balanced Swiss print composition, muted mineral palette, rich symbolic visual storytelling specific to the book's theme, NO text, NO letters, NO Chinese/English characters, NO watermarks.`
   - 画面比例：`16:9`（优先使用 `crate generate image --model nano-banana2 --aspect-ratio 16:9 --resolution 2K --output <tmp-png> --json`）。
2. **本地压缩与永久 R2 上传（勿将大原图提交入 Git）**：
   - 使用 Pillow 将生成图裁边缩放为 `1600×900` 渐进式 JPG（`quality=86, progressive=True, optimize=True`，单张控制在约 180–350 KB）；
   - 目视检查无文字乱码与画面畸形后，上传至永久 R2 图床：
     ```bash
     /Users/bytedance/.local/bin/r2-upload --raw --folder book --json /tmp/<slug>.jpg
     ```
   - 将返回的 `https://img.aihes.dev/book/...jpg` 永久 URL 写入 `books/<slug>.json` 的 `coverImage` 字段；`npm run validate` 会强制校验 `coverImage` 必须为有效 HTTPS 图片链接。
3. **正文可选插图扩展字段（`visuals`）**：
   - 如需在核心拆解章节间追加插图，可在书籍 JSON 中添加可选 `visuals` 数组，每项支持 `{ "url": "https://img.aihes.dev/book/...", "alt": "...", "caption": "...", "afterChapter": 2 }`。

## 本地开发、校验与发布命令

```bash
# 1. 严格校验全部书籍 JSON 与 wishlist.json
npm run validate

# 2. 编译静态站点到 dist/
npm run build

# 3. 运行构建产物自动化验收测试
npm test

# 4. 本地预览（Wrangler Dev）
npm run dev

# 5. 一键校验 + 编译 + 测试 + 直连部署到 Cloudflare（已内置 IPv4 优先与去代理配置）
npm run deploy
```

> 部署脚本内置 `env -u http_proxy -u https_proxy ... NODE_OPTIONS="--no-network-family-autoselection --dns-result-order=ipv4first"`，可规避本机 Node IPv6 连接 Cloudflare 超时与代理干扰。
