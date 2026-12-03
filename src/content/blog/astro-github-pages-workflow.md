---
title: 用 Astro 搭建并维护你的 GitHub Pages 站点
description: 记录本站的目录结构、集中配置方式、Markdown 写作规范，以及配合 Cloudflare 绑定自定义域名的实用清单。
pubDate: 2026-12-01
category: 工程指南
tags:
  - Astro
  - GitHub Pages
  - Cloudflare
readingMinutes: 5
featured: true
---

把个人主页与技术博客合二为一之后，日常维护最重要的不是功能堆得多满，而是**写一篇新文章或改一条项目介绍时阻力足够小**。

## 两个高频维护入口

整套站点把会经常改动的信息收敛在两个目录里：

| 目标操作 | 对应文件或目录 | 说明 |
| :--- | :--- | :--- |
| 修改个人简介、项目清单、社交链接或背景场景 | `src/data/site.ts` | 强类型集中配置，改完自动同步主页、项目页、关于页与页脚 |
| 发布新的博客文章 | `src/content/blog/*.md` | 支持标准 Markdown 与 MDX，自动进入归档、搜索与 RSS |

### 新建一篇文章的 Frontmatter 模板

在 `src/content/blog/` 下新建任意 `.md` 文件，顶部按如下格式声明元信息即可：

```yaml
---
title: 文章标题
description: 一两句清晰的摘要，会展示在列表与 SEO 描述中
pubDate: 2026-12-03
category: 工程笔记
tags:
  - TypeScript
  - Architecture
readingMinutes: 5
---
```

如果文章还在打草稿，只需加上 `draft: true`，构建时会自动过滤，不会提前发布到线上。

## 本地预览与自动部署

本地开发与上线前校验只需三条命令：

```bash
npm run dev     # 启动本地开发服务器
npm run check   # 执行 Astro + TypeScript 类型检查
npm run build   # 构建纯静态产物到 dist/
```

仓库内置了 `.github/workflows/deploy.yml`。每次推送到 `main` 分支后，GitHub Actions 会自动安装依赖、构建 `dist/` 并部署到 GitHub Pages。

## 自定义域名与 Cloudflare 注意事项

因为构建产物来自 `dist/`，我们把自定义域名文件放到了 `public/CNAME`（内容为 `brinkzee.me`），确保每次构建都会原样输出到发布根目录，不会出现部署后域名掉绑定的情况。

如果你同时使用 Cloudflare 代理 DNS，首次在 GitHub Pages 勾选 **Enforce HTTPS** 时可以留意两点：

1. 先把 Cloudflare 中 `@` 与 `www` 记录的代理状态临时切为 **DNS only（灰云）**，等 GitHub Pages 完成证书签发。
2. 重新开启代理（小黄云）后，将 Cloudflare 的 SSL/TLS 加密模式设为 **Full (strict)**，避免出现循环重定向。
