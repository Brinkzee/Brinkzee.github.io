# 需求验收契约：Brinkzee.github.io 液态玻璃个人主页 + 博客

## 1. 产品目标
将 `Brinkzee/Brinkzee.github.io`（自定义域名 `brinkzee.me`）构建为 **主页 + 博客二合一** 的现代静态网站，深度复刻并工程化升级 `xiaofangstudio/liquid-glass-web` 的 Apple Liquid Glass 液态玻璃光学引擎与交互动效。

## 2. 技术与部署边界
- **框架**：Astro + TypeScript（严格模式）+ Markdown/MDX Content Collections + RSS + Sitemap。
- **部署**：GitHub Actions（`.github/workflows/deploy.yml`）自动构建 `dist/` 发布至 GitHub Pages，并通过 `public/CNAME` 永久保留 `brinkzee.me` 绑定。
- **写作与配置**：
  - 个人资料、社交链接、精选项目、背景场景集中配置于 `src/data/site.ts`。
  - 博客文章位于 `src/content/blog/*.md(x)`，支持 frontmatter（title、description、pubDate、tags、featured、readingMinutes）、Shiki 代码高亮、自动目录（TOC）与站内实时检索。

## 3. 液态玻璃视觉与交互验收标准
- **真实折射引擎（Chromium）**：完整移植内缩 `roundedRectSDF(0.3, 0.2, rad)` + `smoothStep` 位移贴图 + `maxScale *= 0.5` 归一化 + `SVG <feImage result=...>` + `<feDisplacementMap>` + `backdrop-filter: url(#filter) blur(...) contrast(1.2) brightness(1.05) saturate(1.1)`；针对卡片/导航做离屏低分辨率贴图缩放优化保证 60fps；非 Chromium 浏览器优雅降级为高通透毛玻璃。
- **物理动效与光照互通**：
  - 核心胶囊按钮与导航项支持果冻按压（`scale(1.05, 0.93)` + 底部内阴影加深 + 按住局部定向拉伸）、`exp(-5t)cos(9t)` 500ms 弹簧回弹、体积光脉冲以及邻近玻璃 `.lit-glow` 受光联动。
  - 提供 3 套高对比沉浸场景壁纸一键切换（雪山云海 / 金秋丁达尔 / 极光峡湾，带 `localStorage` 持久化）+ 可拖拽惯性滑行的液态玻璃光学观察透镜（支持开关收纳，不遮挡长文阅读）。
- **四态与无障碍**：
  - 支持文章搜索与标签筛选的正常态、空结果态（含一键重置）、404 页面态；
  - 严格遵守 `@media (prefers-reduced-motion: reduce)`；
  - 长文阅读区采用高对比柔和玻璃面保证 WCAG AA 可读性，正文排版 `<= 65ch`，移动端 `390x844` 零横向溢出。
