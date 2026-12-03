# Brinkzee.github.io (`brinkzee.me`)

基于 **Astro** 构建的 **液态玻璃（Liquid Glass）** 个人主页与技术博客二合一站点。

核心光学折射与物理动效参考并重构自 [xiaofangstudio/liquid-glass-web](https://github.com/xiaofangstudio/liquid-glass-web) 与 [shuding/liquid-glass](https://github.com/shuding/liquid-glass)（MIT）：

- **实时液态折射**：内缩圆角矩形 SDF 位移贴图 + SVG `<feImage>` / `<feDisplacementMap>` + `backdrop-filter: url(#filter)`（非 Chromium 浏览器自动优雅降级为高通透毛玻璃）。
- **果冻物理与光照互通**：胶囊按钮压扁下陷、按住定向鼓出、`exp(-5t)·cos(9t)` 500ms 阻尼回弹、轮廓体积光脉冲与邻近玻璃受光联动。
- **沉浸光影舞台与观察透镜**：内置 3 套高对比光影场景一键切换（雪山云海 / 金秋森光 / 晨雾松林，持久化记忆）+ 可拖拽惯性滑行液态玻璃透镜。
- **现代化静态博客**：`src/content/blog/` 原生 Markdown/MDX 写作、Shiki 代码高亮、阅读进度条、文章目录（TOC）、站内实时搜索与分类筛选、RSS 订阅与 Sitemap。

## 本地开发

```bash
npm install
npm run dev      # 启动本地开发服务器
npm run check    # Astro + TypeScript 严格类型校验
npm run build    # 构建静态站点至 dist/
npm run preview  # 本地预览构建产物
```

## 内容定制

- **个人资料、项目列表与场景配置**：编辑 `src/data/site.ts`
- **新增博客文章**：在 `src/content/blog/` 下添加 `.md` 或 `.mdx` 文件
- **自定义域名**：保留在 `public/CNAME`（`brinkzee.me`），构建时自动输出到 `dist/CNAME`

## 自动部署

仓库已包含 `.github/workflows/deploy.yml`。在 GitHub 仓库 **Settings → Pages → Build and deployment** 中将 **Source** 设为 **GitHub Actions**，之后推送到 `main` 分支即自动构建并发布上线。
