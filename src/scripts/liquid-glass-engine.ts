/**
 * Liquid Glass Web Engine (TypeScript Engineering Edition)
 *
 * Adapted from xiaofangstudio/liquid-glass-web & shuding/liquid-glass (MIT).
 * Key engineering improvements:
 * 1. Properly sets `result` on <feImage> and standard `href` (with xlink fallback)
 *    so <feDisplacementMap> reliably resolves the displacement map in Chromium.
 * 2. Downsamples displacement map generation to a capped logical grid (<= 192px)
 *    while preserving exact physical aspect ratio via `preserveAspectRatio="none"`,
 *    keeping resize & press updates silky smooth at 60fps.
 * 3. Automatically detects Chromium SVG `backdrop-filter: url(#...)` support and
 *    falls back cleanly to luminous frosted glass on Firefox / Safari.
 * 4. Honors `prefers-reduced-motion: reduce` for jelly physics, volumetric flashes,
 *    and inertial glide.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK_NS = 'http://www.w3.org/1999/xlink';

export interface GlassOptions {
  refraction?: number;
  edge?: number;
  radius?: number;
  blur?: number;
  tint?: number;
  interactive?: boolean;
  draggable?: boolean;
  volumetric?: boolean;
}

interface GlassEntry {
  el: HTMLElement;
  glow: HTMLElement | null;
  update: () => void;
  setStrength: (strength: number) => void;
  destroy: () => void;
}

const DEFAULTS = {
  refraction: 1.0,
  edge: 1.0,
  radius: 0.6,
  blur: 0.35,
  tint: 0.1,
};

const REST_SHADOW =
  '0 8px 24px rgba(0, 0, 0, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.42), inset 0 -10px 22px rgba(0, 0, 0, 0.14)';

const PRESS_SHADOW =
  '0 3px 10px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.65), inset 0 8px 18px rgba(0, 0, 0, 0.2), 0 0 22px 4px rgba(255, 255, 255, 0.52), 0 0 54px 10px rgba(255, 255, 255, 0.24)';

let uidCounter = 0;
let sharedSvgRoot: SVGSVGElement | null = null;
let sharedDefs: SVGDefsElement | null = null;
const registeredGlass: GlassEntry[] = [];
const cleanupCallbacks: Array<() => void> = [];

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function supportsSvgBackdropFilter(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isChromium =
    /Chrome|Chromium|Edg|OPR|Brave/i.test(ua) && !/Firefox|FxiOS/i.test(ua);
  const supportsBackdrop =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    (CSS.supports('backdrop-filter', 'blur(1px)') ||
      CSS.supports('-webkit-backdrop-filter', 'blur(1px)'));
  return isChromium && supportsBackdrop;
}

function smoothStep(a: number, b: number, t: number): number {
  const n = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return n * n * (3 - 2 * n);
}

function roundedRectSDF(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): number {
  const qx = Math.abs(x) - w + r;
  const qy = Math.abs(y) - h + r;
  return (
    Math.min(Math.max(qx, qy), 0) +
    Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) -
    r
  );
}

function springEase(t: number): number {
  return 1 - Math.exp(-5 * t) * Math.cos(9 * t);
}

function ensureSvgRoot(): SVGDefsElement {
  if (sharedSvgRoot && sharedDefs && document.body.contains(sharedSvgRoot)) {
    return sharedDefs;
  }
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.dataset.liquidGlassDefs = 'true';
  svg.style.cssText =
    'position:fixed;width:0;height:0;top:0;left:0;pointer-events:none;overflow:hidden;';

  const defs = document.createElementNS(SVG_NS, 'defs');
  svg.appendChild(defs);
  document.body.appendChild(svg);

  sharedSvgRoot = svg;
  sharedDefs = defs;
  return defs;
}

function ensureGlowLayer(el: HTMLElement): HTMLElement {
  let glow = el.querySelector<HTMLElement>(':scope > .lg-lit-glow');
  if (!glow) {
    glow = document.createElement('span');
    glow.className = 'lg-lit-glow';
    glow.setAttribute('aria-hidden', 'true');
    el.appendChild(glow);
  }
  return glow;
}

function setLit(el: HTMLElement, cx: number, cy: number, intensity: number): void {
  const entry = registeredGlass.find((item) => item.el === el);
  const glow = entry?.glow;
  if (!glow) return;
  if (intensity <= 0.02) {
    glow.style.opacity = '0';
    return;
  }
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return;
  const lx = ((cx - r.left) / r.width) * 100;
  const ly = ((cy - r.top) / r.height) * 100;
  glow.style.setProperty('--lx', `${lx.toFixed(1)}%`);
  glow.style.setProperty('--ly', `${ly.toFixed(1)}%`);
  glow.style.opacity = Math.min(1, intensity).toFixed(2);
}

function illuminateNeighbors(
  sourceEl: HTMLElement,
  cx: number,
  cy: number,
  radius: number,
  baseIntensity: number
): void {
  if (prefersReducedMotion()) return;
  for (const item of registeredGlass) {
    if (item.el === sourceEl) continue;
    const r = item.el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const dist = Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy);
    const falloff = Math.max(0, 1 - dist / radius);
    setLit(item.el, cx, cy, baseIntensity * falloff);
  }
}

function clearNeighborLights(sourceEl?: HTMLElement): void {
  for (const item of registeredGlass) {
    if (item.el !== sourceEl) {
      setLit(item.el, 0, 0, 0);
    }
  }
}

function emitVolumetricLight(el: HTMLElement): void {
  if (prefersReducedMotion()) return;
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return;

  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const rx = Math.max(120, r.width * 1.4);
  const ry = Math.max(96, r.height * 2.1);

  const pulse = document.createElement('div');
  pulse.setAttribute('aria-hidden', 'true');
  pulse.style.cssText = [
    'position:fixed',
    'pointer-events:none',
    'z-index:65',
    'border-radius:999px',
    `left:${cx - rx}px`,
    `top:${cy - ry}px`,
    `width:${rx * 2}px`,
    `height:${ry * 2}px`,
    'background:radial-gradient(ellipse at center, rgba(255,255,255,0.68) 0%, rgba(255,255,255,0.2) 38%, transparent 68%)',
    'mix-blend-mode:screen',
    'opacity:0.95',
    'transform:scale(0.42)',
    'transition:opacity 0.95s ease-out, transform 1.25s cubic-bezier(0.16, 1, 0.3, 1)',
  ].join(';');

  document.body.appendChild(pulse);
  requestAnimationFrame(() => {
    pulse.style.transform = 'scale(1.18)';
    pulse.style.opacity = '0';
    window.setTimeout(() => pulse.remove(), 1300);
  });
}

function applyJellyTransform(
  el: HTMLElement,
  k: number,
  deg: number,
  tx = 0,
  ty = 0
): void {
  let transform = `translate3d(${tx}px, ${ty}px, 0)`;
  if (Math.abs(k) >= 0.001) {
    transform += ` rotate(${deg}deg) scale(${1 + k}, ${1 - k * 0.45}) rotate(${-deg}deg)`;
  }
  el.style.transform = transform;
}

function jellyRebound(
  el: HTMLElement,
  amplitude: number,
  duration = 500,
  onDone?: () => void,
  tx = 0,
  ty = 0
): void {
  if (prefersReducedMotion()) {
    el.style.transform = '';
    el.style.transformOrigin = '50% 50%';
    onDone?.();
    return;
  }

  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    const val = amplitude * (1 - springEase(t));
    applyJellyTransform(el, val, 0, tx, ty);
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      el.style.transform = '';
      el.style.transformOrigin = '50% 50%';
      onDone?.();
    }
  };
  requestAnimationFrame(step);
}

function buildSvgRefraction(
  el: HTMLElement,
  opts: Required<Pick<GlassOptions, 'refraction' | 'edge' | 'radius' | 'blur' | 'tint'>>
): GlassEntry {
  const glow = ensureGlowLayer(el);
  const canRefract = supportsSvgBackdropFilter();

  if (!canRefract) {
    el.dataset.lgMode = 'fallback';
    el.style.backdropFilter = `blur(${Math.max(14, opts.blur * 20)}px) saturate(1.45) brightness(1.06)`;
    (el.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter =
      el.style.backdropFilter;
    return {
      el,
      glow,
      update: () => {},
      setStrength: () => {},
      destroy: () => {},
    };
  }

  const defs = ensureSvgRoot();
  const fid = `lg-${++uidCounter}`;
  const mapId = `${fid}_map`;

  const filter = document.createElementNS(SVG_NS, 'filter');
  filter.setAttribute('id', `${fid}_filter`);
  filter.setAttribute('filterUnits', 'userSpaceOnUse');
  filter.setAttribute('color-interpolation-filters', 'sRGB');
  filter.setAttribute('x', '0');
  filter.setAttribute('y', '0');

  const feImage = document.createElementNS(SVG_NS, 'feImage');
  feImage.setAttribute('result', mapId);
  feImage.setAttribute('preserveAspectRatio', 'none');

  const feDisp = document.createElementNS(SVG_NS, 'feDisplacementMap');
  feDisp.setAttribute('in', 'SourceGraphic');
  feDisp.setAttribute('in2', mapId);
  feDisp.setAttribute('xChannelSelector', 'R');
  feDisp.setAttribute('yChannelSelector', 'G');

  filter.appendChild(feImage);
  filter.appendChild(feDisp);
  defs.appendChild(filter);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  let strength = 1;
  let lastW = 0;
  let lastH = 0;
  let lastStrength = 0;

  const update = (force = false) => {
    const rect = el.getBoundingClientRect();
    const W = Math.max(2, Math.round(rect.width));
    const H = Math.max(2, Math.round(rect.height));

    if (!force && W === lastW && H === lastH && strength === lastStrength) {
      return;
    }
    lastW = W;
    lastH = H;
    lastStrength = strength;

    // Sample on a capped logical grid for 60fps performance while keeping exact aspect ratio
    const maxSample = 180;
    const scaleDown = Math.min(1, maxSample / Math.max(W, H));
    const cw = Math.max(24, Math.round(W * scaleDown));
    const ch = Math.max(24, Math.round(H * scaleDown));

    canvas.width = cw;
    canvas.height = ch;

    filter.setAttribute('width', String(W));
    filter.setAttribute('height', String(H));
    feImage.setAttribute('width', String(W));
    feImage.setAttribute('height', String(H));

    if (!ctx) return;

    const imgData = new Uint8ClampedArray(cw * ch * 4);
    const raw = new Float32Array(cw * ch * 2);
    let maxScale = 0;
    let rIdx = 0;

    for (let y = 0; y < ch; y++) {
      const iy = y / ch - 0.5;
      for (let x = 0; x < cw; x++) {
        const ix = x / cw - 0.5;
        // Inset SDF (0.3 / 0.2) creates Apple's signature flat magnified core + curved refractive rim
        const d = roundedRectSDF(ix, iy, 0.3, 0.2, opts.radius);
        const disp = smoothStep(0.8, 0, d - 0.15 / opts.edge / strength);
        const s = smoothStep(0, 1, disp);
        const dx = (ix * s + 0.5) * W - (x / cw) * W;
        const dy = (iy * s + 0.5) * H - (y / ch) * H;
        const absMax = Math.max(Math.abs(dx), Math.abs(dy));
        if (absMax > maxScale) maxScale = absMax;
        raw[rIdx++] = dx;
        raw[rIdx++] = dy;
      }
    }

    // Halve maxScale to match shuding/liquid-glass optical feel
    maxScale = Math.max(0.001, maxScale * 0.5);

    let pIdx = 0;
    for (let i = 0; i < imgData.length; i += 4) {
      const r = raw[pIdx++] / maxScale + 0.5;
      const g = raw[pIdx++] / maxScale + 0.5;
      imgData[i] = Math.max(0, Math.min(255, Math.round(r * 255)));
      imgData[i + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
      imgData[i + 2] = 0;
      imgData[i + 3] = 255;
    }

    ctx.putImageData(new ImageData(imgData, cw, ch), 0, 0);
    const dataUrl = canvas.toDataURL();
    feImage.setAttribute('href', dataUrl);
    feImage.setAttributeNS(XLINK_NS, 'href', dataUrl);
    feDisp.setAttribute('scale', (maxScale * opts.refraction).toFixed(2));

    const filterCss = `url(#${fid}_filter) blur(${opts.blur}px) contrast(1.18) brightness(1.05) saturate(1.12)`;
    el.dataset.lgMode = 'refract';
    el.style.backdropFilter = filterCss;
    (el.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter =
      filterCss;
  };

  update(true);

  let resizeRaf = 0;
  const ro = new ResizeObserver(() => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => update(false));
  });
  ro.observe(el);

  return {
    el,
    glow,
    update: () => update(true),
    setStrength: (next: number) => {
      strength = next;
      update(false);
    },
    destroy: () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      ro.disconnect();
      filter.remove();
    },
  };
}

function attachJellyButtonInteraction(
  el: HTMLElement,
  entry: GlassEntry,
  enableVolumetric: boolean
): () => void {
  let pressed = false;
  let lastPull = 0.08;

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pressed = true;
    lastPull = 0.09;

    if (!prefersReducedMotion()) {
      el.style.boxShadow = PRESS_SHADOW;
      el.style.transformOrigin = '50% 50%';
      el.style.transform = 'scale(1.04, 0.94)';
      entry.setStrength(1.25);
      if (enableVolumetric) {
        emitVolumetricLight(el);
      }
      illuminateNeighbors(el, e.clientX, e.clientY, 640, 0.92);
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!pressed || prefersReducedMotion()) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > 4) {
      const ux = dx / dist;
      const uy = dy / dist;
      const k = Math.min(0.12, dist / 950);
      lastPull = Math.max(0.08, k * 1.15);
      // Offset transform-origin to opposite side of pointer for directional jelly bulge
      el.style.transformOrigin = `${(50 - ux * 28).toFixed(1)}% ${(50 - uy * 28).toFixed(1)}%`;
      el.style.transform = `translate3d(${(ux * k * 20).toFixed(1)}px, ${(uy * k * 20).toFixed(1)}px, 0) scale(${(1.04 * (1 + k)).toFixed(3)}, ${(0.94 * (1 + k * 0.65)).toFixed(3)})`;
      illuminateNeighbors(el, e.clientX, e.clientY, 680, 0.95);
    }
  };

  const release = () => {
    if (!pressed) return;
    pressed = false;
    entry.setStrength(1);
    el.style.boxShadow = '';
    clearNeighborLights(el);
    jellyRebound(el, lastPull, 500);
  };

  el.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  return () => {
    el.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', release);
    window.removeEventListener('pointercancel', release);
  };
}

function attachFluidDraggable(el: HTMLElement, entry: GlassEntry): () => void {
  const state = {
    active: false,
    sx: 0,
    sy: 0,
    bx: 0,
    by: 0,
    tx: 0,
    ty: 0,
    lx: 0,
    ly: 0,
    lt: 0,
    vx: 0,
    vy: 0,
    raf: 0,
  };

  const clampPosition = (left: number, top: number) => {
    const margin = 12;
    const maxX = Math.max(margin, window.innerWidth - el.offsetWidth - margin);
    const maxY = Math.max(margin, window.innerHeight - el.offsetHeight - margin);
    return {
      x: Math.max(margin, Math.min(maxX, left)),
      y: Math.max(margin, Math.min(maxY, top)),
    };
  };

  const renderMotion = (vx: number, vy: number, px: number, py: number) => {
    const speed = Math.hypot(vx, vy);
    const k = prefersReducedMotion() ? 0 : Math.min(0.16, speed / 420);
    const deg = speed > 0.5 ? (Math.atan2(vy, vx) * 180) / Math.PI : 0;
    applyJellyTransform(el, k, deg, state.tx, state.ty);

    if (!prefersReducedMotion()) {
      const glow = Math.min(0.85, speed / 26);
      el.style.boxShadow = `${REST_SHADOW}, 0 0 ${(18 + speed * 2.1).toFixed(1)}px rgba(255, 255, 255, ${(0.14 + glow * 0.48).toFixed(2)})`;
      illuminateNeighbors(el, px, py, 480, Math.max(0.28, glow));
    }
  };

  const bakePosition = () => {
    const clamped = clampPosition(state.bx + state.tx, state.by + state.ty);
    el.style.left = `${clamped.x}px`;
    el.style.top = `${clamped.y}px`;
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    el.style.transform = '';
    state.tx = 0;
    state.ty = 0;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    state.active = true;
    if (state.raf) cancelAnimationFrame(state.raf);
    const rect = el.getBoundingClientRect();
    state.sx = e.clientX;
    state.sy = e.clientY;
    state.bx = rect.left;
    state.by = rect.top;
    state.tx = 0;
    state.ty = 0;
    state.lx = e.clientX;
    state.ly = e.clientY;
    state.lt = performance.now();
    state.vx = 0;
    state.vy = 0;
    el.style.left = `${rect.left}px`;
    el.style.top = `${rect.top}px`;
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }
    entry.setStrength(1.25);
    e.preventDefault();
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!state.active) return;
    state.tx = e.clientX - state.sx;
    state.ty = e.clientY - state.sy;
    const now = performance.now();
    const dt = Math.max(1, now - state.lt);
    state.vx = state.vx * 0.7 + ((e.clientX - state.lx) / dt) * 16 * 0.3;
    state.vy = state.vy * 0.7 + ((e.clientY - state.ly) / dt) * 16 * 0.3;
    state.lx = e.clientX;
    state.ly = e.clientY;
    state.lt = now;
    renderMotion(state.vx, state.vy, e.clientX, e.clientY);
  };

  const onPointerUp = () => {
    if (!state.active) return;
    state.active = false;
    entry.setStrength(1);
    clearNeighborLights(el);
    if (state.raf) cancelAnimationFrame(state.raf);

    if (prefersReducedMotion()) {
      el.style.boxShadow = '';
      bakePosition();
      return;
    }

    const glide = () => {
      state.vx *= 0.94;
      state.vy *= 0.94;
      state.tx += state.vx;
      state.ty += state.vy;

      const candidate = clampPosition(state.bx + state.tx, state.by + state.ty);
      if (candidate.x !== state.bx + state.tx) {
        state.tx = candidate.x - state.bx;
        state.vx *= -0.45;
      }
      if (candidate.y !== state.by + state.ty) {
        state.ty = candidate.y - state.by;
        state.vy *= -0.45;
      }

      const speed = Math.hypot(state.vx, state.vy);
      if (speed > 0.45) {
        renderMotion(
          state.vx,
          state.vy,
          candidate.x + el.offsetWidth / 2,
          candidate.y + el.offsetHeight / 2
        );
        state.raf = requestAnimationFrame(glide);
      } else {
        state.raf = 0;
        el.style.boxShadow = '';
        jellyRebound(
          el,
          Math.min(0.1, speed / 40 + 0.045),
          500,
          bakePosition,
          state.tx,
          state.ty
        );
      }
    };
    state.raf = requestAnimationFrame(glide);
  };

  const onResize = () => {
    if (!el.style.left || el.style.left === 'auto') return;
    const rect = el.getBoundingClientRect();
    const clamped = clampPosition(rect.left, rect.top);
    el.style.left = `${clamped.x}px`;
    el.style.top = `${clamped.y}px`;
  };

  el.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('resize', onResize);

  return () => {
    if (state.raf) cancelAnimationFrame(state.raf);
    el.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    window.removeEventListener('resize', onResize);
  };
}

export function destroyLiquidGlass(): void {
  while (cleanupCallbacks.length > 0) {
    cleanupCallbacks.pop()?.();
  }
  while (registeredGlass.length > 0) {
    registeredGlass.pop()?.destroy();
  }
}

export function initLiquidGlass(root: ParentNode = document): void {
  destroyLiquidGlass();

  const elements = root.querySelectorAll<HTMLElement>('[data-liquid-glass]');
  elements.forEach((el) => {
    const preset = el.dataset.liquidGlass || 'surface';
    const isLens = preset === 'lens';
    const isButton = preset === 'button' || preset === 'nav';

    const refraction = Number(
      el.dataset.lgRefraction ?? (isLens ? 1.15 : isButton ? 0.92 : 0.72)
    );
    const edge = Number(el.dataset.lgEdge ?? (isLens ? 1.05 : 1.0));
    const radius = Number(el.dataset.lgRadius ?? (isLens ? 0.6 : 0.56));
    const blur = Number(el.dataset.lgBlur ?? (isLens ? 0.25 : isButton ? 0.45 : 2.5));
    const tint = Number(el.dataset.lgTint ?? DEFAULTS.tint);

    const entry = buildSvgRefraction(el, {
      refraction,
      edge,
      radius,
      blur,
      tint,
    });
    registeredGlass.push(entry);

    if (el.hasAttribute('data-lg-jelly') || isButton) {
      const volumetric = el.dataset.lgVolumetric !== 'false';
      cleanupCallbacks.push(attachJellyButtonInteraction(el, entry, volumetric));
    }

    if (el.hasAttribute('data-lg-drag') || isLens) {
      cleanupCallbacks.push(attachFluidDraggable(el, entry));
    }
  });
}
