export const SITE = {
  title: '每日一书',
  subtitle: '跳出 AI 信息茧房的个人跨学科书库',
  domain: 'https://book.aihes.dev',
  repo: 'https://github.com/aihes/book-aihes-dev',
  owner: '艾贺',
  analyticsSrc: 'https://stats.aihes.dev/t.js',
};

export const CATEGORIES = [
  {
    id: 'history',
    name: '历史与制度',
    seal: '史',
    description: '在长时段制度演进与历史现场里，看见结构如何塑造个体命运',
    accentLight: '#8F382B',
    accentDark: '#DF7A6A',
    tintLight: 'rgba(143, 56, 43, 0.09)',
    tintDark: 'rgba(223, 122, 106, 0.14)',
  },
  {
    id: 'economics',
    name: '经济与社会',
    seal: '经',
    description: '理解真实世界的激励机制、财政约束与社会运行逻辑',
    accentLight: '#2A5472',
    accentDark: '#7AAFD4',
    tintLight: 'rgba(42, 84, 114, 0.09)',
    tintDark: 'rgba(122, 175, 212, 0.14)',
  },
  {
    id: 'psychology',
    name: '心理与认知',
    seal: '心',
    description: '拆解人类直觉、偏见与情绪的底层机制，校准判断力',
    accentLight: '#6A4C75',
    accentDark: '#BA99C7',
    tintLight: 'rgba(106, 76, 117, 0.09)',
    tintDark: 'rgba(186, 153, 199, 0.14)',
  },
  {
    id: 'biography',
    name: '人物传记',
    seal: '传',
    description: '回到真实创业者、学者与行动者的泥泞岁月，拒绝事后神化',
    accentLight: '#8B5A2B',
    accentDark: '#D9A46E',
    tintLight: 'rgba(139, 90, 43, 0.09)',
    tintDark: 'rgba(217, 164, 110, 0.14)',
  },
  {
    id: 'science',
    name: '自然科学',
    seal: '理',
    description: '用演化、物理与生物学的硬规律，重启看待世界的底盘',
    accentLight: '#2A6355',
    accentDark: '#73B9A6',
    tintLight: 'rgba(42, 99, 85, 0.09)',
    tintDark: 'rgba(115, 185, 166, 0.14)',
  },
  {
    id: 'literature',
    name: '文学与科幻',
    seal: '文',
    description: '借由叙事、人情与想象力，保持对具体人的温度与敏锐',
    accentLight: '#7E3F53',
    accentDark: '#D68BA2',
    tintLight: 'rgba(126, 63, 83, 0.09)',
    tintDark: 'rgba(214, 139, 162, 0.14)',
  },
  {
    id: 'philosophy',
    name: '哲学与逻辑',
    seal: '思',
    description: '打磨论证审视、价值追问与独立思考的基本功',
    accentLight: '#475569',
    accentDark: '#9EB0C7',
    tintLight: 'rgba(71, 85, 105, 0.10)',
    tintDark: 'rgba(158, 176, 199, 0.14)',
  },
  {
    id: 'design',
    name: '艺术与设计',
    seal: '艺',
    description: '重新观察器物、空间与交互，训练对日常之美的感知力',
    accentLight: '#9A6728',
    accentDark: '#DFB06E',
    tintLight: 'rgba(154, 103, 40, 0.10)',
    tintDark: 'rgba(223, 176, 110, 0.14)',
  },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id);

export const FORBIDDEN_AI_PATTERNS = [
  /\b(llm|chatgpt|openai|anthropic|claude|gemini|deepseek|midjourney|sora|langchain|rag|vibe\s*coding)\b/i,
  /(ai\s*新闻|ai\s*资讯|大模型周报|技术通稿|提示词工程|prompt\s*工程|agent\s*框架|人工智能新闻)/i,
];
