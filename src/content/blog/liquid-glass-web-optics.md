---
title: 在浏览器里实现真实液态玻璃折射与果冻物理
description: 拆解内缩 SDF 位移贴图、SVG feDisplacementMap 实时折射、弹簧阻尼回弹与跨元素光照互通的工程实现。
pubDate: 2026-12-03
category: 光学与前端
tags:
  - Liquid Glass
  - SVG Filter
  - Web 动效
readingMinutes: 6
featured: true
---

很多人以为 Web 上的毛玻璃效果只是 `backdrop-filter: blur(20px)` 再叠一层半透明白色。但真正让人眼前一亮的液态玻璃（Liquid Glass），核心并不是模糊，而是**边缘折射**与**物理反馈**。

本站的交互控件参考了 [xiaofangstudio/liquid-glass-web](https://github.com/xiaofangstudio/liquid-glass-web) 与 [shuding/liquid-glass](https://github.com/shuding/liquid-glass) 的核心算法，并针对多页面博客场景做了性能与兼容性工程化重构。

## 为什么传统毛玻璃像塑料片

普通的 `blur()` 对整个容器做均匀高斯模糊，没有焦距变化，也没有边缘的光学弯折。要模拟透明玻璃压在背景上时的真实折射，需要让背景像素按距离边缘的位置发生非线性偏移：

- **中心区域保持平坦**：有轻微放大感，保证文字清晰可读。
- **边缘一圈强烈弯折**：背景里的山脊线或光束穿过边缘时，会产生清晰的错位与微弱色散。

在 Chromium 内核浏览器中，可以直接把 SVG 滤镜挂到 `backdrop-filter` 上：

```css
backdrop-filter: url(#lg-1_filter) blur(0.35px) contrast(1.18) brightness(1.05) saturate(1.12);
```

## 内缩 SDF 与位移贴图归一化

折射的几何轮廓来自内缩的圆角矩形有向距离场（Signed Distance Field）：

```ts
function roundedRectSDF(x: number, y: number, w: number, h: number, r: number): number {
  const qx = Math.abs(x) - w + r;
  const qy = Math.abs(y) - h + r;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r;
}

const d = roundedRectSDF(ix, iy, 0.3, 0.2, radius);
const disp = smoothStep(0.8, 0, d - 0.15 / edge / strength);
const s = smoothStep(0, 1, disp);
```

这里有两个极易踩坑的细节：

1. **SDF 宽高必须内缩（0.3 / 0.2）**。如果写成 `0.5 / 0.5` 撑满元素，内部位移场几乎全为 1，归一化之后 `scale` 趋近于 0，折射会彻底消失。
2. **`maxScale` 折半后再写回 `feDisplacementMap`**。原始偏移向量按 `maxScale * 0.5` 映射到 Canvas 的 R/G 通道（以 0.5 为零位移中性点），并在 `<feImage>` 上显式声明 `result` 属性供 `<feDisplacementMap in2="...">` 引用。

### 博客场景下的性能改造

在展示页里只有寥寥几个小透镜，逐像素计算全尺寸 Canvas 压力不大；但在真实网站里，导航栏和按钮会随窗口缩放频繁触发 `ResizeObserver`。

因为 `smoothStep` 产生的位移场非常平滑，我们把 Canvas 采样分辨率上限收敛在 `180px` 以内，再通过 `<feImage preserveAspectRatio="none">` 拉伸匹配真实 DOM 尺寸，计算耗时下降一个数量级，同时保持完全一致的边缘弯曲观感。

## 果冻按压、体积光与邻近照亮

只有静态折射还不够「液态」。当你按下页面里的胶囊按钮或拖动悬浮透镜时，物理层同时发生三件事：

- **压扁下陷与局部鼓出**：按下时横向略微变宽、纵向压扁（`scale(1.04, 0.94)`），并把 `transform-origin` 移到指针反侧 28% 处，拖动时按钮会顺着手指方向局部拉长。
- **单周期阻尼弹簧回弹**：松手后用 `springEase(t) = 1 - Math.exp(-5 * t) * Math.cos(9 * t)` 在 500ms 内完成一次克制的过冲回弹。
- **跨元素光照互通**：按钮按下或透镜快速滑行时，根据中心距向周围玻璃派发受光坐标（`--lx`、`--ly`）与衰减强度，让邻近玻璃表面同步泛起高光。

你可以随时点击页面右上角的「透镜」按钮，把圆形液态透镜拖到文字或山脊线条上方，亲眼观察实时像素弯折的效果。
