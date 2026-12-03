# Architectural Decisions — Brinkzee.github.io

## [2026-12-03] Astro Static Architecture + Engineered Liquid Glass Optics
- **结论**：`Brinkzee/Brinkzee.github.io` 采用 Astro 7 静态站点 + Markdown/MDX Content Collections（`src/content/blog/`）+ `public/CNAME`（`brinkzee.me`）+ GitHub Actions 自动部署；前端采用双层玻璃材质（交互胶囊/按钮/透镜用真实 SVG SDF 位移折射，长文阅读区用高对比柔和玻璃）。
- **理由**：兼顾 Markdown 博客低摩擦写作与 `xiaofangstudio/liquid-glass-web` 的 Apple Liquid Glass 真实边缘折射体验，同时避免大面积强折射影响长文可读性与帧率。
- **不可回滚约束**：`[PIN]` 1) 保留 `public/CNAME` 为 `brinkzee.me`，避免 GitHub Actions 构建覆盖导致自定义域名掉绑定；2) `liquid-glass-engine.ts` 的内缩 SDF（`0.3/0.2`）、`maxScale *= 0.5` 归一化、`<feImage result>` 显式命名与降采样逻辑不可回退为满幅 SDF，且必须保留非 Chromium 毛玻璃降级与 `prefers-reduced-motion` 尊重。
