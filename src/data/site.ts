export interface SocialLink {
  label: string;
  href: string;
  handle: string;
}

export interface ProjectItem {
  name: string;
  tagline: string;
  description: string;
  stack: string;
  year: string;
  repoUrl: string;
  demoUrl?: string;
  featured?: boolean;
}

export interface BackdropScene {
  id: 'alpine' | 'autumn' | 'mist';
  label: string;
  image: string;
  accent: string;
  accentGlow: string;
  caption: string;
}

export const SITE = {
  title: 'Brinkzee',
  fullTitle: 'Brinkzee · 个人主页与技术博客',
  author: 'Guo Jinchen (Brinkzee)',
  handle: '@Brinkzee',
  domain: 'brinkzee.me',
  siteUrl: 'https://brinkzee.me',
  repoUrl: 'https://github.com/Brinkzee/Brinkzee.github.io',
  role: '全栈工程师与界面光学探索者',
  heroHeadline: '写克制的系统，也雕琢有质感的界面。',
  heroSummary: '记录 TypeScript 全栈工程、AI 工作流与浏览器实时光学渲染的实践笔记。',
  aboutLead:
    '你好，我是 Brinkzee（Guo Jinchen）。关注 TypeScript 全栈架构、AI Agent 工程化与原生 Web 图形交互。这里是我安放开源实验、长文笔记与灵感切片的自留地。',
  aboutParagraphs: [
    '我喜欢把复杂的技术拆解成干净、可复用的底层原语：后端追求明确的数据契约与低延迟，前端则着迷于把物理直觉带回浏览器界面。',
    '本站以 Astro 构建并托管于 GitHub Pages，核心交互控件基于内缩圆角矩形 SDF 位移贴图与 SVG feDisplacementMap 实现实时液态玻璃折射，兼顾长文阅读的清晰对比度与光学趣味。',
  ],
  focusAreas: [
    {
      title: 'TypeScript 全栈架构',
      detail: '类型安全的接口契约、高性能数据建模与可维护的组件边界。',
    },
    {
      title: 'AI Agent 与工具链',
      detail: '多代理协同编排、上下文工程以及面向开发者的本地提效工具。',
    },
    {
      title: 'Web 图形与微交互',
      detail: 'SVG 滤镜折射、弹簧阻尼物理动效与零冗余依赖的现代 CSS 特性。',
    },
  ],
  socials: [
    {
      label: 'GitHub',
      href: 'https://github.com/Brinkzee',
      handle: 'github.com/Brinkzee',
    },
    {
      label: '网站域名',
      href: 'https://brinkzee.me',
      handle: 'brinkzee.me',
    },
    {
      label: 'RSS 订阅',
      href: '/rss.xml',
      handle: 'brinkzee.me/rss.xml',
    },
  ] satisfies SocialLink[],
} as const;

export const SCENES: BackdropScene[] = [
  {
    id: 'alpine',
    label: '雪山云海',
    image: '/images/scenes/alpine.jpg',
    accent: '#8cc8ff',
    accentGlow: 'rgba(140, 200, 255, 0.34)',
    caption: '冷冽高对比山脊与云海，最容易看清玻璃边缘的折射弯折与色散边界。',
  },
  {
    id: 'autumn',
    label: '金秋森光',
    image: '/images/scenes/autumn.jpg',
    accent: '#ffbe73',
    accentGlow: 'rgba(255, 190, 115, 0.34)',
    caption: '斜射的暖橙丁达尔林间光束，让液态透镜呈现出温润的光学放大感。',
  },
  {
    id: 'mist',
    label: '晨雾松林',
    image: '/images/scenes/mist.jpg',
    accent: '#7ce3be',
    accentGlow: 'rgba(124, 227, 190, 0.32)',
    caption: '青绿薄雾与斜光林影，长时间阅读技术文章时视觉更柔和沉静。',
  },
];

export const PROJECTS: ProjectItem[] = [
  {
    name: 'Brinkzee.github.io',
    tagline: '基于实时 SDF 折射引擎的液态玻璃主页与静态博客',
    description:
      '参考 liquid-glass-web 与 Apple Liquid Glass 动效规范，使用 Astro + SVG 位移贴图构建，支持多光影背景切换、果冻按压回弹、邻近玻璃光照互通与 Markdown 博客工作流。',
    stack: 'Astro · TypeScript · SVG Filter · Markdown',
    year: '2026',
    repoUrl: 'https://github.com/Brinkzee/Brinkzee.github.io',
    demoUrl: 'https://brinkzee.me',
    featured: true,
  },
  {
    name: 'Liquid Glass Optics Kit',
    tagline: '零依赖浏览器实时液态玻璃光学与果冻物理引擎',
    description:
      '将内缩 roundedRectSDF 位移贴图采样、离屏 Canvas 降采样优化、springEase 阻尼回弹、轮廓体积光与跨元素受光层封装为可复用 TypeScript 模块，并内建非 Chromium 降级方案。',
    stack: 'TypeScript · Canvas 2D · SVG feDisplacementMap',
    year: '2026',
    repoUrl: 'https://github.com/Brinkzee/Brinkzee.github.io',
    featured: true,
  },
  {
    name: 'Agentic Workflow Lab',
    tagline: '面向全栈工程的多代理协作与自动化验证实验场',
    description:
      '探索需求契约锁定、代码图谱索引、跨模型对抗式审查与自动化视觉回归的研发提效实践，记录可复用的工程范式与避坑笔记。',
    stack: 'TypeScript · Node.js · CLI Automation',
    year: '2026',
    repoUrl: 'https://github.com/Brinkzee',
    featured: true,
  },
];
