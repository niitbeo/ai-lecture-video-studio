import {
  getVideoTheme,
  normalizeOpeningPreset,
  resolveActiveCaption,
  resolveEffectiveVideoTheme,
  resolveOpeningTopicMotif,
  resolveTitleMotionPreset,
  splitVietnameseCaptions,
  type AspectRatio,
  type BrandPaletteId,
  type OpeningTopicMotif,
  type PhotoOverlayMode,
  type ResolvedTitleMotionPreset,
  type SubtitleLanguageMode,
  type SubtitlePreset,
  type VectorAnnotation,
  type VideoBeat,
  type VideoThemeId,
  type VideoThemeSpec,
} from '@/core/video-dsl';

export interface PhotoRect {
  x: number;
  y: number;
  w: number;
  h: number;
  isLetterboxed: boolean;
}

export type AnnotationHandlePart =
  | 'move'
  | 'origin'
  | 'tip'
  | 'tl'
  | 'tr'
  | 'bl'
  | 'br'
  | 'radius';

export interface AnnotationHitResult {
  id: string;
  part: AnnotationHandlePart;
}

export interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  beat: VideoBeat;
  beatIndex: number;
  totalBeats: number;
  /** 0..1 progress inside the current beat */
  progress: number;
  aspectRatio: AspectRatio;
  themeId?: VideoThemeId;
  brandPaletteId?: BrandPaletteId;
  subtitlePreset: SubtitlePreset;
  subtitleMode?: SubtitleLanguageMode;
  subtitleBottomPct?: number;
  imageElement?: HTMLImageElement | null;
  compareImageElement?: HTMLImageElement | null;
  projectId?: string;
  projectTitle: string;
  domain: string;
  /** Studio-only: highlights the selected annotation with interactive drag/resize handles */
  selectedAnnotationId?: string | null;
}

const paletteCache = new WeakMap<HTMLImageElement, [string, string, string]>();

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/**
 * Extracts 3 genuinely dominant, perceptually distinct colors (60% / 30% / 10%)
 * straight from the real uploaded/Wikimedia photograph via a tiny 32x32 offscreen canvas.
 */
function extractDominantPaletteFromImage(img: HTMLImageElement): [string, string, string] {
  const hit = paletteCache.get(img);
  if (hit) return hit;

  const fallback: [string, string, string] = ['#EAE0D0', '#7C5332', '#C98A2C'];
  if (typeof document === 'undefined' || !img.complete || img.naturalWidth === 0) return fallback;

  try {
    const off = document.createElement('canvas');
    off.width = 32;
    off.height = 32;
    const octx = off.getContext('2d');
    if (!octx) return fallback;
    octx.drawImage(img, 0, 0, 32, 32);
    const pixels = octx.getImageData(0, 0, 32, 32).data;

    const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();
    for (let i = 0; i < pixels.length; i += 4) {
      const a = pixels[i + 3];
      if (a < 180) continue;
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      // Quantize to 24-step perceptual buckets
      const qr = Math.round(r / 28) * 28;
      const qg = Math.round(g / 28) * 28;
      const qb = Math.round(b / 28) * 28;
      const key = `${qr},${qg},${qb}`;
      const prev = buckets.get(key);
      if (prev) {
        prev.count += 1;
        prev.r += r;
        prev.g += g;
        prev.b += b;
      } else {
        buckets.set(key, { count: 1, r, g, b });
      }
    }

    const sorted = Array.from(buckets.values())
      .map((b) => ({
        count: b.count,
        r: b.r / b.count,
        g: b.g / b.count,
        b: b.b / b.count,
      }))
      .sort((a, b) => b.count - a.count);

    const chosen: Array<{ r: number; g: number; b: number }> = [];
    const dist = (a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }) =>
      Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);

    for (const c of sorted) {
      if (chosen.every((x) => dist(x, c) >= 58)) {
        chosen.push(c);
        if (chosen.length === 3) break;
      }
    }
    while (chosen.length < 3 && sorted.length > chosen.length) {
      chosen.push(sorted[chosen.length]);
    }
    const result: [string, string, string] = [
      chosen[0] ? rgbToHex(chosen[0].r, chosen[0].g, chosen[0].b) : fallback[0],
      chosen[1] ? rgbToHex(chosen[1].r, chosen[1].g, chosen[1].b) : fallback[1],
      chosen[2] ? rgbToHex(chosen[2].r, chosen[2].g, chosen[2].b) : fallback[2],
    ];
    paletteCache.set(img, result);
    return result;
  } catch {
    return fallback;
  }
}

function inferDefaultPhotoOverlay(domain: string, title: string): PhotoOverlayMode {
  const hay = `${domain} ${title}`.toLowerCase();
  if (/trước.*sau|cải tạo|before|after/.test(hay)) return 'before-after-split';
  if (/du lịch|hội an|chùa cầu|di sản|tour|khách sạn|văn hóa/.test(hay)) return 'landmark-hud';
  if (/xây dựng|móng|kết cấu|y khoa|kỹ thuật|cơ khí|kiến trúc/.test(hay)) return 'blueprint-callout';
  if (/nội thất|phối màu|vật liệu|phòng/.test(hay)) return 'magazine-hero';
  return 'clean-editorial';
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutQuad(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 5,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        const rest = [current, ...words.slice(i + 1)].join(' ');
        let clipped = rest;
        while (clipped.length > 4 && ctx.measureText(`${clipped}…`).width > maxWidth) {
          clipped = clipped.slice(0, -1).trimEnd();
        }
        lines.push(clipped === rest ? rest : `${clipped}…`);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines;
}

function drawWarmPaperBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: VideoThemeSpec,
) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(0.55, theme.bgMid);
  grad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural drafting grid
  ctx.save();
  ctx.strokeStyle = theme.gridColor;
  ctx.lineWidth = 1;
  const step = Math.round(Math.min(width, height) / 14);
  for (let x = step; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = step; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTitleMotionBackdrop(
  ctx: CanvasRenderingContext2D,
  preset: ResolvedTitleMotionPreset,
  width: number,
  height: number,
  progress: number,
  enter: number,
  theme: VideoThemeSpec,
) {
  const cx = width * 0.5;
  const cy = height * 0.42;
  const minSide = Math.min(width, height);
  const breathe = 1 + 0.03 * Math.sin(progress * Math.PI * 3);

  ctx.save();
  if (preset === 'finance-wave') {
    // 1. Macro Economics & Finance: Soft rising candlesticks + 2 animated glowing trend curves
    const barCount = 11;
    const baseHeights = [0.22, 0.34, 0.28, 0.46, 0.39, 0.54, 0.48, 0.62, 0.57, 0.72, 0.68];
    const plotLeft = width * 0.08;
    const plotW = width * 0.84;
    const plotBottom = height * 0.76;
    const maxBarH = height * 0.46;
    const step = plotW / barCount;

    // Soft dashed target horizon
    ctx.strokeStyle = theme.secondaryAccent;
    ctx.globalAlpha = 0.22 * enter;
    ctx.lineWidth = Math.max(1.2, minSide * 0.002);
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(plotLeft, height * 0.46);
    ctx.lineTo(plotLeft + plotW, height * 0.46);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < barCount; i += 1) {
      const waveOffset = Math.sin(progress * Math.PI * 2.2 + i * 0.55) * 0.05;
      const frac = Math.max(0.12, (baseHeights[i] + waveOffset) * enter);
      const bh = maxBarH * frac;
      const bw = step * 0.46;
      const bx = plotLeft + i * step + (step - bw) * 0.5;
      const by = plotBottom - bh;
      ctx.fillStyle = i % 3 === 0 ? theme.secondaryAccent : theme.accent;
      ctx.globalAlpha = 0.09 + (i / barCount) * 0.07;
      drawRoundedRect(ctx, bx, by, bw, bh, 6);
      ctx.fill();
      // Subtle candlestick wick
      ctx.strokeStyle = theme.accent;
      ctx.globalAlpha = 0.18 * enter;
      ctx.lineWidth = Math.max(1.2, minSide * 0.0022);
      ctx.beginPath();
      ctx.moveTo(bx + bw * 0.5, by - minSide * 0.028);
      ctx.lineTo(bx + bw * 0.5, by);
      ctx.stroke();
    }

    // Two smooth animated trend curves
    const drawWaveCurve = (color: string, amp: number, freq: number, phaseShift: number, yBase: number, slope: number, alpha: number) => {
      const pts = 42;
      const maxIdx = Math.max(2, Math.floor(pts * Math.min(1, enter * 1.15)));
      ctx.beginPath();
      let tipX = plotLeft;
      let tipY = yBase;
      for (let i = 0; i <= maxIdx; i += 1) {
        const t = i / pts;
        const x = plotLeft + t * plotW;
        const y =
          yBase -
          t * slope +
          Math.sin(t * Math.PI * freq + progress * Math.PI * 2 + phaseShift) * amp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        tipX = x;
        tipY = y;
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(2.2, minSide * 0.0042);
      ctx.globalAlpha = alpha;
      ctx.stroke();

      // Moving glowing beacon dot along the curve
      const dotT = (progress * 0.85 + 0.12) % 0.96;
      const dx = plotLeft + dotT * plotW;
      const dy =
        yBase -
        dotT * slope +
        Math.sin(dotT * Math.PI * freq + progress * Math.PI * 2 + phaseShift) * amp;
      ctx.beginPath();
      ctx.arc(dx, dy, Math.max(4, minSide * 0.009), 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.72 * enter;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(dx, dy, Math.max(10, minSide * 0.022) * breathe, 0, Math.PI * 2);
      ctx.globalAlpha = 0.16 * enter;
      ctx.fill();
      void tipX;
      void tipY;
    };

    drawWaveCurve(theme.accent, height * 0.045, 3.2, 0, height * 0.66, height * 0.34, 0.34);
    drawWaveCurve(theme.secondaryAccent, height * 0.032, 2.4, 1.8, height * 0.58, height * 0.18, 0.26);
  } else if (preset === 'circuit-matrix') {
    // 2. Computer Science / AI / Systems: Constellation network + animated travelling data packets
    const rawNodes: Array<[number, number]> = [
      [0.12, 0.2], [0.28, 0.16], [0.5, 0.14], [0.72, 0.17], [0.88, 0.22],
      [0.1, 0.44], [0.22, 0.36], [0.78, 0.37], [0.9, 0.46],
      [0.14, 0.68], [0.3, 0.64], [0.5, 0.69], [0.7, 0.65], [0.86, 0.7],
    ];
    const nodes = rawNodes.map(([nx, ny], idx) => {
      const driftX = Math.sin(progress * Math.PI * 2 + idx * 1.1) * width * 0.012;
      const driftY = Math.cos(progress * Math.PI * 2 + idx * 0.9) * height * 0.012;
      return { x: nx * width + driftX, y: ny * height + driftY };
    });
    const links: Array<[number, number]> = [
      [0, 1], [1, 2], [2, 3], [3, 4],
      [0, 5], [0, 6], [1, 6], [3, 7], [4, 7], [4, 8],
      [5, 6], [7, 8], [5, 9], [6, 10], [7, 12], [8, 13],
      [9, 10], [10, 11], [11, 12], [12, 13], [1, 10], [3, 12],
    ];

    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = Math.max(1.2, minSide * 0.0022);
    ctx.globalAlpha = 0.22 * enter;
    links.forEach(([a, b]) => {
      ctx.beginPath();
      ctx.moveTo(nodes[a].x, nodes[a].y);
      ctx.lineTo(nodes[b].x, nodes[b].y);
      ctx.stroke();
    });

    // Animated glowing packets sliding along edges
    links.forEach(([a, b], idx) => {
      if (idx % 2 !== 0) return;
      const t = (progress * 1.35 + idx * 0.19) % 1;
      const px = nodes[a].x + (nodes[b].x - nodes[a].x) * t;
      const py = nodes[a].y + (nodes[b].y - nodes[a].y) * t;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(3, minSide * 0.0065), 0, Math.PI * 2);
      ctx.fillStyle = idx % 4 === 0 ? theme.secondaryAccent : theme.accent;
      ctx.globalAlpha = 0.65 * enter;
      ctx.fill();
    });

    // Nodes with subtle rings
    nodes.forEach((n, idx) => {
      ctx.beginPath();
      ctx.arc(n.x, n.y, Math.max(3.5, minSide * 0.007), 0, Math.PI * 2);
      ctx.fillStyle = idx % 3 === 0 ? theme.secondaryAccent : theme.accent;
      ctx.globalAlpha = 0.45 * enter;
      ctx.fill();
      if (idx % 3 === 0) {
        ctx.beginPath();
        ctx.arc(n.x, n.y, Math.max(9, minSide * 0.018) * breathe, 0, Math.PI * 2);
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 1.2;
        ctx.globalAlpha = 0.2 * enter;
        ctx.stroke();
      }
    });
  } else if (preset === 'arch-blueprint') {
    // 3. Architecture & Engineering: 2-point perspective horizon + drafting compass arcs + Golden Spiral
    const horY = height * 0.56;
    const vpL = width * 0.06;
    const vpR = width * 0.94;

    // Perspective horizon line
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = Math.max(1.2, minSide * 0.002);
    ctx.globalAlpha = 0.24 * enter;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(vpL, horY);
    ctx.lineTo(vpR, horY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Vanishing rays from left & right vanishing points
    const rayAngles = [-0.46, -0.26, -0.11, 0.14, 0.3];
    ctx.globalAlpha = 0.14 * enter;
    rayAngles.forEach((ang) => {
      const len = width * 0.95 * enter;
      ctx.beginPath();
      ctx.moveTo(vpL, horY);
      ctx.lineTo(vpL + Math.cos(ang) * len, horY + Math.sin(ang) * len);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(vpR, horY);
      ctx.lineTo(vpR - Math.cos(ang) * len, horY + Math.sin(ang) * len);
      ctx.stroke();
    });

    // Drafting compass arcs rotating slowly around center
    for (let k = 0; k < 3; k += 1) {
      const r = minSide * (0.24 + k * 0.11) * (0.88 + 0.12 * enter);
      const startA = progress * Math.PI * (k % 2 === 0 ? 0.65 : -0.5) + k * 1.1;
      const sweep = Math.PI * (0.62 + 0.15 * k) * enter;
      ctx.beginPath();
      ctx.arc(cx, cy, r, startA, startA + sweep);
      ctx.strokeStyle = k === 1 ? theme.secondaryAccent : theme.accent;
      ctx.lineWidth = Math.max(1.6, minSide * 0.003);
      ctx.globalAlpha = (0.3 - k * 0.06) * enter;
      ctx.stroke();
    }

    // Subtle Golden Ratio spiral curve
    const spiralSteps = 44;
    const drawSteps = Math.max(4, Math.floor(spiralSteps * enter));
    ctx.beginPath();
    for (let s = 0; s <= drawSteps; s += 1) {
      const t = s / spiralSteps;
      const theta = t * Math.PI * 2.4 + progress * 0.45;
      const rad = minSide * 0.045 * Math.pow(1.618, t * 3.8);
      const sx = cx + Math.cos(theta) * rad;
      const sy = cy + Math.sin(theta) * rad;
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.strokeStyle = theme.secondaryAccent;
    ctx.lineWidth = Math.max(1.8, minSide * 0.0034);
    ctx.globalAlpha = 0.28 * enter;
    ctx.stroke();
  } else if (preset === 'sine-interference') {
    // 4. Mathematics / Physics / Science: Layered harmonic sine-cosine interference ribbons
    const layers = [
      { color: theme.accent, amp: 0.095, freq: 2.2, speed: 2.0, phase: 0, alpha: 0.32, yOff: -0.02 },
      { color: theme.secondaryAccent, amp: 0.072, freq: 3.1, speed: -1.6, phase: 1.4, alpha: 0.26, yOff: 0.02 },
      { color: theme.accent, amp: 0.048, freq: 4.3, speed: 2.6, phase: 2.7, alpha: 0.18, yOff: 0.05 },
      { color: theme.secondaryAccent, amp: 0.115, freq: 1.6, speed: 1.2, phase: 0.7, alpha: 0.15, yOff: -0.05 },
    ];
    layers.forEach((l) => {
      ctx.beginPath();
      const steps = 64;
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const x = t * width;
        const env = Math.sin(t * Math.PI); // Smooth envelope tapering at edges
        const y =
          cy +
          l.yOff * height +
          Math.sin(t * Math.PI * 2 * l.freq + progress * Math.PI * l.speed + l.phase) *
            height *
            l.amp *
            env *
            enter;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = l.color;
      ctx.lineWidth = Math.max(2, minSide * 0.0038);
      ctx.globalAlpha = l.alpha;
      ctx.stroke();
    });

    // Subtle floating harmonic nodes along the primary curve
    for (let p = 1; p <= 7; p += 1) {
      const t = p / 8;
      const x = t * width;
      const env = Math.sin(t * Math.PI);
      const y =
        cy -
        0.02 * height +
        Math.sin(t * Math.PI * 2 * 2.2 + progress * Math.PI * 2.0) * height * 0.095 * env * enter;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(3, minSide * 0.006), 0, Math.PI * 2);
      ctx.fillStyle = p % 2 === 0 ? theme.secondaryAccent : theme.accent;
      ctx.globalAlpha = 0.55 * enter;
      ctx.fill();
    }
  } else if (preset === 'editorial-ribbon') {
    // 5. Humanities / Tourism / Design / Editorial TED-Ed: Sweeping geometric ribbons + editorial rings
    const drift = (progress - 0.5) * width * 0.08;

    // Two soft diagonal editorial ribbons in opposite corners
    ctx.save();
    ctx.translate(cx + drift * 0.6, cy);
    ctx.rotate(-0.28);
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = 0.09 * enter;
    drawRoundedRect(ctx, -width * 0.65, -minSide * 0.29, width * 1.3, minSide * 0.11, 24);
    ctx.fill();
    ctx.fillStyle = theme.secondaryAccent;
    ctx.globalAlpha = 0.08 * enter;
    drawRoundedRect(ctx, -width * 0.65, minSide * 0.16, width * 1.3, minSide * 0.085, 24);
    ctx.fill();
    ctx.restore();

    // Asymmetric floating editorial ring accents (top-left & bottom-right)
    const rings = [
      { rx: width * 0.18 + drift * 0.4, ry: height * 0.24, r: minSide * 0.13, col: theme.accent },
      { rx: width * 0.83 - drift * 0.5, ry: height * 0.6, r: minSide * 0.16, col: theme.secondaryAccent },
    ];
    rings.forEach((rg, idx) => {
      ctx.beginPath();
      ctx.arc(rg.rx, rg.ry, rg.r * breathe * enter, 0, Math.PI * 2);
      ctx.strokeStyle = rg.col;
      ctx.lineWidth = Math.max(2.2, minSide * 0.0045);
      ctx.globalAlpha = 0.24 * enter;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(rg.rx, rg.ry, rg.r * 0.62 * enter, progress * Math.PI + idx, progress * Math.PI + idx + Math.PI * 1.2);
      ctx.strokeStyle = idx === 0 ? theme.secondaryAccent : theme.accent;
      ctx.lineWidth = Math.max(1.5, minSide * 0.003);
      ctx.globalAlpha = 0.3 * enter;
      ctx.stroke();
    });

    // Crisp floating geometric pill bars
    for (let k = 0; k < 4; k += 1) {
      const px = width * (0.14 + k * 0.23) + Math.sin(progress * Math.PI * 2 + k) * 10;
      const py = height * (k % 2 === 0 ? 0.18 : 0.68);
      ctx.fillStyle = k % 2 === 0 ? theme.accent : theme.secondaryAccent;
      ctx.globalAlpha = 0.25 * enter;
      drawRoundedRect(ctx, px, py, minSide * 0.08, Math.max(4, minSide * 0.008), 4);
      ctx.fill();
    }
  } else {
    // 6. Default 'polyhedron-orbit': 3D Isometric rotating wireframe cube + glowing orbiting particles
    const baseR = minSide * 0.27;
    for (let i = 3; i >= 1; i -= 1) {
      const r = baseR * (0.52 + i * 0.34) * (0.85 + 0.15 * enter) * breathe;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.globalAlpha = i === 1 ? 0.14 : i === 2 ? 0.08 : 0.045;
      ctx.fillStyle = i === 2 ? theme.secondaryAccent : theme.accent;
      ctx.fill();
    }

    const rotY = progress * Math.PI * 1.4 + 0.55;
    const rotX = 0.42 + Math.sin(progress * Math.PI * 2) * 0.14;
    const cubeSize = minSide * 0.22 * (0.82 + 0.18 * enter);
    const verts: Array<[number, number, number]> = [
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
      [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
    ];
    const projected = verts.map(([vx, vy, vz]) => {
      const x1 = vx * Math.cos(rotY) - vz * Math.sin(rotY);
      const z1 = vx * Math.sin(rotY) + vz * Math.cos(rotY);
      const y2 = vy * Math.cos(rotX) - z1 * Math.sin(rotX);
      const z2 = vy * Math.sin(rotX) + z1 * Math.cos(rotX);
      const fov = 3.4 / (3.4 - z2 * 0.65);
      return { x: cx + x1 * cubeSize * fov, y: cy + y2 * cubeSize * fov, z: z2 };
    });
    const edges: Array<[number, number]> = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = Math.max(1.5, minSide * 0.003);
    ctx.globalAlpha = 0.24 * enter;
    edges.forEach(([a, b]) => {
      ctx.beginPath();
      ctx.moveTo(projected[a].x, projected[a].y);
      ctx.lineTo(projected[b].x, projected[b].y);
      ctx.stroke();
    });
    projected.forEach((p, idx) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2.5, minSide * 0.006), 0, Math.PI * 2);
      ctx.fillStyle = idx % 2 === 0 ? theme.accent : theme.secondaryAccent;
      ctx.globalAlpha = 0.45 * enter;
      ctx.fill();
    });
    for (let p = 0; p < 12; p += 1) {
      const angle = (p / 12) * Math.PI * 2 + progress * Math.PI * 1.6;
      const orbitRx = baseR * (1.15 + (p % 3) * 0.22);
      const orbitRy = orbitRx * 0.42;
      const px = cx + Math.cos(angle) * orbitRx;
      const py = cy + Math.sin(angle) * orbitRy;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(2, minSide * (p % 2 === 0 ? 0.005 : 0.0035)), 0, Math.PI * 2);
      ctx.fillStyle = p % 3 === 0 ? theme.secondaryAccent : theme.accent;
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(angle);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Topic-specific live procedural Canvas 2D visual motif rendered inside pro opening cards (0 tokens, 60fps).
 * Ensures sibling lectures even inside the SAME faculty open with unmistakable visual storytelling!
 */
function drawOpeningTopicMotif(
  ctx: CanvasRenderingContext2D,
  motif: OpeningTopicMotif,
  x: number,
  y: number,
  w: number,
  h: number,
  progress: number,
  enter: number,
  theme: VideoThemeSpec,
  rawTitle: string,
  labels: string[],
) {
  ctx.save();
  const minDim = Math.min(w, h);
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;

  if (motif === 'terminal-code') {
    // Sleek macOS-style Dev Terminal booting the lecture runtime
    drawRoundedRect(ctx, x, y, w, h, 14);
    ctx.fillStyle = '#0D1117';
    ctx.fill();
    ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.24)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const topH = Math.max(24, h * 0.12);
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, 14);
    ctx.clip();
    ctx.fillStyle = '#161B22';
    ctx.fillRect(x, y, w, topH);
    ['#FF5F56', '#FFBD2E', '#27C93F'].forEach((c, i) => {
      ctx.beginPath();
      ctx.arc(x + 16 + i * 16, y + topH / 2, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = c;
      ctx.fill();
    });
    const slug = rawTitle
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 22) || 'lecture';

    const monoF = Math.max(10, Math.round(minDim * 0.056));
    ctx.font = `600 ${monoF}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const cmdFull = `$ init ${slug} --live`;
    const visibleChars = Math.max(4, Math.floor(cmdFull.length * Math.min(1, progress * 3.2)));
    const typed = cmdFull.slice(0, visibleChars);
    const padX = w * 0.07;
    let ly = y + topH + h * 0.08;
    ctx.fillStyle = theme.accent;
    ctx.fillText(typed + (Math.sin(progress * Math.PI * 12) > 0 ? ' ▌' : ''), x + padX, ly, w - padX * 2);
    ly += monoF * 2.1;

    const bootLines = (labels.length > 0 ? labels : ['Khởi tạo hệ thống', 'Tối ưu hiệu năng', 'Sẵn sàng thực thi']).slice(0, 3);
    bootLines.forEach((lbl, idx) => {
      const lp = easeOutCubic(Math.max(0, Math.min(1, (progress - (0.14 + idx * 0.2)) * 3.0)));
      if (lp <= 0.02) return;
      ctx.save();
      ctx.globalAlpha = lp;
      ctx.fillStyle = '#34D399';
      ctx.fillText('[OK]', x + padX, ly);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText(lbl.slice(0, 28), x + padX + monoF * 3.1, ly, w - padX * 2 - monoF * 3.2);
      ctx.restore();
      ly += monoF * 1.85;
    });

    // Live animated progress bar at bottom of terminal
    const barY = y + h - h * 0.14;
    const barW = w - padX * 2;
    drawRoundedRect(ctx, x + padX, barY, barW, 6, 3);
    ctx.fillStyle = 'rgba(148,163,184,0.22)';
    ctx.fill();
    drawRoundedRect(ctx, x + padX, barY, Math.max(8, barW * (0.15 + 0.85 * progress)), 6, 3);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.restore();
  } else if (motif === 'ecg-heartbeat') {
    // Live Medical ECG Heartbeat Waveform (P-QRS-T complex)
    const pad = w * 0.06;
    ctx.strokeStyle = theme.isDark ? 'rgba(248,113,113,0.14)' : 'rgba(220,38,38,0.10)';
    ctx.lineWidth = 1;
    const gStep = Math.max(14, Math.round(minDim * 0.09));
    for (let gx = x + pad; gx < x + w - pad; gx += gStep) {
      ctx.beginPath(); ctx.moveTo(gx, y + pad); ctx.lineTo(gx, y + h - pad); ctx.stroke();
    }
    for (let gy = y + pad; gy < y + h - pad; gy += gStep) {
      ctx.beginPath(); ctx.moveTo(x + pad, gy); ctx.lineTo(x + w - pad, gy); ctx.stroke();
    }
    const ecgVal = (t: number) => {
      const m = ((t % 1) + 1) % 1;
      if (m > 0.16 && m < 0.24) return -0.14 * Math.sin(((m - 0.16) / 0.08) * Math.PI);
      if (m > 0.30 && m < 0.34) return 0.18 * Math.sin(((m - 0.30) / 0.04) * Math.PI);
      if (m >= 0.34 && m < 0.41) return -0.95 * Math.sin(((m - 0.34) / 0.07) * Math.PI);
      if (m >= 0.41 && m < 0.46) return 0.32 * Math.sin(((m - 0.41) / 0.05) * Math.PI);
      if (m > 0.56 && m < 0.72) return -0.26 * Math.sin(((m - 0.56) / 0.16) * Math.PI);
      return 0;
    };
    const sweepEnd = x + pad + (w - pad * 2) * (0.18 + 0.82 * easeOutCubic(Math.min(1, progress * 1.35)));
    ctx.beginPath();
    let lastX = x + pad;
    let lastY = cy;
    for (let px = x + pad; px <= sweepEnd; px += 2.5) {
      const u = ((px - (x + pad)) / Math.max(1, w - pad * 2)) * 2.2 - progress * 0.65;
      const py = cy + ecgVal(u) * (h * 0.36);
      if (px === x + pad) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
      lastX = px;
      lastY = py;
    }
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = Math.max(2.6, minDim * 0.012);
    ctx.shadowColor = theme.accent;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(lastX, lastY, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const bpm = Math.round(72 + 4 * Math.sin(progress * Math.PI * 6));
    const bf = Math.max(11, Math.round(minDim * 0.068));
    ctx.font = `800 ${bf}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(`♥ ${bpm} BPM`, x + w - pad, y + pad);
  } else if (motif === 'dna-helix') {
    // Rotating 3D DNA Double Helix
    const pairs = 14;
    const amp = w * 0.24;
    const topY = y + h * 0.1;
    const spanH = h * 0.8;
    for (let i = 0; i < pairs; i += 1) {
      const frac = i / (pairs - 1);
      const py = topY + frac * spanH;
      const ang = frac * Math.PI * 2.6 + progress * Math.PI * 2.2;
      const x1 = cx + Math.sin(ang) * amp;
      const x2 = cx - Math.sin(ang) * amp;
      const depth = Math.cos(ang);
      ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.36)' : 'rgba(15,23,42,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, py);
      ctx.lineTo(x2, py);
      ctx.stroke();
      const r1 = 5.5 + depth * 2.2;
      const r2 = 5.5 - depth * 2.2;
      ctx.beginPath(); ctx.arc(x1, py, Math.max(2.5, r1), 0, Math.PI * 2);
      ctx.fillStyle = theme.accent; ctx.fill();
      ctx.beginPath(); ctx.arc(x2, py, Math.max(2.5, r2), 0, Math.PI * 2);
      ctx.fillStyle = theme.secondaryAccent; ctx.fill();
    }
  } else if (motif === 'network-radar') {
    // Cybersecurity / Blockchain Radar Sweep + Interconnected Nodes
    const maxR = minDim * 0.42;
    [0.33, 0.66, 1].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * r, 0, Math.PI * 2);
      ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.14)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });
    const sweep = -Math.PI * 0.5 + progress * Math.PI * 2.4;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, maxR, sweep - 0.55, sweep);
    ctx.closePath();
    ctx.fillStyle = `${theme.accent}33`;
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(sweep) * maxR, cy + Math.sin(sweep) * maxR); ctx.stroke();
    ctx.restore();

    const pts = [
      [0.26, 0.28], [0.74, 0.24], [0.80, 0.64], [0.52, 0.78], [0.22, 0.66], [0.50, 0.46],
    ].map(([nx, ny]) => ({ px: x + w * nx, py: y + h * ny }));
    const links = [[0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [0, 1], [1, 2], [2, 3], [3, 4]];
    links.forEach(([a, b], idx) => {
      ctx.beginPath();
      ctx.moveTo(pts[a].px, pts[a].py);
      ctx.lineTo(pts[b].px, pts[b].py);
      ctx.strokeStyle = idx % 2 === 0 ? `${theme.accent}70` : `${theme.secondaryAccent}66`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const t = (progress * 1.8 + idx * 0.19) % 1;
      ctx.beginPath();
      ctx.arc(
        pts[a].px + (pts[b].px - pts[a].px) * t,
        pts[a].py + (pts[b].py - pts[a].py) * t,
        3.2, 0, Math.PI * 2,
      );
      ctx.fillStyle = theme.accent;
      ctx.fill();
    });
    pts.forEach((p, i) => {
      ctx.beginPath();
      ctx.arc(p.px, p.py, i === 5 ? 8 : 5.5, 0, Math.PI * 2);
      ctx.fillStyle = i === 5 ? theme.accent : theme.secondaryAccent;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    });
  } else if (motif === 'finance-candles') {
    // Bloomberg / TradingView Pro Area + Thin OHLC Candlestick Chart (always crisp from t=0!)
    const padL = w * 0.06;
    const padR = w * 0.14;
    const padT = h * 0.14;
    const padB = h * 0.14;
    const plotX = x + padL;
    const plotY = y + padT;
    const plotW = Math.max(40, w - padL - padR);
    const plotH = Math.max(40, h - padT - padB);

    // 1. Subtle horizontal gridlines + crisp financial price axis ticks on right
    const tickLabels = ['1,320', '1,260', '1,200', '1,140'];
    const axisF = Math.max(9, Math.round(minDim * 0.036));
    ctx.save();
    ctx.font = `600 ${axisF}px ui-monospace, SFMono-Regular, monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let g = 0; g < tickLabels.length; g += 1) {
      const gy = plotY + (plotH * g) / (tickLabels.length - 1);
      ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.09)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(plotX, gy);
      ctx.lineTo(plotX + plotW, gy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = theme.isDark ? 'rgba(148,163,184,0.62)' : 'rgba(71,85,105,0.68)';
      ctx.fillText(tickLabels[g], plotX + plotW + 8, gy);
    }
    ctx.restore();

    // 2. 18 Realistic OHLC Candlestick + Spline Series (clipped smoothly left-to-right from 58% -> 100%)
    const series: Array<[number, number, number, number]> = [
      // [open, close, low, high] normalized 0..1
      [0.24, 0.30, 0.19, 0.34], [0.30, 0.27, 0.23, 0.33], [0.27, 0.35, 0.25, 0.39],
      [0.35, 0.42, 0.32, 0.46], [0.42, 0.38, 0.34, 0.45], [0.38, 0.46, 0.36, 0.50],
      [0.46, 0.51, 0.43, 0.55], [0.51, 0.47, 0.43, 0.54], [0.47, 0.56, 0.45, 0.60],
      [0.56, 0.62, 0.53, 0.66], [0.62, 0.58, 0.54, 0.65], [0.58, 0.67, 0.56, 0.71],
      [0.67, 0.72, 0.63, 0.76], [0.72, 0.68, 0.64, 0.75], [0.68, 0.77, 0.66, 0.81],
      [0.77, 0.83, 0.74, 0.87], [0.83, 0.80, 0.76, 0.86], [0.80, 0.90, 0.78, 0.94],
    ];
    const sweepFrac = 0.58 + 0.42 * easeOutCubic(Math.min(1, progress * 1.15));
    const clipW = plotW * sweepFrac;
    const stepX = plotW / (series.length - 1);
    const toY = (v: number) => plotY + plotH * (1 - v);

    // Build smooth spline curve coordinates
    const curvePts = series.map((d, i) => ({
      px: plotX + i * stepX,
      py: toY((d[1] + d[0]) * 0.5 + 0.02 * Math.sin(progress * Math.PI * 3 + i * 0.5)),
    }));

    ctx.save();
    ctx.beginPath();
    ctx.rect(plotX - 4, plotY - 12, clipW + 8, plotH + 24);
    ctx.clip();

    // 2A. Luminous Area Gradient Fill under smooth spline
    const areaGrad = ctx.createLinearGradient(0, plotY, 0, plotY + plotH);
    areaGrad.addColorStop(0, `${theme.accent}36`);
    areaGrad.addColorStop(0.75, `${theme.accent}0D`);
    areaGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.beginPath();
    ctx.moveTo(curvePts[0].px, plotY + plotH);
    ctx.lineTo(curvePts[0].px, curvePts[0].py);
    for (let i = 0; i < curvePts.length - 1; i += 1) {
      const midX = (curvePts[i].px + curvePts[i + 1].px) * 0.5;
      const midY = (curvePts[i].py + curvePts[i + 1].py) * 0.5;
      ctx.quadraticCurveTo(curvePts[i].px, curvePts[i].py, midX, midY);
    }
    const lastPt = curvePts[curvePts.length - 1];
    ctx.lineTo(lastPt.px, lastPt.py);
    ctx.lineTo(lastPt.px, plotY + plotH);
    ctx.closePath();
    ctx.fillStyle = areaGrad;
    ctx.fill();

    // 2B. Subtle translucent thin OHLC candlesticks with real wicks
    const bodyW = Math.max(3.5, Math.min(7.5, stepX * 0.34));
    series.forEach(([o, c, lo, hi], i) => {
      const cxBar = plotX + i * stepX;
      const isUp = c >= o;
      const col = isUp ? '#10B981' : '#EF4444';
      const yLo = toY(lo);
      const yHi = toY(hi);
      const yTop = toY(Math.max(o, c));
      const yBot = toY(Math.min(o, c));
      ctx.strokeStyle = `${col}88`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cxBar, yHi);
      ctx.lineTo(cxBar, yLo);
      ctx.stroke();
      ctx.fillStyle = isUp ? `${col}A8` : `${col}96`;
      drawRoundedRect(ctx, cxBar - bodyW / 2, yTop, bodyW, Math.max(3, yBot - yTop), 1.5);
      ctx.fill();
    });

    // 2C. Crisp smooth glowing trend line
    ctx.beginPath();
    ctx.moveTo(curvePts[0].px, curvePts[0].py);
    for (let i = 0; i < curvePts.length - 1; i += 1) {
      const midX = (curvePts[i].px + curvePts[i + 1].px) * 0.5;
      const midY = (curvePts[i].py + curvePts[i + 1].py) * 0.5;
      ctx.quadraticCurveTo(curvePts[i].px, curvePts[i].py, midX, midY);
    }
    ctx.lineTo(lastPt.px, lastPt.py);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = Math.max(2.2, minDim * 0.008);
    ctx.shadowColor = `${theme.accent}66`;
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();

    // 3. Leading Live Price Dot + Subtle Crosshair + "+18.4%" Ticker Badge
    const headIdxFloat = sweepFrac * (curvePts.length - 1);
    const h0 = Math.min(curvePts.length - 1, Math.floor(headIdxFloat));
    const h1 = Math.min(curvePts.length - 1, h0 + 1);
    const hf = headIdxFloat - h0;
    const headX = curvePts[h0].px + (curvePts[h1].px - curvePts[h0].px) * hf;
    const headY = curvePts[h0].py + (curvePts[h1].py - curvePts[h0].py) * hf;

    ctx.save();
    ctx.strokeStyle = `${theme.accent}66`;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(plotX, headY);
    ctx.lineTo(plotX + plotW, headY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(headX, headY, 9, 0, Math.PI * 2);
    ctx.fillStyle = `${theme.accent}2E`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(headX, headY, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    const pctVal = (12.4 + sweepFrac * 6.8).toFixed(1);
    const badgeTxt = `▲ +${pctVal}%`;
    const bf2 = Math.max(10, Math.round(minDim * 0.044));
    ctx.font = `800 ${bf2}px ui-monospace, SFMono-Regular, monospace`;
    const bw2 = ctx.measureText(badgeTxt).width + 14;
    const bh2 = bf2 * 1.65;
    drawRoundedRect(ctx, plotX, y + h * 0.04, bw2, bh2, bh2 / 2);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#059669';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeTxt, plotX + bw2 / 2, y + h * 0.04 + bh2 / 2 + 0.5);
    ctx.restore();
  } else if (motif === 'neural-mesh') {
    // 3-Layer AI Neural Network with Forward Activation Pulse
    const layers = [3, 4, 3];
    const coords: Array<Array<{ px: number; py: number }>> = layers.map((cnt, li) => {
      const lx = x + w * (0.18 + li * 0.32);
      return Array.from({ length: cnt }, (_, ni) => ({
        px: lx,
        py: y + h * (0.2 + (ni / Math.max(1, cnt - 1)) * 0.6),
      }));
    });
    for (let l = 0; l < coords.length - 1; l += 1) {
      coords[l].forEach((a, ai) => {
        coords[l + 1].forEach((b, bi) => {
          ctx.beginPath();
          ctx.moveTo(a.px, a.py);
          ctx.lineTo(b.px, b.py);
          ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.24)' : 'rgba(15,23,42,0.16)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          const t = (progress * 1.6 + (ai + bi) * 0.17 + l * 0.35) % 1;
          if ((ai + bi) % 2 === 0) {
            ctx.beginPath();
            ctx.arc(a.px + (b.px - a.px) * t, a.py + (b.py - a.py) * t, 3, 0, Math.PI * 2);
            ctx.fillStyle = theme.accent;
            ctx.fill();
          }
        });
      });
    }
    coords.forEach((layer, li) => {
      layer.forEach((n, ni) => {
        const glow = 0.65 + 0.35 * Math.sin(progress * Math.PI * 6 + li + ni);
        ctx.beginPath();
        ctx.arc(n.px, n.py, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = li === 1 ? theme.accent : theme.secondaryAccent;
        ctx.globalAlpha = glow;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      });
    });
  } else if (motif === 'cad-blueprint') {
    const pad = w * 0.1;
    const baseY = y + h * 0.73;
    const topY = y + h * 0.24;
    const leftX = x + pad;
    const rightX = x + w - pad;
    const drawP = easeOutCubic(Math.min(1, progress * 1.6));
    const topicBlob = `${rawTitle} ${labels.join(' ')}`;
    const isBridgeOrTruss = /\bcầu\b|dàn thép|truss|nhịp cầu|cầu dây|cầu vòm|dầm cầu/i.test(topicBlob);
    const extractedDimMatch = topicBlob.match(
      /(\d+(?:[.,]\d+)?\s*m\s*[x×]\s*\d+(?:[.,]\d+)?\s*m(?:\s*[·•\-()]\s*\d+\s*m[²2])?|\b\d+\s*m[²2]\b|\bl\s*=\s*\d+(?:[.,]\d+)?\s*m\b)/i,
    );
    const extractedDim = extractedDimMatch ? extractedDimMatch[1].replace(/\s+/g, ' ').trim().toUpperCase() : '';

    if (isBridgeOrTruss) {
      // Structural Bridge Truss Drawing (ONLY for bridge/truss engineering topics)
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(leftX, baseY);
      ctx.lineTo(leftX + (rightX - leftX) * drawP, baseY);
      ctx.moveTo(leftX + (rightX - leftX) * 0.12, topY);
      ctx.lineTo(leftX + (rightX - leftX) * (0.12 + 0.76 * drawP), topY);
      ctx.stroke();

      const bays = 5;
      const bayW = (rightX - leftX) / bays;
      ctx.strokeStyle = theme.secondaryAccent;
      ctx.lineWidth = 1.5;
      for (let i = 0; i <= bays; i += 1) {
        const bx = leftX + i * bayW;
        const bp = Math.max(0, Math.min(1, (drawP - i * 0.1) * 2.4));
        if (bp <= 0) continue;
        ctx.beginPath();
        ctx.moveTo(bx, baseY);
        ctx.lineTo(bx, baseY - (baseY - topY) * bp);
        if (i < bays) {
          ctx.moveTo(bx, i % 2 === 0 ? baseY : topY);
          ctx.lineTo(bx + bayW * bp, i % 2 === 0 ? topY : baseY);
        }
        ctx.stroke();
      }
    } else {
      // Modern Architectural Building Elevation & Skylight Section Blueprint (2..4 stories inferred from topic!)
      const floorMatch = topicBlob.match(/(\d+)\s*tầng/i);
      const stories = Math.max(2, Math.min(4, floorMatch ? Number(floorMatch[1]) : 2));
      const bldgX = leftX + (rightX - leftX) * 0.14;
      const bldgW = (rightX - leftX) * 0.72;
      const bldgH = (baseY - topY) * 0.92;
      const roofY = baseY - bldgH;
      const storyH = bldgH / stories;

      // Ground datum line ±0.000
      ctx.strokeStyle = theme.inkPrimary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(leftX, baseY);
      ctx.lineTo(leftX + (rightX - leftX) * drawP, baseY);
      ctx.stroke();

      // Main architectural shell + cantilevered shading eaves
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(bldgX, roofY + (1 - drawP) * 14, bldgW, bldgH * drawP);
      if (drawP > 0.35) {
        // Cantilevered roof eave + skylight dome
        ctx.beginPath();
        ctx.moveTo(bldgX - bldgW * 0.08, roofY);
        ctx.lineTo(bldgX + bldgW * 1.08, roofY);
        ctx.stroke();

        const atrX = bldgX + bldgW * 0.42;
        const atrW = bldgW * 0.18;
        ctx.strokeStyle = theme.secondaryAccent;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(atrX, roofY - h * 0.045, atrW, h * 0.045);

        // Floor slabs, window mullions & central atrium vertical light shaft
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(atrX + 2, roofY + 2, atrW - 4, bldgH - 4);
        ctx.setLineDash([]);

        for (let f = 1; f < stories; f += 1) {
          const sy = baseY - f * storyH;
          ctx.strokeStyle = theme.accent;
          ctx.beginPath();
          ctx.moveTo(bldgX - bldgW * 0.05, sy);
          ctx.lineTo(atrX, sy);
          ctx.moveTo(atrX + atrW, sy);
          ctx.lineTo(bldgX + bldgW * 1.04, sy);
          ctx.stroke();
        }
        // Glazed balcony & facade window frames per story
        ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.55)' : 'rgba(37,99,235,0.45)';
        ctx.lineWidth = 1.2;
        for (let f = 0; f < stories; f += 1) {
          const wy = baseY - (f + 0.82) * storyH;
          const wh = storyH * 0.64;
          ctx.strokeRect(bldgX + bldgW * 0.08, wy, bldgW * 0.26, wh);
          ctx.strokeRect(bldgX + bldgW * 0.66, wy, bldgW * 0.25, wh);
        }
      }
    }

    // Dynamic CAD dimension line underneath (never hardcoding fake 100.0 m!)
    const dimY = baseY + h * 0.12;
    ctx.strokeStyle = theme.inkSecondary;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(leftX, dimY); ctx.lineTo(rightX, dimY); ctx.stroke();
    ctx.font = `700 ${Math.max(10, Math.round(minDim * 0.048))}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const cadCaption = extractedDim
      ? `${extractedDim} · CAD 1:100`
      : isBridgeOrTruss
        ? 'STRUCTURAL SPAN · CAD 1:100'
        : 'ARCHITECTURAL SECTION · CAD 1:100';
    ctx.fillText(cadCaption, cx, dimY - 4);
  } else {
    // math-waves: 3Blue1Brown Harmonic Sine Curves + Axes
    const pad = w * 0.08;
    ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.32)' : 'rgba(15,23,42,0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + pad, cy); ctx.lineTo(x + w - pad, cy);
    ctx.moveTo(cx, y + pad); ctx.lineTo(cx, y + h - pad);
    ctx.stroke();

    [
      { color: theme.accent, freq: 2.2, amp: h * 0.28, phase: progress * Math.PI * 2.5 },
      { color: theme.secondaryAccent, freq: 3.4, amp: h * 0.17, phase: -progress * Math.PI * 3.1 },
    ].forEach((wv) => {
      ctx.beginPath();
      const endX = x + pad + (w - pad * 2) * (0.2 + 0.8 * enter);
      for (let px = x + pad; px <= endX; px += 3) {
        const u = (px - (x + pad)) / Math.max(1, w - pad * 2);
        const py = cy - Math.sin(u * Math.PI * wv.freq + wv.phase) * wv.amp;
        if (px === x + pad) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = wv.color;
      ctx.lineWidth = 2.6;
      ctx.stroke();
    });
  }
  ctx.restore();
}

function drawTitleCardScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  beat: VideoBeat,
  progress: number,
  domain: string,
  projectTitle: string,
  theme: VideoThemeSpec,
  projectId?: string,
) {
  const isVertical = height > width;
  const minSide = Math.min(width, height);
  const enter = easeOutCubic(Math.min(1, progress * 2.3));
  const rawTitle = (projectTitle || beat.title).replace(/\.\.\.$/, '').trim();
  const labels = (beat.diagramLabels?.length ? beat.diagramLabels : [beat.title]).slice(0, 3);
  const resolvedRaw = resolveTitleMotionPreset({
    preset: beat.titleMotionPreset,
    domain,
    title: rawTitle,
    seed: projectId || beat.id,
  });
  const style = normalizeOpeningPreset(resolvedRaw);
  const motif = resolveOpeningTopicMotif(domain, rawTitle);
  const domainLabel = (domain && domain !== 'auto' ? domain : 'BÀI GIẢNG CHUYÊN ĐỀ').toUpperCase();

  // === DEDICATED CLOSING / SUMMARY SLIDE (TỔNG KẾT & GHI NHỚ) ===
  if (/tổng kết|kết luận|kết thúc|ghi nhớ|kêu gọi hành động|cảm ơn|outro|takeaway|summary/i.test(beat.title || '')) {
    drawWarmPaperBackground(ctx, width, height, theme);
    const padX = width * 0.055;
    const padTop = height * 0.08;
    const padBot = height * 0.165;
    const stageW = width - padX * 2;
    const stageH = height - padTop - padBot;

    ctx.save();
    // Top & bottom subtle editorial rules
    ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.24)' : 'rgba(15,23,42,0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(padX, padTop); ctx.lineTo(padX + stageW, padTop);
    ctx.moveTo(padX, padTop + stageH); ctx.lineTo(padX + stageW, padTop + stageH);
    ctx.stroke();

    const cx = width * 0.5;
    const badgeF = Math.round(minSide * 0.022);
    const badgeTxt = `TỔNG KẾT BÀI GIẢNG  ·  ${domainLabel}`;
    ctx.font = `800 ${badgeF}px "Be Vietnam Pro", system-ui, sans-serif`;
    const bw = Math.min(stageW * 0.86, ctx.measureText(badgeTxt).width + badgeF * 2.0);
    const bh = badgeF * 2.0;

    const titleF = Math.round(minSide * (isVertical ? 0.052 : 0.058));
    ctx.font = `900 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
    const closeTitle = (beat.title || rawTitle).replace(/\.\.\.$/, '').trim();
    const hLines = wrapTextLines(ctx, closeTitle, stageW * 0.88, 2);
    const nCards = Math.max(1, labels.length);
    const cardGap = Math.round(minSide * 0.026);
    const cardAreaH = isVertical ? Math.min(stageH * 0.50, nCards * minSide * 0.14) : Math.round(minSide * 0.235);
    const totalH = bh + minSide * 0.032 + hLines.length * titleF * 1.2 + minSide * 0.048 + cardAreaH + minSide * 0.06;
    let curY = padTop + Math.max(minSide * 0.03, (stageH - totalH) * 0.46);

    // Centered Closing Badge Pill (reset font to badgeF after measuring title!)
    drawRoundedRect(ctx, cx - bw / 2, curY, bw, bh, bh / 2);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.font = `800 ${badgeF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeTxt, cx, curY + bh / 2 + 0.5, bw - badgeF);
    curY += bh + minSide * 0.032;

    // Centered Bold Summary Title
    ctx.font = `900 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = theme.inkPrimary;
    ctx.textBaseline = 'top';
    hLines.forEach((ln, i) => ctx.fillText(ln, cx, curY + i * titleF * 1.2 + (1 - enter) * 10));
    curY += hLines.length * titleF * 1.2 + minSide * 0.048;

    // 3 Bold Takeaway Cards (3 columns in 16:9, stacked in 9:16)
    const numF = Math.round(minSide * (isVertical ? 0.042 : 0.048));
    const lblF = Math.round(minSide * (isVertical ? 0.029 : 0.033));
    labels.forEach((lbl, idx) => {
      const lp = easeOutCubic(Math.max(0, Math.min(1, (progress - (0.05 + idx * 0.12)) * 2.8)));
      const barCol = idx === 0 ? theme.accent : idx === 1 ? theme.secondaryAccent : '#10B981';
      const cw = isVertical ? stageW : (stageW - cardGap * (nCards - 1)) / nCards;
      const ch = isVertical ? (cardAreaH - cardGap * (nCards - 1)) / nCards : cardAreaH;
      const rx = isVertical ? padX : padX + idx * (cw + cardGap);
      const ry = (isVertical ? curY + idx * (ch + cardGap) : curY) + (1 - lp) * 12;

      ctx.save();
      ctx.globalAlpha = Math.max(0.25, lp);
      ctx.shadowColor = theme.isDark ? 'rgba(0,0,0,0.34)' : 'rgba(15,23,42,0.08)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 5;
      drawRoundedRect(ctx, rx, ry, cw, ch, 14);
      ctx.fillStyle = theme.isDark ? 'rgba(15,23,42,0.88)' : '#FFFFFF';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = idx === 0 ? `${theme.accent}99` : (theme.isDark ? 'rgba(148,163,184,0.24)' : 'rgba(15,23,42,0.14)');
      ctx.lineWidth = idx === 0 ? 2 : 1.4;
      ctx.stroke();

      if (isVertical) {
        drawRoundedRect(ctx, rx + 3, ry + 10, 5, ch - 20, 3);
        ctx.fillStyle = barCol;
        ctx.fill();
        ctx.font = `900 ${numF}px ui-monospace, SFMono-Regular, monospace`;
        ctx.fillStyle = barCol;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`0${idx + 1}`, rx + 20, ry + ch / 2 + 1);
        ctx.font = `800 ${lblF}px "Be Vietnam Pro", system-ui, sans-serif`;
        ctx.fillStyle = theme.inkPrimary;
        const wls = wrapTextLines(ctx, lbl, cw - numF * 2.2 - 24, 2);
        const lh = lblF * 1.24;
        wls.forEach((wl, wi) => ctx.fillText(wl, rx + 20 + numF * 1.65, ry + ch / 2 + (wi - (wls.length - 1) / 2) * lh));
      } else {
        drawRoundedRect(ctx, rx + 16, ry + 3, cw - 32, 5, 3);
        ctx.fillStyle = barCol;
        ctx.fill();
        ctx.font = `900 ${numF}px ui-monospace, SFMono-Regular, monospace`;
        ctx.fillStyle = barCol;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`0${idx + 1}`, rx + 18, ry + 18);
        ctx.font = `800 ${lblF}px "Be Vietnam Pro", system-ui, sans-serif`;
        ctx.fillStyle = theme.inkPrimary;
        const wls = wrapTextLines(ctx, lbl, cw - 36, 3);
        wls.forEach((wl, wi) => ctx.fillText(wl, rx + 18, ry + 26 + numF * 1.15 + wi * lblF * 1.28));
      }
      ctx.restore();
    });

    // Subtle Closing Action Anchor
    const footY = curY + cardAreaH + minSide * 0.036;
    const footF = Math.round(minSide * 0.022);
    ctx.font = `700 ${footF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = theme.inkSecondary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('ỨNG DỤNG NGAY VÀO THỰC TIỄN HỌC PHẦN  ·  CẢM ƠN ĐÃ THEO DÕI', cx, footY, stageW);
    ctx.restore();
    return;
  }

  // === LAYOUT 1: FIRESHIP / STRIPE DEV TERMINAL BOOT ===
  if (style === 'fireship-terminal') {
    drawWarmPaperBackground(ctx, width, height, theme);
    const leftBox = isVertical
      ? { x: width * 0.06, y: height * 0.07, w: width * 0.88, h: height * 0.36 }
      : { x: width * 0.055, y: height * 0.12, w: width * 0.46, h: height * 0.68 };
    const termBox = isVertical
      ? { x: width * 0.06, y: height * 0.45, w: width * 0.88, h: height * 0.34 }
      : { x: width * 0.545, y: height * 0.14, w: width * 0.405, h: height * 0.62 };

    ctx.save();
    ctx.globalAlpha = 0.2 + 0.8 * enter;
    const tx = leftBox.x + 22;
    const tw = leftBox.w - 24;
    const tagF = Math.round(minSide * 0.023);
    const titleF = Math.round(minSide * (rawTitle.length > 42 ? 0.054 : 0.064));
    const pillF = Math.round(minSide * 0.026);
    ctx.font = `900 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
    const lines = wrapTextLines(ctx, rawTitle, tw, 3);
    const estH = tagF * 2.1 + lines.length * titleF * 1.2 + minSide * 0.04 + pillF * 4.4;
    let curY = isVertical
      ? leftBox.y + (1 - enter) * 14
      : leftBox.y + Math.max(0, (leftBox.h - estH) * 0.46) + (1 - enter) * 14;

    // Glowing vertical left stripe aligned cleanly to title stack
    ctx.fillStyle = theme.accent;
    drawRoundedRect(ctx, leftBox.x, curY + 2, 5, Math.min(leftBox.h * 0.72, estH * 0.85) * enter, 3);
    ctx.fill();

    ctx.font = `800 ${tagF}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`> ${domainLabel}`, tx, curY, tw);
    curY += tagF * 2.1;

    ctx.font = `900 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = theme.inkPrimary;
    lines.forEach((ln, i) => ctx.fillText(ln, tx, curY + i * titleF * 1.2));
    curY += lines.length * titleF * 1.2 + minSide * 0.04;

    // Crisp larger keyword chips
    ctx.font = `700 ${pillF}px "Be Vietnam Pro", system-ui, sans-serif`;
    let px = tx;
    labels.forEach((lbl, idx) => {
      const pEnter = easeOutCubic(Math.max(0, Math.min(1, (progress - (0.06 + idx * 0.12)) * 3.0)));
      const pw = Math.min(tw, ctx.measureText(lbl).width + pillF * 1.6);
      const ph = pillF * 1.95;
      if (px + pw > tx + tw) {
        px = tx;
        curY += ph + 10;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0.25, pEnter);
      drawRoundedRect(ctx, px, curY, pw, ph, 8);
      ctx.fillStyle = theme.isDark ? 'rgba(30,41,59,0.88)' : 'rgba(15,23,42,0.08)';
      ctx.fill();
      ctx.strokeStyle = idx === 0 ? theme.accent : `${theme.accent}66`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = theme.inkPrimary;
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, px + pillF * 0.8, curY + ph / 2 + 0.5, pw - pillF);
      ctx.restore();
      px += pw + 10;
    });
    ctx.restore();

    drawOpeningTopicMotif(ctx, 'terminal-code', termBox.x, termBox.y, termBox.w, termBox.h, progress, enter, theme, rawTitle, labels);
    return;
  }

  // === LAYOUT 2: VOX / BLOOMBERG EDITORIAL SPLIT + HIGHLIGHTER SWIPE ===
  if (style === 'vox-editorial-split') {
    drawWarmPaperBackground(ctx, width, height, theme);
    const leftBox = isVertical
      ? { x: width * 0.06, y: height * 0.06, w: width * 0.88, h: height * 0.37 }
      : { x: width * 0.055, y: height * 0.09, w: width * 0.50, h: height * 0.72 };
    const rightBox = isVertical
      ? { x: width * 0.06, y: height * 0.46, w: width * 0.88, h: height * 0.33 }
      : { x: width * 0.585, y: height * 0.12, w: width * 0.365, h: height * 0.66 };

    ctx.save();
    const wmF = Math.round(minSide * 0.34);
    ctx.font = `900 ${wmF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = theme.isDark ? 'rgba(148,163,184,0.06)' : 'rgba(15,23,42,0.045)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('01', leftBox.x - 10, leftBox.y - wmF * 0.14);

    const tagF = Math.round(minSide * 0.023);
    const tagH = tagF * 1.95;
    const titleF = Math.round(minSide * (rawTitle.length > 44 ? 0.054 : 0.066));
    const itemF = Math.round(minSide * (isVertical ? 0.028 : 0.031));
    const itemRowH = Math.round(minSide * (isVertical ? 0.068 : 0.082));
    const itemGap = 10;
    ctx.font = `900 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
    const lines = wrapTextLines(ctx, rawTitle, leftBox.w, 3);
    const totalLeftH = tagH + minSide * 0.036 + lines.length * titleF * 1.2 + minSide * 0.04 + labels.length * (itemRowH + itemGap);
    let curY = isVertical
      ? leftBox.y + (1 - enter) * 12
      : leftBox.y + Math.max(0, (leftBox.h - totalLeftH) * 0.48) + (1 - enter) * 12;

    ctx.font = `800 ${tagF}px "Be Vietnam Pro", system-ui, sans-serif`;
    const tagW = Math.min(leftBox.w, ctx.measureText(domainLabel).width + tagF * 1.7);
    drawRoundedRect(ctx, leftBox.x, curY, tagW, tagH, 5);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.fillText(domainLabel, leftBox.x + tagF * 0.85, curY + tagH / 2 + 0.5, tagW - tagF);
    curY += tagH + minSide * 0.036;

    ctx.font = `900 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.textBaseline = 'top';
    const swipeP = easeOutCubic(Math.max(0, Math.min(1, (progress - 0.06) * 2.5)));
    if (lines[0]) {
      const l1W = Math.min(leftBox.w, ctx.measureText(lines[0]).width + 16);
      ctx.fillStyle = `${theme.accent}38`;
      ctx.fillRect(leftBox.x - 4, curY + titleF * 0.52, l1W * swipeP, titleF * 0.54);
    }
    ctx.fillStyle = theme.inkPrimary;
    lines.forEach((ln, i) => ctx.fillText(ln, leftBox.x, curY + i * titleF * 1.2));
    curY += lines.length * titleF * 1.2 + minSide * 0.04;

    // Bold numbered 01 / 02 / 03 takeaway rows (clean editorial polish)
    const numF = Math.round(itemF * 0.92);
    labels.forEach((lbl, idx) => {
      const lp = easeOutCubic(Math.max(0, Math.min(1, (progress - (0.06 + idx * 0.12)) * 2.8)));
      const ry = curY + idx * (itemRowH + itemGap);
      const barCol = idx === 0 ? theme.accent : theme.secondaryAccent;
      ctx.save();
      ctx.globalAlpha = Math.max(0.25, lp);
      drawRoundedRect(ctx, leftBox.x, ry, leftBox.w, itemRowH, 10);
      ctx.fillStyle = theme.isDark ? 'rgba(30,41,59,0.72)' : 'rgba(255,255,255,0.88)';
      ctx.fill();
      ctx.strokeStyle = idx === 0 ? `${theme.accent}77` : (theme.isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.12)');
      ctx.lineWidth = 1.2;
      ctx.stroke();
      drawRoundedRect(ctx, leftBox.x + 3, ry + 7, 4, itemRowH - 14, 2);
      ctx.fillStyle = barCol;
      ctx.fill();
      ctx.font = `900 ${numF}px ui-monospace, SFMono-Regular, monospace`;
      ctx.fillStyle = barCol;
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${idx + 1}`, leftBox.x + 16, ry + itemRowH / 2 + 0.5);
      ctx.font = `700 ${itemF}px "Be Vietnam Pro", system-ui, sans-serif`;
      ctx.fillStyle = theme.inkPrimary;
      ctx.fillText(lbl, leftBox.x + 16 + numF * 1.8, ry + itemRowH / 2 + 0.5, leftBox.w - 30 - numF * 1.8);
      ctx.restore();
    });
    ctx.restore();

    // Right Live Data Visual Card
    ctx.save();
    drawRoundedRect(ctx, rightBox.x, rightBox.y, rightBox.w, rightBox.h, 18);
    ctx.fillStyle = theme.isDark ? 'rgba(15,23,42,0.78)' : 'rgba(255,255,255,0.92)';
    ctx.fill();
    ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.12)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    drawOpeningTopicMotif(ctx, motif === 'terminal-code' ? 'network-radar' : motif, rightBox.x, rightBox.y, rightBox.w, rightBox.h, progress, enter, theme, rawTitle, labels);
    return;
  }

  // === LAYOUT 3: APPLE KEYNOTE / LINEAR KINETIC AURORA ===
  if (style === 'apple-keynote-kinetic') {
    drawWarmPaperBackground(ctx, width, height, theme);
    // Soft drifting Aurora ambient mesh orbs
    ctx.save();
    const orb1 = ctx.createRadialGradient(
      width * (0.28 + 0.08 * Math.sin(progress * Math.PI * 2)),
      height * 0.34,
      10,
      width * 0.32,
      height * 0.34,
      minSide * 0.52,
    );
    orb1.addColorStop(0, `${theme.accent}36`);
    orb1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orb1;
    ctx.fillRect(0, 0, width, height);

    const orb2 = ctx.createRadialGradient(
      width * (0.74 - 0.08 * Math.cos(progress * Math.PI * 2)),
      height * 0.56,
      10,
      width * 0.72,
      height * 0.56,
      minSide * 0.48,
    );
    orb2.addColorStop(0, `${theme.secondaryAccent}32`);
    orb2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orb2;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // Clean subtle ambient concentric light rings (NEVER raw diagram nodes/dots colliding behind centered title text!)
    ctx.save();
    ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.09)' : 'rgba(15,23,42,0.06)';
    ctx.lineWidth = 1.2;
    const ringCx = width * 0.5;
    const ringCy = height * 0.44;
    for (let ri = 1; ri <= 3; ri += 1) {
      ctx.beginPath();
      ctx.arc(ringCx, ringCy, minSide * (0.26 + ri * 0.14), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Masked Kinetic Slide-Up Display Headline + Domain Eyebrow Pill
    const cx = width * 0.5;
    const tagF = Math.round(minSide * 0.022);
    const titleF = Math.round(minSide * (rawTitle.length > 44 ? 0.056 : 0.068));
    const pillF = Math.round(minSide * (isVertical ? 0.025 : 0.0245));
    ctx.save();
    ctx.font = `900 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = wrapTextLines(ctx, rawTitle, width * 0.84, 3);
    const lineH = titleF * 1.22;
    const tagH = tagF * 1.9;
    const ph = pillF * 2.1;

    // Pre-layout frosted pills across 1 or 2 balanced rows so NO pill is ever horizontally squished!
    ctx.font = `700 ${pillF}px "Be Vietnam Pro", system-ui, sans-serif`;
    const pillGap = 12;
    const rowGap = 10;
    const maxRowW = width * 0.88;
    const pillItems = labels.map((lbl, idx) => ({
      lbl,
      idx,
      w: Math.min(maxRowW, Math.ceil(ctx.measureText(lbl).width + pillF * 2.1)),
    }));
    const pillRows: Array<Array<{ lbl: string; idx: number; w: number }>> = [];
    for (const item of pillItems) {
      const curRow = pillRows[pillRows.length - 1];
      const curW = curRow
        ? curRow.reduce((acc, it) => acc + it.w, 0) + curRow.length * pillGap
        : 0;
      if (!curRow || curW + item.w > maxRowW) {
        pillRows.push([item]);
      } else {
        curRow.push(item);
      }
    }
    const pillsBlockH = pillRows.length * ph + Math.max(0, pillRows.length - 1) * rowGap;
    const fullStackH = tagH + minSide * 0.032 + lines.length * lineH + minSide * 0.072 + pillsBlockH;
    const stackTop = Math.max(height * 0.08, (height * 0.84 - fullStackH) / 2);

    ctx.font = `800 ${tagF}px "Be Vietnam Pro", system-ui, sans-serif`;
    const tagW = Math.min(width * 0.72, ctx.measureText(domainLabel).width + tagF * 2.0);
    drawRoundedRect(ctx, cx - tagW / 2, stackTop, tagW, tagH, tagH / 2);
    ctx.fillStyle = `${theme.accent}26`;
    ctx.fill();
    ctx.strokeStyle = `${theme.accent}88`;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = theme.accent;
    ctx.fillText(domainLabel, cx, stackTop + tagH / 2 + 0.5, tagW - tagF);

    const blockTop = stackTop + tagH + minSide * 0.032;
    ctx.font = `900 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
    lines.forEach((ln, idx) => {
      const lp = easeOutCubic(Math.max(0, Math.min(1, (progress - idx * 0.08) * 2.8)));
      const rowTop = blockTop + idx * lineH;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, rowTop - 4, width, lineH + 6);
      ctx.clip();
      ctx.fillStyle = theme.inkPrimary;
      ctx.fillText(ln, cx, rowTop + lineH * 0.52 + (1 - lp) * lineH);
      ctx.restore();
    });

    // Specular light line
    const lineY = blockTop + lines.length * lineH + minSide * 0.024;
    const lw = width * 0.34 * enter;
    const lg = ctx.createLinearGradient(cx - lw / 2, lineY, cx + lw / 2, lineY);
    lg.addColorStop(0, 'rgba(255,255,255,0)');
    lg.addColorStop(0.5, theme.accent);
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(cx - lw / 2, lineY, lw, 3.5);

    // Uniform-Typography Frosted Glass Keyword Pills (auto-wrapped into balanced centered rows!)
    ctx.font = `700 ${pillF}px "Be Vietnam Pro", system-ui, sans-serif`;
    let rowY = lineY + minSide * 0.042;
    for (const row of pillRows) {
      const totalRowW = row.reduce((a, b) => a + b.w, 0) + pillGap * Math.max(0, row.length - 1);
      let px = cx - totalRowW / 2;
      for (const item of row) {
        const pp = easeOutCubic(Math.max(0, Math.min(1, (progress - (0.08 + item.idx * 0.12)) * 2.8)));
        const pw = item.w;
        ctx.save();
        ctx.globalAlpha = Math.max(0.25, pp);
        drawRoundedRect(ctx, px, rowY + (1 - pp) * 12, pw, ph, ph / 2);
        ctx.fillStyle = theme.isDark ? 'rgba(30,41,59,0.84)' : 'rgba(255,255,255,0.94)';
        ctx.fill();
        ctx.strokeStyle =
          item.idx === 0 ? theme.accent : theme.isDark ? 'rgba(148,163,184,0.32)' : 'rgba(15,23,42,0.14)';
        ctx.lineWidth = item.idx === 0 ? 1.8 : 1.3;
        ctx.stroke();
        ctx.fillStyle = theme.inkPrimary;
        ctx.fillText(item.lbl, px + pw / 2, rowY + (1 - pp) * 12 + ph / 2 + 0.5, pw - pillF * 1.4);
        ctx.restore();
        px += pw + pillGap;
      }
      rowY += ph + rowGap;
    }
    ctx.restore();
    return;
  }

  // === LAYOUT 4: TED-ED / KURZGESAGT STORY POSTER ===
  if (style === 'teded-story-poster') {
    drawWarmPaperBackground(ctx, width, height, theme);
    // Large decorative curved organic color blob on right
    ctx.save();
    ctx.beginPath();
    ctx.arc(width * (isVertical ? 0.5 : 0.78), height * (isVertical ? 0.66 : 0.45), minSide * (isVertical ? 0.42 : 0.48), 0, Math.PI * 2);
    ctx.fillStyle = `${theme.accent}20`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(width * (isVertical ? 0.5 : 0.76), height * (isVertical ? 0.66 : 0.45), minSide * (isVertical ? 0.31 : 0.36), 0, Math.PI * 2);
    ctx.fillStyle = theme.isDark ? 'rgba(15,23,42,0.84)' : 'rgba(255,255,255,0.92)';
    ctx.fill();
    ctx.strokeStyle = `${theme.accent}88`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    const medalR = minSide * (isVertical ? 0.26 : 0.29);
    const mx = width * (isVertical ? 0.5 : 0.76);
    const my = height * (isVertical ? 0.66 : 0.45);
    drawOpeningTopicMotif(ctx, motif, mx - medalR, my - medalR, medalR * 2, medalR * 2, progress, enter, theme, rawTitle, labels);

    // Elevated Editorial Title Card on left (content-hugged height, vertically balanced — zero empty white void!)
    const cardW = isVertical ? width * 0.88 : width * 0.49;
    const pad = Math.round(cardW * 0.072);
    const tagF = Math.round(minSide * 0.022);
    const titleF = Math.round(minSide * (rawTitle.length > 42 ? 0.048 : 0.058));
    const pF = Math.round(minSide * (isVertical ? 0.028 : 0.030));
    const rowH = Math.round(minSide * (isVertical ? 0.064 : 0.076));
    const rowGap = 9;
    ctx.save();
    ctx.font = `900 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
    const lines = wrapTextLines(ctx, rawTitle, cardW - pad * 2, 3);
    ctx.restore();
    const contentH = tagF * 2.0 + minSide * 0.028 + lines.length * titleF * 1.2 + minSide * 0.032 + labels.length * rowH + Math.max(0, labels.length - 1) * rowGap;
    const cardH = Math.min(height * (isVertical ? 0.40 : 0.72), pad * 1.7 + contentH);
    const card = isVertical
      ? { x: width * 0.06, y: height * 0.05, w: cardW, h: cardH }
      : { x: width * 0.05, y: Math.max(height * 0.08, (height * 0.86 - cardH) / 2), w: cardW, h: cardH };

    ctx.save();
    ctx.shadowColor = theme.isDark ? 'rgba(0,0,0,0.45)' : 'rgba(15,23,42,0.12)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    drawRoundedRect(ctx, card.x, card.y + (1 - enter) * 14, card.w, card.h, 20);
    ctx.fillStyle = theme.isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.97)';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.10)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    let cy = card.y + (1 - enter) * 14 + pad * 0.85;
    // Domain eyebrow badge pill
    ctx.font = `800 ${tagF}px "Be Vietnam Pro", system-ui, sans-serif`;
    const bw = Math.min(card.w - pad * 2, ctx.measureText(domainLabel).width + tagF * 1.6);
    const bh = tagF * 1.9;
    drawRoundedRect(ctx, card.x + pad, cy, bw, bh, 6);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(domainLabel, card.x + pad + tagF * 0.8, cy + bh / 2 + 0.5, bw - tagF);
    cy += bh + minSide * 0.028;

    ctx.font = `900 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = theme.inkPrimary;
    ctx.textBaseline = 'top';
    lines.forEach((ln, i) => ctx.fillText(ln, card.x + pad, cy + i * titleF * 1.2));
    cy += lines.length * titleF * 1.2 + minSide * 0.032;

    const numF = Math.round(pF * 0.9);
    labels.forEach((lbl, idx) => {
      const lp = easeOutCubic(Math.max(0, Math.min(1, (progress - (0.06 + idx * 0.12)) * 2.8)));
      const ry = cy + idx * (rowH + rowGap);
      const barCol = idx === 0 ? theme.accent : idx === 1 ? theme.secondaryAccent : '#10B981';
      ctx.save();
      ctx.globalAlpha = Math.max(0.25, lp);
      drawRoundedRect(ctx, card.x + pad, ry, card.w - pad * 2, rowH, 10);
      ctx.fillStyle = theme.isDark ? 'rgba(30,41,59,0.75)' : 'rgba(248,250,252,0.95)';
      ctx.fill();
      ctx.strokeStyle = idx === 0 ? `${theme.accent}55` : 'rgba(15,23,42,0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();
      drawRoundedRect(ctx, card.x + pad + 3, ry + 6, 4, rowH - 12, 2);
      ctx.fillStyle = barCol;
      ctx.fill();
      ctx.font = `900 ${numF}px ui-monospace, SFMono-Regular, monospace`;
      ctx.fillStyle = barCol;
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${idx + 1}`, card.x + pad + 16, ry + rowH / 2 + 0.5);
      ctx.font = `700 ${pF}px "Be Vietnam Pro", system-ui, sans-serif`;
      ctx.fillStyle = theme.inkPrimary;
      ctx.fillText(lbl, card.x + pad + 16 + numF * 1.8, ry + rowH / 2 + 0.5, card.w - pad * 2 - 28 - numF * 1.8);
      ctx.restore();
    });
    ctx.restore();
    return;
  }

  // === LAYOUT 5: NETFLIX DOCUMENTARY 2.39:1 CINEMA OPENER ===
  if (style === 'netflix-cinema-239') {
    ctx.fillStyle = '#05070B';
    ctx.fillRect(0, 0, width, height);
    const topBar = isVertical ? height * 0.14 : height * 0.115;
    const botBar = isVertical ? height * 0.20 : height * 0.16;
    const viewH = height - topBar - botBar;

    // Deep atmospheric cinema stage inside 2.39:1 window
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, topBar, width, viewH);
    ctx.clip();
    const bg = ctx.createRadialGradient(width * 0.5, topBar + viewH * 0.48, 12, width * 0.5, topBar + viewH * 0.5, width * 0.65);
    bg.addColorStop(0, `${theme.accent}38`);
    bg.addColorStop(0.55, '#0F172A');
    bg.addColorStop(1, '#020617');
    ctx.fillStyle = bg;
    ctx.fillRect(0, topBar, width, viewH);

    // Subtle drifting bokeh particles
    for (let i = 0; i < 16; i += 1) {
      const px = ((i * 97 + progress * 48 * ((i % 3) + 1)) % width);
      const py = topBar + ((i * 61) % Math.max(40, viewH));
      ctx.beginPath();
      ctx.arc(px, py, 1.5 + (i % 3), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(248,250,252,0.22)';
      ctx.fill();
    }

    // Cinematic Title + Flare Line
    const cx = width * 0.5;
    const cy = topBar + viewH * 0.45;
    const titleF = Math.round(minSide * (rawTitle.length > 44 ? 0.048 : 0.058));
    ctx.font = `900 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 18;
    const lines = wrapTextLines(ctx, rawTitle, width * 0.84, 3);
    const lh = titleF * 1.26;
    const startY = cy - ((lines.length - 1) * lh) / 2 + (1 - enter) * 14;
    ctx.globalAlpha = 0.25 + 0.75 * enter;
    lines.forEach((ln, i) => ctx.fillText(ln, cx, startY + i * lh));
    ctx.shadowBlur = 0;

    // Horizontal cinema anamorphic lens flare
    const flareY = startY + lines.length * lh * 0.65 + 10;
    const fw = width * 0.52 * enter;
    const fg = ctx.createLinearGradient(cx - fw / 2, flareY, cx + fw / 2, flareY);
    fg.addColorStop(0, 'rgba(255,255,255,0)');
    fg.addColorStop(0.5, theme.accent);
    fg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(cx - fw / 2, flareY, fw, 2.5);

    const subF = Math.round(minSide * 0.023);
    ctx.font = `600 ${subF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText(labels.join('   •   '), cx, flareY + subF * 1.7, width * 0.84);
    ctx.restore();

    // Top bar documentary metadata
    const mf = Math.round(minSide * 0.018);
    ctx.save();
    ctx.font = `700 ${mf}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`● TƯ LIỆU · ${domainLabel}`, width * 0.045, topBar / 2);
    ctx.fillStyle = '#94A3B8';
    ctx.textAlign = 'right';
    ctx.fillText('2.39:1 DOCUMENTARY', width * 0.955, topBar / 2);
    ctx.restore();
    return;
  }

  // === LAYOUT 6: ARCHDAILY / AUTOCAD BLUEPRINT SHEET ===
  if (style === 'arch-blueprint-sheet') {
    drawWarmPaperBackground(ctx, width, height, theme);
    ctx.save();
    const gStep = Math.max(22, Math.round(minSide * 0.05));
    ctx.strokeStyle = theme.isDark ? 'rgba(56,189,248,0.11)' : 'rgba(37,99,235,0.08)';
    ctx.lineWidth = 1;
    for (let gx = gStep; gx < width; gx += gStep) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, height); ctx.stroke();
    }
    for (let gy = gStep; gy < height; gy += gStep) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(width, gy); ctx.stroke();
    }

    // Technical Sheet Frame + Perimeter Ruler Ticks
    const padX = width * 0.04;
    const padTop = height * 0.06;
    const padBot = height * 0.16;
    const sheetW = width - padX * 2;
    const sheetH = height - padTop - padBot;
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, padTop, sheetW, sheetH);

    // Animated axis crosshair lines
    ctx.setLineDash([7, 5]);
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(padX, padTop + sheetH * 0.52);
    ctx.lineTo(padX + sheetW * enter, padTop + sheetH * 0.52);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // CAD Motif on right side of sheet
    const motifBox = isVertical
      ? { x: padX + sheetW * 0.06, y: padTop + sheetH * 0.52, w: sheetW * 0.88, h: sheetH * 0.42 }
      : { x: padX + sheetW * 0.54, y: padTop + sheetH * 0.08, w: sheetW * 0.42, h: sheetH * 0.64 };
    drawOpeningTopicMotif(ctx, 'cad-blueprint', motifBox.x, motifBox.y, motifBox.w, motifBox.h, progress, enter, theme, rawTitle, labels);

    // Left Architectural Headline + 01 / 02 / 03 Technical Spec Index (balanced, zero bottom-left void!)
    const tx = padX + sheetW * 0.04;
    const tw = isVertical ? sheetW * 0.90 : sheetW * 0.47;
    let ty = padTop + sheetH * 0.10;
    const monoF = Math.round(minSide * 0.022);
    ctx.font = `700 ${monoF}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`SHEET 01 // ${domainLabel}`, tx, ty, tw);
    ty += monoF * 1.9;

    const titleF = Math.round(minSide * (rawTitle.length > 42 ? 0.050 : 0.058));
    ctx.font = `900 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = theme.inkPrimary;
    const lines = wrapTextLines(ctx, rawTitle, tw, 3);
    lines.forEach((ln, i) => ctx.fillText(ln, tx, ty + i * titleF * 1.2));
    ty += lines.length * titleF * 1.2 + minSide * 0.045;

    if (!isVertical) {
      const specF = Math.round(minSide * 0.026);
      labels.forEach((lbl, idx) => {
        const lp = easeOutCubic(Math.max(0, Math.min(1, (progress - (0.06 + idx * 0.12)) * 2.8)));
        const ry = ty + idx * Math.round(minSide * 0.062);
        ctx.save();
        ctx.globalAlpha = Math.max(0.3, lp);
        ctx.font = `800 ${Math.round(specF * 0.9)}px ui-monospace, SFMono-Regular, monospace`;
        ctx.fillStyle = idx === 0 ? theme.accent : theme.secondaryAccent;
        ctx.fillText(`0${idx + 1}`, tx, ry);
        ctx.font = `700 ${specF}px "Be Vietnam Pro", system-ui, sans-serif`;
        ctx.fillStyle = theme.inkPrimary;
        ctx.fillText(lbl, tx + specF * 1.8, ry, tw - specF * 2.0);
        ctx.restore();
      });
    }

    // Engineering Title Block at bottom-right of CAD sheet
    const tbW = sheetW * 0.44;
    const tbH = Math.max(46, sheetH * 0.16);
    const tbX = padX + sheetW - tbW;
    const tbY = padTop + sheetH - tbH;
    ctx.fillStyle = theme.isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)';
    ctx.fillRect(tbX, tbY, tbW, tbH);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(tbX, tbY, tbW, tbH);
    ctx.font = `700 ${Math.max(10, Math.round(minSide * 0.018))}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillStyle = theme.inkSecondary;
    ctx.textBaseline = 'middle';
    const joinedLabels = labels.join('  ·  ');
    ctx.fillText(joinedLabels, tbX + 12, tbY + tbH * 0.36, tbW - 24);
    ctx.fillStyle = theme.accent;
    ctx.fillText('DWG NO. 01   ·   REV A   ·   1:1', tbX + 12, tbY + tbH * 0.72, tbW - 24);
    ctx.restore();
    return;
  }

  // === LAYOUT 7: SWISS / BAUHAUS ASYMMETRIC GRID (01 / 02 / 03) ===
  if (style === 'swiss-bauhaus-grid') {
    drawWarmPaperBackground(ctx, width, height, theme);
    const padX = width * 0.05;
    const padTop = height * 0.075;
    const padBot = height * 0.165;
    const gridW = width - padX * 2;
    const gridH = height - padTop - padBot;
    const splitX = padX + gridW * 0.56;

    ctx.save();
    // Crisp Swiss structural rules
    ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, padTop); ctx.lineTo(padX + gridW, padTop);
    ctx.moveTo(padX, padTop + gridH); ctx.lineTo(padX + gridW, padTop + gridH);
    if (!isVertical) {
      ctx.moveTo(splitX, padTop); ctx.lineTo(splitX, padTop + gridH);
    }
    ctx.stroke();

    // Left Hero Headline Block (vertically balanced inside grid!)
    const tx = padX;
    const tw = isVertical ? gridW : gridW * 0.52;
    const tagF = Math.round(minSide * (isVertical ? 0.024 : 0.025));
    const titleF = Math.round(
      minSide * (isVertical ? (rawTitle.length > 42 ? 0.056 : 0.066) : (rawTitle.length > 42 ? 0.064 : 0.076)),
    );
    ctx.font = `900 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
    const lines = wrapTextLines(ctx, rawTitle, tw, 3);
    const titleBlockH = lines.length * titleF * 1.18;
    const badgeH = tagF * 2.0;
    const footerH = Math.round(minSide * 0.042);
    const totalLeftH = badgeH + minSide * 0.042 + titleBlockH + minSide * 0.055 + footerH;
    let ty = isVertical
      ? padTop + minSide * 0.045
      : padTop + Math.max(minSide * 0.04, (gridH - totalLeftH) * 0.48);

    // Bold domain badge pill
    ctx.font = `800 ${tagF}px "Be Vietnam Pro", system-ui, sans-serif`;
    const tagW = Math.min(tw, ctx.measureText(domainLabel).width + tagF * 1.8);
    drawRoundedRect(ctx, tx, ty, tagW, badgeH, 6);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(domainLabel, tx + tagF * 0.9, ty + badgeH / 2 + 0.5, tagW - tagF * 1.4);
    ty += badgeH + minSide * 0.042;

    // Commanding Hero Title
    ctx.font = `900 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = theme.inkPrimary;
    ctx.textBaseline = 'top';
    lines.forEach((ln, i) => ctx.fillText(ln, tx, ty + i * titleF * 1.18 + (1 - enter) * 14));
    ty += titleBlockH + minSide * 0.048;

    // Crisp Editorial Accent Rule + Subtitle Anchor
    const ruleW = Math.min(tw * 0.42, minSide * 0.28) * enter;
    ctx.fillStyle = theme.accent;
    drawRoundedRect(ctx, tx, ty, Math.max(24, ruleW), 4, 2);
    ctx.fill();
    const metaF = Math.round(minSide * 0.022);
    ctx.font = `700 ${metaF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = theme.inkSecondary;
    ctx.fillText(`BÀI GIẢNG CHUYÊN ĐỀ  ·  ${labels.length} TRỌNG TÂM`, tx, ty + 14, tw);

    // Right 01 / 02 / 03 Elevated Editorial Cards (bold, balanced, legible at 16:9!)
    const colX = isVertical ? padX : splitX + gridW * 0.035;
    const colW = isVertical ? gridW : gridW * 0.405;
    const cardGap = Math.round(minSide * 0.026);
    const nItems = Math.max(1, labels.length);
    const availH = isVertical ? gridH * 0.44 : gridH * 0.82;
    const cardH = Math.min(
      Math.round(minSide * (isVertical ? 0.13 : 0.205)),
      Math.floor((availH - cardGap * (nItems - 1)) / nItems),
    );
    const stackH = cardH * nItems + cardGap * (nItems - 1);
    const colTop = isVertical
      ? padTop + gridH * 0.52
      : padTop + (gridH - stackH) / 2;
    const numF = Math.round(minSide * (isVertical ? 0.044 : 0.056));
    const lblF = Math.round(minSide * (isVertical ? 0.030 : 0.036));

    labels.forEach((lbl, idx) => {
      const lp = easeOutCubic(Math.max(0, Math.min(1, (progress - (0.06 + idx * 0.14)) * 2.8)));
      const ry = colTop + idx * (cardH + cardGap) + (1 - lp) * 12;
      const barCol = idx === 0 ? theme.accent : theme.secondaryAccent;
      ctx.save();
      ctx.globalAlpha = Math.max(0.2, lp);
      // Soft elevated card surface
      ctx.shadowColor = theme.isDark ? 'rgba(0,0,0,0.32)' : 'rgba(15,23,42,0.08)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      drawRoundedRect(ctx, colX, ry, colW, cardH, 12);
      ctx.fillStyle = theme.isDark ? 'rgba(15,23,42,0.82)' : 'rgba(255,255,255,0.92)';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = idx === 0 ? `${theme.accent}99` : (theme.isDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.16)');
      ctx.lineWidth = idx === 0 ? 2 : 1.4;
      ctx.stroke();

      // Left vertical accent stripe inside card
      drawRoundedRect(ctx, colX + 3, ry + 10, 5, cardH - 20, 3);
      ctx.fillStyle = barCol;
      ctx.fill();

      // Bold oversized 01 / 02 / 03 numeral
      ctx.font = `900 ${numF}px ui-monospace, SFMono-Regular, monospace`;
      ctx.fillStyle = barCol;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const numX = colX + 20;
      ctx.fillText(`0${idx + 1}`, numX, ry + cardH / 2 + 1);

      // Crisp bold item label vertically centered beside numeral
      const textX = numX + numF * 1.55;
      const textMaxW = Math.max(80, colX + colW - textX - 16);
      ctx.font = `800 ${lblF}px "Be Vietnam Pro", system-ui, sans-serif`;
      ctx.fillStyle = theme.inkPrimary;
      const wls = wrapTextLines(ctx, lbl, textMaxW, 2);
      const lineH = lblF * 1.24;
      const textStartY = ry + cardH / 2 - ((wls.length - 1) * lineH) / 2;
      wls.forEach((wl, wi) => ctx.fillText(wl, textX, textStartY + wi * lineH));
      ctx.restore();
    });
    ctx.restore();
    return;
  }

  // === LAYOUT 8: 3BLUE1BROWN ACADEMIC MATH & SCIENCE STAGE ===
  drawWarmPaperBackground(ctx, width, height, theme);

  ctx.save();
  const cx = width * 0.5;
  const titleF = Math.round(minSide * (rawTitle.length > 44 ? 0.046 : 0.056));
  ctx.font = `800 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cardW = width * 0.86;
  const cardX = cx - cardW / 2;
  const lines = wrapTextLines(ctx, rawTitle, cardW * 0.90, 2);
  const lh = titleF * 1.24;
  const cardH = lines.length * lh + minSide * 0.145;
  const cardY = height * (isVertical ? 0.075 : 0.08) + (1 - enter) * 10;

  // Top Header Card (zero overlap with the live visual stage below!)
  ctx.save();
  ctx.shadowColor = theme.isDark ? 'rgba(0,0,0,0.38)' : 'rgba(15,23,42,0.07)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 20);
  ctx.fillStyle = theme.isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,253,249,0.94)';
  ctx.fill();
  ctx.restore();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 20);
  ctx.strokeStyle = `${theme.accent}52`;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const textStartY = cardY + cardH * 0.35 - ((lines.length - 1) * lh) / 2;
  ctx.fillStyle = theme.inkPrimary;
  lines.forEach((ln, i) => ctx.fillText(ln, cx, textStartY + i * lh));

  const barY = cardY + cardH * 0.65;
  const barW = cardW * 0.20 * enter;
  ctx.fillStyle = theme.accent;
  drawRoundedRect(ctx, cx - barW / 2, barY, barW, 3.5, 2);
  ctx.fill();

  const tagF = Math.round(minSide * 0.0225);
  ctx.font = `600 ${tagF}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = theme.inkSecondary;
  ctx.fillText(labels.join('  •  '), cx, barY + tagF * 1.4, cardW - 36);
  ctx.restore();

  // Dedicated Unobstructed Live Visual Stage Panel below header (leaves safe bottom margin for subtitles)
  const stageTop = cardY + cardH + height * 0.032;
  const stageBot = height * (isVertical ? 0.81 : 0.835);
  const stageH = Math.max(120, stageBot - stageTop);
  ctx.save();
  drawRoundedRect(ctx, cardX, stageTop, cardW, stageH, 20);
  ctx.fillStyle = theme.isDark ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.72)';
  ctx.fill();
  ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.09)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  drawOpeningTopicMotif(
    ctx,
    motif === 'terminal-code' ? 'math-waves' : motif,
    cardX + Math.round(cardW * 0.015),
    stageTop + Math.round(stageH * 0.04),
    cardW - Math.round(cardW * 0.03),
    stageH - Math.round(stageH * 0.08),
    progress,
    enter,
    theme,
    rawTitle,
    labels,
  );
}

function drawPileGroupStressDiagram(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  beat: VideoBeat,
  progress: number,
  theme: VideoThemeSpec,
) {
  drawWarmPaperBackground(ctx, width, height, theme);
  const stage = beat.diagramStage ?? 2;
  const labels = beat.diagramLabels ?? ['Đáy tầng hầm', 'Vùng ứng suất', 'Móng ảo'];
  const anim = easeOutCubic(Math.min(1, progress * 1.5));
  const pulse = 1 + 0.04 * Math.sin(progress * Math.PI * 5);
  const minSide = Math.min(width, height);

  const datumY = height * 0.21;
  const soilY = height * 0.66;
  const marginX = width * 0.11;

  ctx.save();
  // Datum line ("Đáy tầng hầm")
  ctx.strokeStyle = theme.isDark ? '#94A3B8' : '#3F3B36';
  ctx.lineWidth = Math.max(2, minSide * 0.003);
  ctx.beginPath();
  ctx.moveTo(marginX, datumY);
  ctx.lineTo(width - marginX, datumY);
  ctx.stroke();

  ctx.font = `600 ${Math.round(minSide * 0.028)}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = theme.inkPrimary;
  ctx.textAlign = 'left';
  ctx.fillText(labels[0] || 'Đáy tầng hầm', marginX + 6, datumY - 12);

  // Soft sage-green soil layer (deflects downward smoothly at stage >= 2!)
  const deflection =
    stage >= 3
      ? height * 0.052 * anim
      : stage === 2
        ? height * 0.018 * anim
        : 0;
  ctx.beginPath();
  ctx.moveTo(marginX, soilY);
  ctx.bezierCurveTo(
    width * 0.34,
    soilY,
    width * 0.4,
    soilY + deflection,
    width * 0.5,
    soilY + deflection,
  );
  ctx.bezierCurveTo(
    width * 0.6,
    soilY + deflection,
    width * 0.66,
    soilY,
    width - marginX,
    soilY,
  );
  ctx.lineTo(width - marginX, height * 0.88);
  ctx.lineTo(marginX, height * 0.88);
  ctx.closePath();
  ctx.fillStyle = 'rgba(155, 169, 152, 0.38)';
  ctx.fill();

  ctx.strokeStyle = '#526050';
  ctx.lineWidth = Math.max(2, minSide * 0.003);
  ctx.beginPath();
  ctx.moveTo(marginX, soilY);
  ctx.bezierCurveTo(
    width * 0.34,
    soilY,
    width * 0.4,
    soilY + deflection,
    width * 0.5,
    soilY + deflection,
  );
  ctx.bezierCurveTo(
    width * 0.6,
    soilY + deflection,
    width * 0.66,
    soilY,
    width - marginX,
    soilY,
  );
  ctx.stroke();

  // Single pile (stage 0-1) vs 4-pile group (stage 2-3)
  const pileTopY = height * 0.36;
  const pileH = height * 0.255;
  const pileW = minSide * 0.055;
  const pileCenters =
    stage <= 1
      ? [width * 0.5]
      : [width * 0.33, width * 0.443, width * 0.556, width * 0.67];

  // Concentric breathing stress bulbs ("củ hành áp lực")
  const bulbRxBase = minSide * (stage <= 1 ? 0.13 : 0.115) * (0.68 + 0.32 * anim) * pulse;
  const bulbRyBase = height * (stage <= 1 ? 0.105 : 0.088) * (0.68 + 0.32 * anim) * pulse;
  const isOverlapping = stage >= 2;
  const isCritical = stage >= 3;

  for (const cx of pileCenters) {
    const cy = pileTopY + pileH * 0.84;
    for (let ring = 3; ring >= 1; ring -= 1) {
      const s = 0.45 + ring * 0.28;
      ctx.beginPath();
      ctx.ellipse(cx, cy, bulbRxBase * s, bulbRyBase * s, 0, 0, Math.PI * 2);
      if (isCritical) {
        ctx.fillStyle =
          ring === 3
            ? 'rgba(239, 68, 68, 0.22)'
            : ring === 2
              ? 'rgba(220, 38, 38, 0.28)'
              : 'rgba(185, 28, 28, 0.36)';
      } else if (isOverlapping) {
        ctx.fillStyle =
          ring === 3
            ? 'rgba(245, 158, 11, 0.22)'
            : ring === 2
              ? 'rgba(234, 88, 12, 0.28)'
              : 'rgba(194, 65, 12, 0.34)';
      } else {
        ctx.fillStyle =
          ring === 3
            ? 'rgba(250, 204, 21, 0.24)'
            : ring === 2
              ? 'rgba(245, 158, 11, 0.28)'
              : 'rgba(217, 119, 6, 0.34)';
      }
      ctx.fill();
    }
  }

  // Pile cap
  if (stage >= 2) {
    const capLeft = pileCenters[0] - pileW * 0.85;
    const capRight = pileCenters[pileCenters.length - 1] + pileW * 0.85;
    const capH = height * 0.042;
    ctx.fillStyle = '#2A2D2A';
    ctx.fillRect(capLeft, pileTopY - capH * 0.78, capRight - capLeft, capH);
  }

  // Charcoal concrete piles
  ctx.fillStyle = '#2F3330';
  for (const cx of pileCenters) {
    ctx.fillRect(cx - pileW / 2, pileTopY, pileW, pileH);
  }

  // Animated downward load indicator arrow at top center
  const bob = Math.sin(progress * Math.PI * 6) * 5;
  const loadY1 = datumY + height * 0.025 + bob;
  const loadY2 = datumY + height * 0.08 + bob;
  ctx.strokeStyle = '#B91C1C';
  ctx.fillStyle = '#B91C1C';
  ctx.lineWidth = Math.max(3, minSide * 0.005);
  ctx.beginPath();
  ctx.moveTo(width * 0.5, loadY1);
  ctx.lineTo(width * 0.5, loadY2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(width * 0.5, loadY2 + 8);
  ctx.lineTo(width * 0.5 - 8, loadY2 - 4);
  ctx.lineTo(width * 0.5 + 8, loadY2 - 4);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawGeneric2DDiagram(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  beat: VideoBeat,
  _progress: number,
  theme: VideoThemeSpec,
) {
  // NEVER fabricate fake 3-box template diagrams when AI H5 failed or hasn't been generated yet!
  // Instead, render an honest, unmistakable status panel (Red Error Card if AI failed, Clean Pending Card if waiting for AI).
  drawWarmPaperBackground(ctx, width, height, theme);
  const minSide = Math.min(width, height);
  const isError = Boolean(beat.h5TemplateId && beat.h5TemplateId.startsWith('error:'));
  const errorDetail = isError ? beat.h5TemplateId!.slice('error:'.length).trim() : '';

  const cardW = Math.min(width * 0.84, 720);
  const cardH = Math.min(height * 0.54, 300);
  const cardX = (width - cardW) / 2;
  const cardY = (height - cardH) / 2 - height * 0.03;

  const accentColor = isError ? '#EF4444' : '#F59E0B';
  const cardFill = theme.isDark
    ? isError
      ? 'rgba(127, 29, 29, 0.24)'
      : 'rgba(30, 41, 59, 0.88)'
    : isError
      ? 'rgba(254, 226, 226, 0.92)'
      : 'rgba(255, 251, 235, 0.94)';

  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 18);
  ctx.fillStyle = cardFill;
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Status badge pill
  const badgeText = isError ? 'LỖI AI / MẤT KẾT NỐI — CHƯA VẼ ĐƯỢC CẢNH NÀY' : 'CẢNH CHƯA ĐƯỢC AI VẼ HOẠT HÌNH H5';
  const badgeFont = Math.max(12, Math.round(minSide * 0.022));
  ctx.font = `800 ${badgeFont}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accentColor;
  ctx.fillText(badgeText, width * 0.5, cardY + cardH * 0.2);

  // Beat title
  const titleFont = Math.max(16, Math.round(minSide * 0.036));
  ctx.font = `800 ${titleFont}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = theme.inkPrimary;
  const titleLines = wrapTextLines(ctx, beat.title || 'Cảnh chưa hoàn tất', cardW - 56, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, width * 0.5, cardY + cardH * 0.42 + idx * (titleFont * 1.25));
  });

  // Reason / guidance text
  const subFont = Math.max(12, Math.round(minSide * 0.023));
  ctx.font = `500 ${subFont}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = theme.inkSecondary;
  const detailText = isError
    ? `Chi tiết lỗi: ${errorDetail || 'Kết nối AI bị gián đoạn'}. Hệ thống không tự chèn mẫu 3 hộp — hãy bấm "Vẽ lại cảnh lỗi" để AI tạo lại!`
    : 'Hệ thống không tự chèn template mẫu 3 hộp. Hãy bấm "Vẽ H5 cảnh này" hoặc "Ảnh + H5 toàn bộ" để AI tạo đồ họa đúng nội dung.';
  const detailLines = wrapTextLines(ctx, detailText, cardW - 64, 3);
  const detailStartY = cardY + cardH * (titleLines.length > 1 ? 0.67 : 0.62);
  detailLines.forEach((line, idx) => {
    ctx.fillText(line, width * 0.5, detailStartY + idx * (subFont * 1.38));
  });

  ctx.restore();
}

export function computePhotoRect(
  imgWidth: number,
  imgHeight: number,
  canvasWidth: number,
  canvasHeight: number,
  beat: Pick<VideoBeat, 'focusX' | 'focusY'>,
  zoom: number,
): PhotoRect {
  const safeImgW = Math.max(1, imgWidth);
  const safeImgH = Math.max(1, imgHeight);
  const imgRatio = safeImgW / safeImgH;
  const canvasRatio = canvasWidth / Math.max(1, canvasHeight);
  const isVertical = canvasHeight > canvasWidth;
  const safeZoom = Math.max(1, zoom);

  // Near-exact aspect match (e.g. 16:9 photo on 16:9 stage): full-bleed cover with smooth Ken Burns zoom
  if (Math.abs(imgRatio - canvasRatio) <= 0.08) {
    let drawW = canvasWidth;
    let drawH = canvasHeight;
    if (imgRatio > canvasRatio) {
      drawH = canvasHeight;
      drawW = canvasHeight * imgRatio;
    } else {
      drawW = canvasWidth;
      drawH = canvasWidth / imgRatio;
    }
    const scaledW = drawW * safeZoom;
    const scaledH = drawH * safeZoom;
    const desiredX = canvasWidth * 0.5 - scaledW * beat.focusX;
    const desiredY = canvasHeight * 0.48 - scaledH * beat.focusY;
    const offsetX = Math.max(canvasWidth - scaledW, Math.min(0, desiredX));
    const offsetY = Math.max(canvasHeight - scaledH, Math.min(0, desiredY));
    return { x: offsetX, y: offsetY, w: scaledW, h: scaledH, isLetterboxed: false };
  }

  // Smooth Contain-to-Zoom framing (NEVER crops chart/slide titles or axes at zoom=1.0, ZERO discontinuous jump!)
  const safeW = canvasWidth * (isVertical ? 0.94 : 0.94);
  const safeH = canvasHeight * (isVertical ? 0.62 : 0.80);
  let baseW = safeW;
  let baseH = safeW / imgRatio;
  if (baseH > safeH) {
    baseH = safeH;
    baseW = safeH * imgRatio;
  }

  const scaledW = baseW * safeZoom;
  const scaledH = baseH * safeZoom;
  const anchorCenterX = canvasWidth * 0.5;
  const anchorCenterY = canvasHeight * (isVertical ? 0.44 : 0.49);

  // Smoothly pan from centered (zoom=1) toward (focusX, focusY) as zoom increases
  const panStrength = Math.min(1, (safeZoom - 1) / 0.25);
  const effFocusX = 0.5 + (beat.focusX - 0.5) * panStrength;
  const effFocusY = 0.5 + (beat.focusY - 0.5) * panStrength;

  let x = anchorCenterX - scaledW * effFocusX;
  let y = anchorCenterY - scaledH * effFocusY;

  if (scaledW >= canvasWidth) {
    x = Math.max(canvasWidth - scaledW, Math.min(0, x));
  } else {
    x = (canvasWidth - scaledW) / 2;
  }

  const minTop = canvasHeight * (isVertical ? 0.08 : 0.085);
  const maxBottom = canvasHeight * (isVertical ? 0.78 : 0.90);
  if (scaledH >= canvasHeight) {
    y = Math.max(canvasHeight - scaledH, Math.min(0, y));
  } else if (scaledH <= maxBottom - minTop) {
    y = Math.max(minTop, Math.min(maxBottom - scaledH, y));
  } else {
    y = Math.max(canvasHeight - scaledH, Math.min(0, y));
  }

  const isLetterboxed = scaledW < canvasWidth - 2 || scaledH < canvasHeight - 2;
  return { x, y, w: scaledW, h: scaledH, isLetterboxed };
}

function drawFittedPhoto(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
  beat: VideoBeat,
  zoom: number,
): PhotoRect {
  const rect = computePhotoRect(img.naturalWidth, img.naturalHeight, width, height, beat, zoom);
  if (rect.isLetterboxed) {
    const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
    ctx.save();
    ctx.globalAlpha = 0.28;
    const bgH = height;
    const bgW = height * imgRatio;
    ctx.drawImage(img, (width - bgW) / 2, 0, bgW, bgH);
    ctx.restore();
  }
  ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h);
  return rect;
}

function drawGoldenRatioOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  minSide: number,
) {
  const enter = easeOutCubic(Math.min(1, progress * 1.9));
  const padX = width * 0.07;
  const padY = height * 0.12;
  const boxW = width - padX * 2;
  const boxH = height * 0.63;
  const phi1 = 0.382;
  const phi2 = 0.618;

  ctx.save();
  // Golden hairline frame + φ grid lines drawing in smoothly
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
  ctx.lineWidth = Math.max(1.5, minSide * 0.0024);
  ctx.strokeRect(padX, padY, boxW, boxH);

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
  ctx.setLineDash([7, 5]);
  const vx1 = padX + boxW * phi1;
  const vx2 = padX + boxW * phi2;
  const hy1 = padY + boxH * phi1;
  const hy2 = padY + boxH * phi2;
  ctx.beginPath();
  ctx.moveTo(vx1, padY);
  ctx.lineTo(vx1, padY + boxH * enter);
  ctx.moveTo(vx2, padY);
  ctx.lineTo(vx2, padY + boxH * enter);
  ctx.moveTo(padX, hy1);
  ctx.lineTo(padX + boxW * enter, hy1);
  ctx.moveTo(padX, hy2);
  ctx.lineTo(padX + boxW * enter, hy2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Mathematical Golden Spiral arcs converging on focal point (vx2, hy1)
  const spProg = easeOutCubic(Math.max(0, Math.min(1, (progress - 0.15) * 1.45)));
  if (spProg > 0.02) {
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = Math.max(2.2, minSide * 0.0038);
    ctx.shadowColor = 'rgba(250, 204, 21, 0.45)';
    ctx.shadowBlur = 10;
    const r0 = Math.min(boxW * 0.58, boxH * 0.88);
    ctx.beginPath();
    const steps = Math.round(90 * spProg);
    const cx = vx2;
    const cy = hy1 + boxH * 0.08;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / 90;
      const angle = Math.PI + t * Math.PI * 2.4;
      const rad = r0 * Math.pow(0.618, t * 2.4);
      const px = cx + Math.cos(angle) * rad;
      const py = cy + Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.shadowColor = 'transparent';

    // Focal intersection glowing dot
    ctx.beginPath();
    ctx.arc(vx2, hy1, Math.max(5, minSide * 0.011), 0, Math.PI * 2);
    ctx.fillStyle = '#FDE047';
    ctx.fill();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Editorial Golden Ratio Tag
  const tagFont = Math.round(minSide * 0.022);
  ctx.font = `700 ${tagFont}px "Be Vietnam Pro", system-ui, sans-serif`;
  const txt = 'φ = 1.618 • LƯỚI TỶ LỆ VÀNG';
  const tw = ctx.measureText(txt).width + tagFont * 1.6;
  const th = tagFont * 1.9;
  drawRoundedRect(ctx, padX + 10, padY + 10, tw, th, 8);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#FEF08A';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(txt, padX + 10 + tagFont * 0.8, padY + 10 + th / 2 + 1);
  ctx.restore();
}

function drawSunWindAnalysisOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  minSide: number,
) {
  const enter = easeOutCubic(Math.min(1, progress * 1.8));
  ctx.save();

  // Warm Solar Arc & Incidence Rays (Upper-Right)
  const sunX = width * 0.84;
  const sunY = height * 0.17;
  const sunR = minSide * 0.045;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 3.2);
  sunGlow.addColorStop(0, 'rgba(251, 191, 36, 0.72)');
  sunGlow.addColorStop(0.5, 'rgba(245, 158, 11, 0.25)');
  sunGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 0.75, 0, Math.PI * 2);
  ctx.fillStyle = '#FDE047';
  ctx.fill();

  // 3 Angled Solar Rays sweeping downward-left
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
  ctx.lineWidth = Math.max(2, minSide * 0.0036);
  ctx.setLineDash([12, 8]);
  ctx.lineDashOffset = -progress * 110;
  for (let i = 0; i < 3; i += 1) {
    const startX = sunX - i * minSide * 0.055;
    const startY = sunY + minSide * 0.04 + i * minSide * 0.025;
    const endX = startX - width * 0.32 * enter;
    const endY = startY + height * 0.24 * enter;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Flowing Cool-Blue -> Warm-Orange Convection Airflow Curves
  const drawWindCurve = (yOffset: number, phase: number) => {
    const x0 = width * 0.08;
    const y0 = height * (0.58 + yOffset);
    const cx1 = width * 0.36;
    const cy1 = height * (0.62 + yOffset);
    const cx2 = width * 0.54;
    const cy2 = height * (0.44 + yOffset);
    const x1 = width * 0.62;
    const y1 = height * (0.24 + yOffset * 0.5);

    const wGrad = ctx.createLinearGradient(x0, y0, x1, y1);
    wGrad.addColorStop(0, 'rgba(56, 189, 248, 0.92)');
    wGrad.addColorStop(0.65, 'rgba(14, 165, 233, 0.85)');
    wGrad.addColorStop(1, 'rgba(249, 115, 22, 0.88)');

    ctx.strokeStyle = wGrad;
    ctx.lineWidth = Math.max(2.6, minSide * 0.005);
    ctx.lineCap = 'round';
    ctx.setLineDash([16, 12]);
    ctx.lineDashOffset = -(progress * 180 + phase * 40);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x1, y1);
    ctx.stroke();
    ctx.setLineDash([]);

    // Moving airflow bead along Bezier
    const t = (progress * 1.15 + phase) % 1;
    const mt = 1 - t;
    const bx = mt * mt * mt * x0 + 3 * mt * mt * t * cx1 + 3 * mt * t * t * cx2 + t * t * t * x1;
    const by = mt * mt * mt * y0 + 3 * mt * mt * t * cy1 + 3 * mt * t * t * cy2 + t * t * t * y1;
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(4.5, minSide * 0.009), 0, Math.PI * 2);
    ctx.fillStyle = t > 0.7 ? '#FB923C' : '#38BDF8';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };

  drawWindCurve(0, 0);
  drawWindCurve(0.06, 0.48);

  // Telemetry Legend Badge (Top-Left)
  const f = Math.round(minSide * 0.021);
  ctx.font = `700 ${f}px "Be Vietnam Pro", system-ui, sans-serif`;
  const label = '☀ Bức xạ nắng  •  〰 Đối lưu gió mát';
  const lw = ctx.measureText(label).width + f * 1.6;
  const lh = f * 1.95;
  drawRoundedRect(ctx, width * 0.06, height * 0.12, lw, lh, 8);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, width * 0.06 + f * 0.8, height * 0.12 + lh / 2 + 1);
  ctx.restore();
}

function drawColorPalette603010Overlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  minSide: number,
  img: HTMLImageElement,
) {
  const [c60, c30, c10] = extractDominantPaletteFromImage(img);
  const enter = easeOutCubic(Math.min(1, progress * 2.1));

  ctx.save();
  const cardW = Math.min(width * 0.88, minSide * 0.92);
  const cardH = Math.round(minSide * 0.19);
  const cardX = (width - cardW) / 2;
  const cardY = height * 0.62 + (1 - enter) * 24;

  ctx.globalAlpha = enter;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 14);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 18;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const titleF = Math.round(minSide * 0.02);
  ctx.font = `700 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = '#E2E8F0';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('BẢNG MÀU THỰC TẾ TRÍCH TỪ ẢNH (60 – 30 – 10)', cardX + 14, cardY + 10);

  // Proportional animated 60-30-10 bar
  const barX = cardX + 14;
  const barY = cardY + titleF + 18;
  const barW = cardW - 28;
  const barH = Math.max(14, Math.round(cardH * 0.22));
  const w60 = barW * 0.6 * Math.min(1, progress * 2.4);
  const w30 = barW * 0.3 * Math.max(0, Math.min(1, progress * 2.4 - 0.25));
  const w10 = barW * 0.1 * Math.max(0, Math.min(1, progress * 2.4 - 0.5));

  ctx.fillStyle = c60;
  drawRoundedRect(ctx, barX, barY, Math.max(4, w60), barH, 6);
  ctx.fill();
  ctx.fillStyle = c30;
  ctx.fillRect(barX + barW * 0.6, barY, Math.max(0, w30), barH);
  ctx.fillStyle = c10;
  drawRoundedRect(ctx, barX + barW * 0.9, barY, Math.max(0, w10), barH, 6);
  ctx.fill();

  // 3 Swatch labels with real HEX codes
  const swatches = [
    { col: c60, pct: '60% Chủ đạo', hex: c60 },
    { col: c30, pct: '30% Thứ cấp', hex: c30 },
    { col: c10, pct: '10% Điểm nhấn', hex: c10 },
  ];
  const swY = barY + barH + 10;
  const swF = Math.round(minSide * 0.019);
  const colStep = barW / 3;
  swatches.forEach((sw, idx) => {
    const sx = barX + idx * colStep;
    const dotR = Math.max(7, minSide * 0.014);
    ctx.beginPath();
    ctx.arc(sx + dotR, swY + dotR, dotR, 0, Math.PI * 2);
    ctx.fillStyle = sw.col;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = `700 ${swF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'top';
    ctx.fillText(sw.pct, sx + dotR * 2 + 7, swY - 1);
    ctx.font = `600 ${Math.round(swF * 0.9)}px monospace`;
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText(sw.hex, sx + dotR * 2 + 7, swY + swF + 2);
  });
  ctx.restore();
}

function drawLandmarkHudOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  beat: VideoBeat,
  progress: number,
  theme: VideoThemeSpec,
  minSide: number,
) {
  const enter = easeOutCubic(Math.min(1, progress * 2.0));
  ctx.save();

  // Subtle National Geographic Editorial Corner Frame
  const mx = width * 0.05;
  const my = height * 0.08;
  const bLen = minSide * 0.045;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = Math.max(2, minSide * 0.003);
  ctx.beginPath();
  ctx.moveTo(mx, my + bLen);
  ctx.lineTo(mx, my);
  ctx.lineTo(mx + bLen, my);
  ctx.moveTo(width - mx - bLen, my);
  ctx.lineTo(width - mx, my);
  ctx.lineTo(width - mx, my + bLen);
  ctx.stroke();

  // Bottom-Left Frosted Landmark Card (safely above subtitle zone)
  const cardW = Math.min(width * 0.72, minSide * 0.76);
  const tags = (beat.diagramLabels ?? []).slice(0, 2);
  const titleF = Math.round(minSide * 0.025);
  const subF = Math.round(minSide * 0.019);
  const cardH = titleF * 2.1 + (tags.length > 0 ? subF * 1.8 : 0) + 16;
  const cardX = width * 0.055;
  const cardY = height * 0.65 - cardH * 0.35 + (1 - enter) * 18;

  ctx.globalAlpha = enter;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 12);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fill();
  // Accent vertical bar on left edge of card
  drawRoundedRect(ctx, cardX, cardY, 5, cardH, 3);
  ctx.fillStyle = theme.accent;
  ctx.fill();

  ctx.font = `700 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`📍 ${beat.title.slice(0, 34)}`, cardX + 16, cardY + 12, cardW - 28);

  if (tags.length > 0) {
    ctx.font = `500 ${subF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText(tags.join('  •  '), cardX + 16, cardY + 16 + titleF * 1.35, cardW - 28);
  }
  ctx.restore();
}

function drawCanvaSplitScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  beat: VideoBeat,
  progress: number,
  theme: VideoThemeSpec,
  domain: string,
  imageElement: HTMLImageElement,
  mirror = false,
): PhotoRect {
  drawWarmPaperBackground(ctx, width, height, theme);
  const isVertical = height > width;
  const minSide = Math.min(width, height);
  const enter = easeOutCubic(Math.min(1, progress * 2.2));
  const eased = easeInOutQuad(progress);
  const kenBurns = 1 + 0.07 * eased;

  // Layout geometry: 16:9 side-by-side (Photo left or mirrored right) | 9:16 stacked above subtitle zone
  const photoBox = isVertical
    ? mirror
      ? { x: width * 0.052, y: height * 0.455, w: width * 0.896, h: height * 0.365 }
      : { x: width * 0.052, y: height * 0.045, w: width * 0.896, h: height * 0.365 }
    : mirror
      ? { x: width * 0.472, y: height * 0.078, w: width * 0.492, h: height * 0.735 }
      : { x: width * 0.036, y: height * 0.078, w: width * 0.492, h: height * 0.735 };
  const cardBox = isVertical
    ? mirror
      ? { x: width * 0.052, y: height * 0.045, w: width * 0.896, h: height * 0.39 }
      : { x: width * 0.052, y: height * 0.432, w: width * 0.896, h: height * 0.39 }
    : mirror
      ? { x: width * 0.036, y: height * 0.078, w: width * 0.412, h: height * 0.735 }
      : { x: width * 0.552, y: height * 0.078, w: width * 0.412, h: height * 0.735 };
  const radius = Math.round(minSide * 0.032);

  // 1. Rounded Real Photo Card with soft elevation shadow + smooth Ken Burns
  ctx.save();
  ctx.shadowColor = theme.isDark ? 'rgba(0,0,0,0.45)' : 'rgba(15,23,42,0.16)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, photoBox.x, photoBox.y, photoBox.w, photoBox.h, radius);
  ctx.fillStyle = theme.isDark ? '#0F172A' : '#E2E8F0';
  ctx.fill();
  ctx.shadowColor = 'transparent';

  ctx.save();
  drawRoundedRect(ctx, photoBox.x, photoBox.y, photoBox.w, photoBox.h, radius);
  ctx.clip();
  const imgRatio = imageElement.naturalWidth / Math.max(1, imageElement.naturalHeight);
  const boxRatio = photoBox.w / Math.max(1, photoBox.h);
  const isPdfFigure =
    /^asset_[a-z0-9]+_img_\d+$/i.test(beat.assetId || '') ||
    Math.max(imageElement.naturalWidth, imageElement.naturalHeight) < 420;
  const isWideDiagram = isPdfFigure || imgRatio > Math.max(1.62, boxRatio * 1.35);
  let drawX = photoBox.x;
  let drawY = photoBox.y;
  let drawW = photoBox.w;
  let drawH = photoBox.h;
  if (isWideDiagram) {
    // Crisp framed contain mode for textbook/PDF tables & wide diagrams (NEVER crop borders or pixel-blowup tiny tables!)
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(photoBox.x, photoBox.y, photoBox.w, photoBox.h);
    const pad = Math.round(minSide * 0.028);
    const innerW = photoBox.w - pad * 2;
    const innerH = photoBox.h - pad * 2;
    const maxScale = Math.max(imageElement.naturalWidth, imageElement.naturalHeight) < 320 ? 1.85 : 10;
    const fitScale = Math.min(innerW / Math.max(1, imageElement.naturalWidth), innerH / Math.max(1, imageElement.naturalHeight), maxScale);
    drawW = imageElement.naturalWidth * fitScale;
    drawH = imageElement.naturalHeight * fitScale;
    drawX = photoBox.x + (photoBox.w - drawW) * 0.5;
    drawY = photoBox.y + (photoBox.h - drawH) * 0.5;
    ctx.drawImage(imageElement, drawX, drawY, drawW, drawH);
  } else {
    if (imgRatio > boxRatio) {
      drawH = photoBox.h * kenBurns;
      drawW = drawH * imgRatio;
    } else {
      drawW = photoBox.w * kenBurns;
      drawH = drawW / imgRatio;
    }
    drawX = photoBox.x + (photoBox.w - drawW) * 0.5;
    drawY = photoBox.y + (photoBox.h - drawH) * 0.5;
    ctx.drawImage(imageElement, drawX, drawY, drawW, drawH);
  }

  // Subtle bottom gradient inside photo for crisp source tag
  const pScrim = ctx.createLinearGradient(0, photoBox.y + photoBox.h * 0.72, 0, photoBox.y + photoBox.h);
  pScrim.addColorStop(0, 'rgba(0,0,0,0)');
  pScrim.addColorStop(1, 'rgba(15,23,42,0.58)');
  ctx.fillStyle = pScrim;
  ctx.fillRect(photoBox.x, photoBox.y + photoBox.h * 0.72, photoBox.w, photoBox.h * 0.28);

  const tagF = Math.round(minSide * 0.019);
  ctx.font = `600 ${tagF}px "Be Vietnam Pro", system-ui, sans-serif`;
  const tagTxt = beat.imageSource === 'ai-generated' ? 'Minh họa ý tưởng AI' : 'Ảnh thực tế';
  const tw = ctx.measureText(tagTxt).width + tagF * 1.4;
  const th = tagF * 1.75;
  drawRoundedRect(ctx, photoBox.x + 12, photoBox.y + photoBox.h - th - 12, tw, th, th / 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fill();
  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tagTxt, photoBox.x + 12 + tw / 2, photoBox.y + photoBox.h - th / 2 - 11.5);
  ctx.restore();

  drawRoundedRect(ctx, photoBox.x, photoBox.y, photoBox.w, photoBox.h, radius);
  ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.26)' : 'rgba(15,23,42,0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // 2. Canva-Style Editorial Knowledge Card
  ctx.save();
  const slideOffset = (1 - enter) * 16;
  ctx.globalAlpha = 0.25 + 0.75 * enter;
  ctx.shadowColor = theme.isDark ? 'rgba(0,0,0,0.42)' : 'rgba(15,23,42,0.10)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, cardBox.x, cardBox.y + slideOffset, cardBox.w, cardBox.h, radius);
  ctx.fillStyle = theme.isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.96)';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = theme.isDark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(15, 23, 42, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Crisp top accent bar clipped to card top
  ctx.save();
  drawRoundedRect(ctx, cardBox.x, cardBox.y + slideOffset, cardBox.w, cardBox.h, radius);
  ctx.clip();
  ctx.fillStyle = theme.accent;
  ctx.fillRect(cardBox.x, cardBox.y + slideOffset, cardBox.w, Math.max(4, minSide * 0.009));
  ctx.restore();

  const padX = cardBox.w * 0.075;
  const innerW = cardBox.w - padX * 2;
  let cursorY = cardBox.y + slideOffset + cardBox.h * 0.09;

  // Micro badge
  const badgeText = (domain && domain !== 'auto' ? domain : 'TRỌNG TÂM BÀI HỌC').slice(0, 26).toUpperCase();
  const badgeF = Math.round(minSide * 0.022);
  ctx.font = `800 ${badgeF}px "Be Vietnam Pro", system-ui, sans-serif`;
  const bw = Math.min(innerW, ctx.measureText(badgeText).width + badgeF * 1.6);
  const bh = badgeF * 1.85;
  drawRoundedRect(ctx, cardBox.x + padX, cursorY, bw, bh, bh / 2);
  ctx.fillStyle = theme.isDark ? `${theme.accent}28` : `${theme.accent}1A`;
  ctx.fill();
  ctx.fillStyle = theme.accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, cardBox.x + padX + badgeF * 0.8, cursorY + bh / 2 + 0.5, bw - badgeF);
  cursorY += bh + cardBox.h * 0.042;

  // Bold Editorial Title
  const titleF = Math.round(minSide * (isVertical ? 0.040 : 0.044));
  ctx.font = `800 ${titleF}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = theme.inkPrimary;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const titleLines = wrapTextLines(ctx, beat.title, innerW, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, cardBox.x + padX, cursorY + idx * titleF * 1.22);
  });
  cursorY += titleLines.length * titleF * 1.22 + cardBox.h * 0.036;

  // Subtle horizontal divider
  ctx.strokeStyle = theme.isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(15, 23, 42, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cardBox.x + padX, cursorY);
  ctx.lineTo(cardBox.x + cardBox.w - padX, cursorY);
  ctx.stroke();
  cursorY += cardBox.h * 0.045;

  // 3 Staggered Animated Bullet Points (Canva Pro structured key takeaways — bold, vertically balanced!)
  const rawPoints =
    beat.diagramLabels && beat.diagramLabels.length > 0
      ? beat.diagramLabels.slice(0, 3)
      : beat.narration
          .split(/[.!?]+/)
          .map((s) => s.trim())
          .filter((s) => s.length > 6)
          .slice(0, 3);
  const points = rawPoints.length > 0 ? rawPoints : [beat.title];
  const availH = cardBox.y + slideOffset + cardBox.h - cursorY - cardBox.h * 0.055;
  const itemF = Math.round(minSide * (isVertical ? 0.029 : 0.031));
  const rowGap = Math.round(minSide * 0.020);
  const rowBgH = Math.min(Math.round(minSide * 0.115), Math.max(itemF * 2.4, (availH - rowGap * (points.length - 1)) / Math.max(1, points.length)));
  const totalRowsH = rowBgH * points.length + rowGap * Math.max(0, points.length - 1);
  const rowsTop = cursorY + Math.max(0, (availH - totalRowsH) * 0.45);
  const numR = Math.max(12, Math.round(itemF * 0.78));

  points.forEach((pt, idx) => {
    const itemP = easeOutCubic(Math.max(0, Math.min(1, (progress - (0.05 + idx * 0.12)) * 2.8)));
    const rowY = rowsTop + idx * (rowBgH + rowGap) + (1 - itemP) * 10;
    ctx.save();
    ctx.globalAlpha = Math.max(0.28, itemP) * (0.25 + 0.75 * enter);

    drawRoundedRect(ctx, cardBox.x + padX, rowY, innerW, rowBgH, 12);
    ctx.fillStyle = theme.isDark ? 'rgba(30, 41, 59, 0.78)' : 'rgba(248, 250, 252, 0.96)';
    ctx.fill();
    ctx.strokeStyle = idx === 0 ? `${theme.accent}55` : (theme.isDark ? 'rgba(148, 163, 184, 0.18)' : 'rgba(15, 23, 42, 0.09)');
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const numCx = cardBox.x + padX + numR + 12;
    const numCy = rowY + rowBgH / 2;
    ctx.beginPath();
    ctx.arc(numCx, numCy, numR, 0, Math.PI * 2);
    ctx.fillStyle = idx === 0 ? theme.accent : idx === 1 ? theme.secondaryAccent : '#10B981';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.round(numR * 1.05)}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(idx + 1), numCx, numCy + 0.5);

    ctx.font = `700 ${itemF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = theme.inkPrimary;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const textX = numCx + numR + 14;
    const textW = cardBox.x + cardBox.w - padX - textX - 12;
    const wrapped = wrapTextLines(ctx, pt, textW, 2);
    const lineGap = itemF * 1.24;
    wrapped.forEach((wl, wi) => {
      ctx.fillText(wl, textX, numCy + (wi - (wrapped.length - 1) / 2) * lineGap);
    });
    ctx.restore();
  });

  ctx.restore();
  return isWideDiagram
    ? { x: drawX, y: drawY, w: drawW, h: drawH, isLetterboxed: true }
    : { x: photoBox.x, y: photoBox.y, w: photoBox.w, h: photoBox.h, isLetterboxed: true };
}

function getBeatBulletPoints(beat: VideoBeat, maxItems = 3): string[] {
  const cleanLabels = (beat.diagramLabels || [])
    .map((s) => s.trim())
    .filter((s) => s.length > 2);
  if (cleanLabels.length >= 2) return cleanLabels.slice(0, maxItems);
  const clauses = String(beat.narration || '')
    .split(/[.!?;]+/)
    .flatMap((sent) => {
      const t = sent.trim();
      if (t.length <= 78) return [t];
      return t.split(/,\s+/).map((c) => c.trim());
    })
    .filter((s) => s.length >= 10)
    .map((s) => (s.length > 76 ? `${s.slice(0, 73).trim()}…` : s))
    .slice(0, maxItems);
  if (clauses.length >= 2) return clauses;
  if (cleanLabels.length > 0) return cleanLabels.slice(0, maxItems);
  return [beat.title];
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  zoom = 1,
  fx = 0.5,
  fy = 0.5,
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = bw / Math.max(1, bh);
  let drawW = bw;
  let drawH = bh;
  if (imgRatio > boxRatio) {
    drawH = bh * zoom;
    drawW = drawH * imgRatio;
  } else {
    drawW = bw * zoom;
    drawH = drawW / imgRatio;
  }
  const drawX = bx + (bw - drawW) * fx;
  const drawY = by + (bh - drawH) * fy;
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
}

/**
 * Pro Layout 2: Vox / Johnny Harris Magnifying Spotlight Lens + Leader Callout Card
 */
function drawVoxSpotlightScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  beat: VideoBeat,
  progress: number,
  theme: VideoThemeSpec,
  domain: string,
  imageElement: HTMLImageElement,
): PhotoRect {
  const isVertical = height > width;
  const minSide = Math.min(width, height);
  const enter = easeOutCubic(Math.min(1, progress * 2.4));
  const eased = easeInOutQuad(progress);
  const zoom = 1.03 + 0.06 * eased;

  // 1. Dimmed & softly desaturated editorial background photograph
  ctx.save();
  ctx.filter = 'brightness(0.42) grayscale(52%) contrast(1.06)';
  drawCoverImage(ctx, imageElement, 0, 0, width, height, zoom, 0.5, 0.5);
  ctx.filter = 'none';
  ctx.restore();

  // Subtle dark editorial vignette
  const vig = ctx.createRadialGradient(width * 0.5, height * 0.45, minSide * 0.15, width * 0.5, height * 0.5, Math.max(width, height) * 0.72);
  vig.addColorStop(0, 'rgba(15,23,42,0.08)');
  vig.addColorStop(1, 'rgba(2,6,23,0.68)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // 2. Circular Magnifying Spotlight Lens (cleanly anchored left of callout card — zero overlap!)
  const fx = isVertical
    ? Math.max(0.26, Math.min(0.74, beat.focusX ?? 0.5))
    : Math.max(0.22, Math.min(0.29, (beat.focusX ?? 0.34) * 0.72));
  const fy = Math.max(0.26, Math.min(isVertical ? 0.32 : 0.52, beat.focusY ?? 0.45));
  const cx = width * fx + Math.sin(progress * Math.PI) * minSide * 0.012;
  const cy = height * fy;
  const lensR = minSide * (isVertical ? 0.245 : 0.27) * (0.88 + 0.12 * enter);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 30;
  ctx.beginPath();
  ctx.arc(cx, cy, lensR, 0, Math.PI * 2);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip();

  // Magnified 1.48x crisp full-color crop inside the spotlight lens
  const magZoom = zoom * 1.48;
  const imgRatio = imageElement.naturalWidth / Math.max(1, imageElement.naturalHeight);
  const boxRatio = width / Math.max(1, height);
  let mw = width;
  let mh = height;
  if (imgRatio > boxRatio) {
    mh = height * magZoom;
    mw = mh * imgRatio;
  } else {
    mw = width * magZoom;
    mh = mw / imgRatio;
  }
  const mx = cx - (beat.focusX ?? 0.5) * mw;
  const my = cy - fy * mh;
  ctx.drawImage(imageElement, mx, my, mw, mh);

  // Subtle glass reflection highlight on upper lens rim
  const glass = ctx.createLinearGradient(cx - lensR, cy - lensR, cx + lensR * 0.4, cy + lensR * 0.4);
  glass.addColorStop(0, 'rgba(255,255,255,0.22)');
  glass.addColorStop(0.45, 'rgba(255,255,255,0)');
  ctx.fillStyle = glass;
  ctx.fillRect(cx - lensR, cy - lensR, lensR * 2, lensR * 2);
  ctx.restore();

  // Outer editorial glowing rings + rotating dashed dial
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, lensR, 0, Math.PI * 2);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = Math.max(3, minSide * 0.0065);
  ctx.stroke();

  ctx.beginPath();
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -progress * 90;
  ctx.arc(cx, cy, lensR + Math.max(8, minSide * 0.018), 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(248,250,252,0.58)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // 3. Editorial Callout Card (content-hugged height, vertically balanced, generous legible typography)
  const pts = getBeatBulletPoints(beat, isVertical ? 3 : 3);
  const cardW = isVertical ? width * 0.88 : width * 0.445;
  const padX = Math.round(cardW * 0.068);
  const padY = Math.round(minSide * 0.042);
  const badge = (domain && domain !== 'auto' ? `TIÊU ĐIỂM · ${domain}` : 'TIÊU ĐIỂM PHÂN TÍCH').toUpperCase();
  const bf = Math.round(minSide * (isVertical ? 0.021 : 0.022));
  const tf = Math.round(minSide * (isVertical ? 0.042 : 0.046));
  const pf = Math.round(minSide * (isVertical ? 0.027 : 0.030));
  const rowH = Math.round(minSide * (isVertical ? 0.078 : 0.092));
  const rowGap = Math.round(minSide * 0.018);

  ctx.save();
  ctx.font = `800 ${tf}px "Be Vietnam Pro", system-ui, sans-serif`;
  const tLines = wrapTextLines(ctx, beat.title, cardW - padX * 2, 2);
  ctx.restore();

  const headerH = bf * 1.9 + tLines.length * tf * 1.22 + minSide * 0.032;
  const rowsH = pts.length * rowH + Math.max(0, pts.length - 1) * rowGap;
  const cardH = Math.min(height * (isVertical ? 0.42 : 0.70), padY * 2 + headerH + rowsH);
  const card = isVertical
    ? { x: width * 0.06, y: Math.max(cy + lensR + 24, height * 0.46), w: cardW, h: cardH }
    : { x: width * 0.505, y: Math.max(height * 0.09, (height * 0.86 - cardH) / 2), w: cardW, h: cardH };

  const lineP = easeOutCubic(Math.max(0, Math.min(1, (progress - 0.08) * 2.8)));
  const startX = isVertical ? cx : cx + lensR + 6;
  const startY = isVertical ? cy + lensR + 6 : cy;
  const endX = isVertical ? card.x + card.w * 0.5 : card.x;
  const endY = isVertical ? card.y : card.y + card.h * 0.44;
  const midX = isVertical ? startX : startX + (endX - startX) * 0.5;

  ctx.save();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = Math.max(2.4, minSide * 0.0045);
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  if (lineP < 0.5) {
    const p1 = lineP * 2;
    ctx.lineTo(startX + (midX - startX) * p1, startY + (endY - startY) * p1);
  } else {
    const p2 = (lineP - 0.5) * 2;
    ctx.lineTo(midX, endY);
    ctx.lineTo(midX + (endX - midX) * p2, endY);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(startX, startY, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Floating Dark Glass Card
  ctx.save();
  ctx.globalAlpha = 0.15 + 0.85 * enter;
  const yOff = (1 - enter) * 14;
  ctx.shadowColor = 'rgba(2, 6, 23, 0.45)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, card.x, card.y + yOff, card.w, card.h, 18);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = `${theme.accent}CC`;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Subtle top accent bar inside card
  drawRoundedRect(ctx, card.x + padX, card.y + yOff, card.w * 0.28, 4, 2);
  ctx.fillStyle = theme.accent;
  ctx.fill();

  let cyText = card.y + yOff + padY;
  ctx.font = `800 ${bf}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = theme.accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(badge, card.x + padX, cyText, card.w - padX * 2);
  cyText += bf * 1.9;

  ctx.font = `800 ${tf}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  tLines.forEach((l, i) => ctx.fillText(l, card.x + padX, cyText + i * tf * 1.22));
  cyText += tLines.length * tf * 1.22 + minSide * 0.032;

  const numBadgeF = Math.round(pf * 0.88);
  pts.forEach((pt, idx) => {
    const ip = easeOutCubic(Math.max(0, Math.min(1, (progress - (0.12 + idx * 0.16)) * 2.8)));
    const ry = cyText + idx * (rowH + rowGap);
    const barCol = idx === 0 ? theme.accent : theme.secondaryAccent;
    ctx.save();
    ctx.globalAlpha = Math.max(0.25, ip) * (0.2 + 0.8 * enter);
    // Clean dark-glass sub-row pill
    drawRoundedRect(ctx, card.x + padX, ry, card.w - padX * 2, rowH, 10);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.78)';
    ctx.fill();
    ctx.strokeStyle = idx === 0 ? `${theme.accent}66` : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Left accent bar + numbered chip (01 / 02 / 03)
    drawRoundedRect(ctx, card.x + padX + 3, ry + 7, 4, rowH - 14, 2);
    ctx.fillStyle = barCol;
    ctx.fill();

    ctx.font = `900 ${numBadgeF}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillStyle = barCol;
    ctx.textBaseline = 'middle';
    const numX = card.x + padX + 18;
    ctx.fillText(`0${idx + 1}`, numX, ry + rowH / 2 + 0.5);

    const textX = numX + numBadgeF * 1.85;
    const textMaxW = Math.max(80, card.x + card.w - padX - textX - 12);
    ctx.font = `700 ${pf}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = '#F1F5F9';
    const wls = wrapTextLines(ctx, pt, textMaxW, 2);
    const lStep = pf * 1.22;
    const tStartY = ry + rowH / 2 - ((wls.length - 1) * lStep) / 2;
    wls.forEach((wl, wi) => ctx.fillText(wl, textX, tStartY + wi * lStep));
    ctx.restore();
  });
  ctx.restore();

  return { x: 0, y: 0, w: width, h: height, isLetterboxed: false };
}

/**
 * Pro Layout 3: Apple Keynote / Bloomberg Full-Bleed Magazine Cover
 */
function drawMagazineHeroScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  beat: VideoBeat,
  progress: number,
  theme: VideoThemeSpec,
  domain: string,
  imageElement: HTMLImageElement,
): PhotoRect {
  const isVertical = height > width;
  const minSide = Math.min(width, height);
  const enter = easeOutCubic(Math.min(1, progress * 2.3));
  const eased = easeInOutQuad(progress);
  const zoom = 1.02 + 0.09 * eased;

  drawCoverImage(ctx, imageElement, 0, 0, width, height, zoom, beat.focusX ?? 0.62, beat.focusY ?? 0.45);

  // Rich directional editorial gradient for Apple Keynote legibility
  const scrim = isVertical
    ? ctx.createLinearGradient(0, height * 0.25, 0, height)
    : ctx.createLinearGradient(0, 0, width * 0.78, 0);
  scrim.addColorStop(0, isVertical ? 'rgba(2,6,23,0.08)' : 'rgba(2,6,23,0.88)');
  scrim.addColorStop(0.55, isVertical ? 'rgba(2,6,23,0.72)' : 'rgba(2,6,23,0.62)');
  scrim.addColorStop(1, isVertical ? 'rgba(2,6,23,0.92)' : 'rgba(2,6,23,0.08)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height);

  const boxX = width * 0.055;
  const boxW = isVertical ? width * 0.89 : width * 0.52;
  const tag = (domain && domain !== 'auto' ? domain : 'CHUYÊN ĐỀ NỔI BẬT').toUpperCase();
  const tagF = Math.round(minSide * 0.022);
  const tagH = tagF * 1.95;
  const hF = Math.round(minSide * (isVertical ? 0.056 : 0.062));
  const pts = getBeatBulletPoints(beat, 3);
  const pF = Math.round(minSide * (isVertical ? 0.028 : 0.031));
  const chipH = Math.round(minSide * (isVertical ? 0.076 : 0.090));
  const chipGap = Math.round(minSide * 0.020);

  ctx.save();
  ctx.font = `900 ${hF}px "Be Vietnam Pro", system-ui, sans-serif`;
  const hLines = wrapTextLines(ctx, beat.title, boxW, 2);
  ctx.restore();

  const stackH = tagH + minSide * 0.032 + hLines.length * hF * 1.18 + minSide * 0.062 + pts.length * chipH + Math.max(0, pts.length - 1) * chipGap;
  let curY = isVertical
    ? Math.max(height * 0.28, (height * 0.82 - stackH) * 0.65)
    : Math.max(height * 0.08, (height * 0.86 - stackH) / 2);

  ctx.save();
  ctx.globalAlpha = 0.2 + 0.8 * enter;
  const slideX = (1 - enter) * -18;

  // Eyebrow Accent Tag
  ctx.font = `800 ${tagF}px "Be Vietnam Pro", system-ui, sans-serif`;
  const tagW = Math.min(boxW, ctx.measureText(tag).width + tagF * 1.8);
  drawRoundedRect(ctx, boxX + slideX, curY, tagW, tagH, 6);
  ctx.fillStyle = theme.accent;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag, boxX + slideX + tagF * 0.9, curY + tagH / 2 + 0.5, tagW - tagF);
  curY += tagH + minSide * 0.032;

  // Giant Keynote Display Headline
  ctx.font = `900 ${hF}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0,0,0,0.48)';
  ctx.shadowBlur = 16;
  hLines.forEach((ln, i) => ctx.fillText(ln, boxX + slideX, curY + i * hF * 1.18));
  ctx.shadowColor = 'transparent';
  curY += hLines.length * hF * 1.18 + minSide * 0.024;

  // Animated accent bar
  const barW = Math.min(boxW * 0.42, minSide * 0.24) * enter;
  ctx.fillStyle = theme.accent;
  drawRoundedRect(ctx, boxX + slideX, curY, Math.max(24, barW), Math.max(4, minSide * 0.008), 2);
  ctx.fill();
  curY += minSide * 0.038;

  // Bold Numbered Frosted Glass Key Point Rows (01 / 02 / 03)
  const numF = Math.round(pF * 0.88);
  pts.forEach((pt, idx) => {
    const ip = easeOutCubic(Math.max(0, Math.min(1, (progress - (0.05 + idx * 0.12)) * 2.8)));
    const py = curY + idx * (chipH + chipGap) + (1 - ip) * 10;
    const barCol = idx === 0 ? theme.accent : idx === 1 ? theme.secondaryAccent : '#34D399';
    ctx.save();
    ctx.globalAlpha = Math.max(0.3, ip);
    drawRoundedRect(ctx, boxX, py, boxW, chipH, 12);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
    ctx.fill();
    ctx.strokeStyle = idx === 0 ? `${theme.accent}88` : 'rgba(255, 255, 255, 0.20)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    drawRoundedRect(ctx, boxX + 3, py + 7, 4.5, chipH - 14, 2.5);
    ctx.fillStyle = barCol;
    ctx.fill();

    ctx.font = `900 ${numF}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillStyle = barCol;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const numX = boxX + 18;
    ctx.fillText(`0${idx + 1}`, numX, py + chipH / 2 + 0.5);

    const textX = numX + numF * 1.85;
    ctx.font = `700 ${pF}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = '#F8FAFC';
    const wls = wrapTextLines(ctx, pt, boxX + boxW - textX - 14, 2);
    wls.forEach((wl, wi) => {
      ctx.fillText(wl, textX, py + chipH / 2 + (wi - (wls.length - 1) / 2) * pF * 1.22);
    });
    ctx.restore();
  });
  ctx.restore();

  return { x: 0, y: 0, w: width, h: height, isLetterboxed: false };
}

/**
 * Pro Layout 4: TED-Ed / Research Desk Tilted Polaroid Print + Notebook Callouts
 */
function drawPolaroidCollageScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  beat: VideoBeat,
  progress: number,
  theme: VideoThemeSpec,
  domain: string,
  imageElement: HTMLImageElement,
): PhotoRect {
  drawWarmPaperBackground(ctx, width, height, theme);
  const isVertical = height > width;
  const minSide = Math.min(width, height);
  const enter = easeOutCubic(Math.min(1, progress * 2.2));
  const eased = easeInOutQuad(progress);

  // Subtle decorative dot grid on backdrop
  ctx.save();
  ctx.fillStyle = theme.isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.09)';
  const step = Math.max(22, Math.round(minSide * 0.045));
  for (let gx = step; gx < width; gx += step) {
    for (let gy = step; gy < height * 0.85; gy += step) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 1. Tilted Polaroid Frame
  const frame = isVertical
    ? { x: width * 0.11, y: height * 0.06, w: width * 0.78, h: height * 0.37 }
    : { x: width * 0.055, y: height * 0.10, w: width * 0.44, h: height * 0.68 };
  const fCx = frame.x + frame.w / 2;
  const fCy = frame.y + frame.h / 2;
  const tiltRad = (-0.042 + 0.012 * Math.sin(progress * Math.PI)) * enter;

  ctx.save();
  ctx.translate(fCx, fCy + (1 - enter) * 18);
  ctx.rotate(tiltRad);
  ctx.shadowColor = theme.isDark ? 'rgba(0,0,0,0.55)' : 'rgba(15,23,42,0.22)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  drawRoundedRect(ctx, -frame.w / 2, -frame.h / 2, frame.w, frame.h, 8);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.shadowColor = 'transparent';

  const pad = Math.round(minSide * 0.022);
  const botFoot = Math.round(frame.h * 0.16);
  const innerX = -frame.w / 2 + pad;
  const innerY = -frame.h / 2 + pad;
  const innerW = frame.w - pad * 2;
  const innerH = frame.h - pad - botFoot;

  ctx.save();
  ctx.beginPath();
  ctx.rect(innerX, innerY, innerW, innerH);
  ctx.clip();
  drawCoverImage(ctx, imageElement, innerX, innerY, innerW, innerH, 1 + 0.05 * eased, 0.5, 0.5);
  ctx.restore();

  // Polaroid bottom caption label
  const capF = Math.round(minSide * 0.022);
  ctx.font = `700 ${capF}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = '#334155';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(beat.title.slice(0, 38), 0, frame.h / 2 - botFoot / 2, innerW);

  // Translucent Washi Masking Tape at top edge
  ctx.save();
  ctx.rotate(0.05);
  const tapeW = frame.w * 0.28;
  const tapeH = Math.max(14, minSide * 0.036);
  ctx.fillStyle = `${theme.accent}75`;
  ctx.fillRect(-tapeW / 2, -frame.h / 2 - tapeH * 0.42, tapeW, tapeH);
  ctx.restore();
  ctx.restore();

  // 2. Editorial Notebook Stack on right (vertically centered against Polaroid, bold 01/02/03 cards!)
  const noteBox = isVertical
    ? { x: width * 0.06, y: height * 0.46, w: width * 0.88, h: height * 0.36 }
    : { x: width * 0.535, y: height * 0.09, w: width * 0.415, h: height * 0.72 };

  const tagTxt = (domain && domain !== 'auto' ? `HỒ SƠ · ${domain}` : 'GHI CHÚ NGHIÊN CỨU').toUpperCase();
  const bf = Math.round(minSide * 0.022);
  const tf = Math.round(minSide * (isVertical ? 0.040 : 0.046));
  const pts = getBeatBulletPoints(beat, 3);
  const pf = Math.round(minSide * (isVertical ? 0.028 : 0.031));
  const cardH = Math.round(minSide * (isVertical ? 0.074 : 0.092));
  const cardGap = Math.round(minSide * 0.020);

  ctx.save();
  ctx.font = `800 ${tf}px "Be Vietnam Pro", system-ui, sans-serif`;
  const tLines = wrapTextLines(ctx, beat.title, noteBox.w, 2);
  ctx.restore();

  const stackH = bf * 1.9 + tLines.length * tf * 1.22 + minSide * 0.036 + pts.length * cardH + Math.max(0, pts.length - 1) * cardGap;
  ctx.save();
  let curY = isVertical ? noteBox.y : noteBox.y + Math.max(0, (noteBox.h - stackH) * 0.48);

  ctx.font = `800 ${bf}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = theme.accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(tagTxt, noteBox.x, curY, noteBox.w);
  curY += bf * 1.9;

  ctx.font = `800 ${tf}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = theme.inkPrimary;
  tLines.forEach((l, i) => ctx.fillText(l, noteBox.x, curY + i * tf * 1.22));
  curY += tLines.length * tf * 1.22 + minSide * 0.036;

  const numF = Math.round(pf * 0.9);
  pts.forEach((pt, idx) => {
    const ip = easeOutCubic(Math.max(0, Math.min(1, (progress - (0.05 + idx * 0.12)) * 2.8)));
    const py = curY + idx * (cardH + cardGap) + (1 - ip) * 10;
    const barCol = idx === 0 ? theme.accent : idx === 1 ? theme.secondaryAccent : '#10B981';
    ctx.save();
    ctx.globalAlpha = Math.max(0.28, ip);
    drawRoundedRect(ctx, noteBox.x, py, noteBox.w, cardH, 11);
    ctx.fillStyle = theme.isDark ? 'rgba(30, 41, 59, 0.88)' : '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = idx === 0 ? `${theme.accent}77` : (theme.isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.12)');
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = barCol;
    drawRoundedRect(ctx, noteBox.x + 2, py + 7, 5, cardH - 14, 2.5);
    ctx.fill();

    ctx.font = `900 ${numF}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillStyle = barCol;
    ctx.textBaseline = 'middle';
    const numX = noteBox.x + 18;
    ctx.fillText(`0${idx + 1}`, numX, py + cardH / 2 + 0.5);

    const textX = numX + numF * 1.85;
    ctx.font = `700 ${pf}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = theme.inkPrimary;
    const wls = wrapTextLines(ctx, pt, noteBox.x + noteBox.w - textX - 12, 2);
    wls.forEach((wl, wi) => {
      ctx.fillText(wl, textX, py + cardH / 2 + (wi - (wls.length - 1) / 2) * pf * 1.22);
    });
    ctx.restore();
  });
  ctx.restore();

  return { x: frame.x, y: frame.y, w: frame.w, h: frame.h, isLetterboxed: true };
}

/**
 * Pro Layout 5: Netflix Documentary 2.39:1 Cinema Letterbox + Animated Lower-Third
 */
function drawCinemaLetterboxScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  beat: VideoBeat,
  progress: number,
  theme: VideoThemeSpec,
  domain: string,
  imageElement: HTMLImageElement,
): PhotoRect {
  const isVertical = height > width;
  const minSide = Math.min(width, height);
  const enter = easeOutCubic(Math.min(1, progress * 2.4));
  const eased = easeInOutQuad(progress);
  const zoom = 1.03 + 0.09 * eased;

  ctx.fillStyle = '#05070B';
  ctx.fillRect(0, 0, width, height);

  const topBar = isVertical ? height * 0.14 : height * 0.105;
  const botBar = isVertical ? height * 0.22 : height * 0.155;
  const viewH = height - topBar - botBar;

  // Cinematic 2.39:1 active window
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, topBar, width, viewH);
  ctx.clip();
  drawCoverImage(ctx, imageElement, 0, topBar, width, viewH, zoom, beat.focusX ?? 0.5, beat.focusY ?? 0.45);

  // Subtle documentary color grade vignette
  const grad = ctx.createLinearGradient(0, topBar + viewH * 0.52, 0, topBar + viewH);
  grad.addColorStop(0, 'rgba(2,6,23,0)');
  grad.addColorStop(1, 'rgba(2,6,23,0.78)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, topBar + viewH * 0.52, width, viewH * 0.48);

  // Corner viewfinder L-ticks
  const m = Math.round(minSide * 0.032);
  const arm = Math.round(minSide * 0.032);
  ctx.strokeStyle = 'rgba(248,250,252,0.52)';
  ctx.lineWidth = 1.5;
  [
    [m, topBar + m, 1, 1],
    [width - m, topBar + m, -1, 1],
    [m, topBar + viewH - m, 1, -1],
    [width - m, topBar + viewH - m, -1, -1],
  ].forEach(([x, y, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(x + dx * arm, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * arm);
    ctx.stroke();
  });

  // Documentary Lower-Third Bar inside bottom-left of cinema window
  const ltX = m + 8;
  const ltW = isVertical ? width - (m + 8) * 2 : width * 0.58;
  const pts = getBeatBulletPoints(beat, 2);
  const ltF = Math.round(minSide * 0.035);
  const subF = Math.round(minSide * 0.022);
  const ltH = ltF * 1.45 + subF * 1.5 + 18;
  const ltY = topBar + viewH - ltH - m * 0.7;

  ctx.save();
  ctx.globalAlpha = enter;
  const slide = (1 - enter) * -22;
  drawRoundedRect(ctx, ltX + slide, ltY, ltW, ltH, 10);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.74)';
  ctx.fill();
  ctx.fillStyle = theme.accent;
  ctx.fillRect(ltX + slide, ltY + 6, 5, ltH - 12);

  ctx.font = `800 ${ltF}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(beat.title, ltX + slide + 18, ltY + 10, ltW - 28);

  const subLine = pts.join('  •  ');
  ctx.font = `500 ${subF}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText(subLine, ltX + slide + 18, ltY + 12 + ltF * 1.28, ltW - 28);
  ctx.restore();
  ctx.restore();

  // Top matte letterbox metadata bar (REC + Archive label)
  const metaF = Math.round(minSide * 0.018);
  ctx.save();
  ctx.font = `700 ${metaF}px ui-monospace, SFMono-Regular, monospace`;
  ctx.textBaseline = 'middle';
  const pulse = 0.55 + 0.45 * Math.sin(progress * Math.PI * 8);
  ctx.beginPath();
  ctx.arc(width * 0.045, topBar / 2, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
  ctx.fill();
  ctx.fillStyle = '#E2E8F0';
  ctx.textAlign = 'left';
  ctx.fillText(`TƯ LIỆU · ${(domain && domain !== 'auto' ? domain : 'ARCHIVE').toUpperCase()}`, width * 0.045 + 12, topBar / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('2.39:1 CINEMA', width * 0.955, topBar / 2 + 0.5);
  ctx.restore();

  return { x: 0, y: topBar, w: width, h: viewH, isLetterboxed: true };
}

/**
 * Pro Layout 6: Apple Hardware / Engineering Blueprint 3-Point Callouts
 */
function drawBlueprintCalloutScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  beat: VideoBeat,
  progress: number,
  theme: VideoThemeSpec,
  domain: string,
  imageElement: HTMLImageElement,
): PhotoRect {
  drawWarmPaperBackground(ctx, width, height, theme);
  const isVertical = height > width;
  const minSide = Math.min(width, height);
  const enter = easeOutCubic(Math.min(1, progress * 2.2));
  const eased = easeInOutQuad(progress);

  // Subtle technical blueprint grid
  ctx.save();
  ctx.strokeStyle = theme.isDark ? 'rgba(56,189,248,0.09)' : 'rgba(37,99,235,0.07)';
  ctx.lineWidth = 1;
  const gStep = Math.max(24, Math.round(minSide * 0.055));
  for (let x = gStep; x < width; x += gStep) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
  }
  for (let y = gStep; y < height; y += gStep) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
  }
  ctx.restore();

  // Top Header Title with crisp editorial divider
  const hdrY = height * 0.04;
  const tf = Math.round(minSide * 0.042);
  ctx.save();
  ctx.font = `800 ${tf}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = theme.inkPrimary;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(beat.title, width * 0.04, hdrY, width * 0.68);
  const domF = Math.round(minSide * 0.021);
  ctx.font = `700 ${domF}px ui-monospace, SFMono-Regular, monospace`;
  ctx.fillStyle = theme.accent;
  ctx.textAlign = 'right';
  ctx.fillText(`SPEC · ${(domain && domain !== 'auto' ? domain : 'ANALYSIS').toUpperCase()}`, width * 0.96, hdrY + tf * 0.22);
  ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.25)' : 'rgba(15,23,42,0.16)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(width * 0.04, hdrY + tf * 1.28);
  ctx.lineTo(width * 0.96, hdrY + tf * 1.28);
  ctx.stroke();
  ctx.restore();

  // Framed photo box on left (or top in 9:16)
  const photoBox = isVertical
    ? { x: width * 0.05, y: height * 0.115, w: width * 0.90, h: height * 0.34 }
    : { x: width * 0.04, y: height * 0.155, w: width * 0.47, h: height * 0.64 };

  ctx.save();
  drawRoundedRect(ctx, photoBox.x, photoBox.y, photoBox.w, photoBox.h, 14);
  ctx.clip();
  const bpImgR = imageElement.naturalWidth / Math.max(1, imageElement.naturalHeight);
  const bpBoxR = photoBox.w / Math.max(1, photoBox.h);
  if (bpImgR > Math.max(1.62, bpBoxR * 1.35)) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(photoBox.x, photoBox.y, photoBox.w, photoBox.h);
    const pad = Math.round(minSide * 0.025);
    let dw = photoBox.w - pad * 2;
    let dh = dw / bpImgR;
    if (dh > photoBox.h - pad * 2) {
      dh = photoBox.h - pad * 2;
      dw = dh * bpImgR;
    }
    ctx.drawImage(imageElement, photoBox.x + (photoBox.w - dw) / 2, photoBox.y + (photoBox.h - dh) / 2, dw, dh);
  } else {
    drawCoverImage(ctx, imageElement, photoBox.x, photoBox.y, photoBox.w, photoBox.h, 1 + 0.05 * eased, 0.5, 0.5);
  }
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, photoBox.x, photoBox.y, photoBox.w, photoBox.h, 14);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // 3 Animated Technical Leader-Line Callouts (content-hugged vertically centered spec cards!)
  const pts = getBeatBulletPoints(beat, 3);
  const anchors = [
    { ax: 0.72, ay: 0.26 },
    { ax: 0.58, ay: 0.52 },
    { ax: 0.76, ay: 0.76 },
  ];
  const cardArea = isVertical
    ? { x: width * 0.05, y: height * 0.48, w: width * 0.90, h: height * 0.34 }
    : { x: width * 0.565, y: height * 0.155, w: width * 0.395, h: height * 0.64 };
  const pf = Math.round(minSide * (isVertical ? 0.027 : 0.030));
  const cardGap = Math.round(minSide * 0.024);
  const ch = Math.min(Math.round(minSide * 0.125), Math.max(pf * 2.6, (cardArea.h - cardGap * (pts.length - 1)) / Math.max(1, pts.length)));
  const stackH = ch * pts.length + cardGap * Math.max(0, pts.length - 1);
  const startTop = cardArea.y + Math.max(0, (cardArea.h - stackH) / 2);

  pts.forEach((pt, idx) => {
    const ip = easeOutCubic(Math.max(0, Math.min(1, (progress - (0.05 + idx * 0.14)) * 2.8)));
    const cy = startTop + idx * (ch + cardGap);
    const anc = anchors[idx % anchors.length];
    const px = photoBox.x + photoBox.w * anc.ax;
    const py = photoBox.y + photoBox.h * anc.ay;
    const targetX = isVertical ? cardArea.x + cardArea.w * (0.2 + idx * 0.3) : cardArea.x;
    const targetY = isVertical ? cy : cy + ch / 2;
    const color = idx === 0 ? theme.accent : idx === 1 ? theme.secondaryAccent : '#10B981';

    // Leader line + glowing anchor pin on photo
    ctx.save();
    ctx.globalAlpha = Math.max(0.28, ip);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    const elbowX = isVertical ? px : photoBox.x + photoBox.w + (cardArea.x - (photoBox.x + photoBox.w)) * 0.45;
    ctx.lineTo(px + (elbowX - px) * ip, py + (targetY - py) * ip);
    if (!isVertical) {
      ctx.lineTo(elbowX + (targetX - elbowX) * ip, targetY);
    }
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    // Spec card
    drawRoundedRect(ctx, cardArea.x, cy + (1 - ip) * 8, cardArea.w, ch, 12);
    ctx.fillStyle = theme.isDark ? 'rgba(15,23,42,0.90)' : 'rgba(255,255,255,0.97)';
    ctx.fill();
    ctx.strokeStyle = `${color}88`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const numW = Math.max(36, pf * 1.7);
    const numH = Math.max(28, pf * 1.45);
    drawRoundedRect(ctx, cardArea.x + 12, cy + (1 - ip) * 8 + ch / 2 - numH / 2, numW, numH, 8);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.font = `900 ${Math.round(pf * 0.88)}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`0${idx + 1}`, cardArea.x + 12 + numW / 2, cy + (1 - ip) * 8 + ch / 2 + 0.5);

    ctx.font = `700 ${pf}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = theme.inkPrimary;
    ctx.textAlign = 'left';
    const tx = cardArea.x + 22 + numW;
    const wls = wrapTextLines(ctx, pt, cardArea.w - (tx - cardArea.x) - 14, 2);
    wls.forEach((wl, wi) => {
      ctx.fillText(wl, tx, cy + (1 - ip) * 8 + ch / 2 + (wi - (wls.length - 1) / 2) * pf * 1.24);
    });
    ctx.restore();
  });

  // Unused enter guard
  void enter;
  return { x: photoBox.x, y: photoBox.y, w: photoBox.w, h: photoBox.h, isLetterboxed: true };
}

function drawImageFocusScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  beat: VideoBeat,
  progress: number,
  theme: VideoThemeSpec,
  domain: string,
  imageElement?: HTMLImageElement | null,
  compareImageElement?: HTMLImageElement | null,
): PhotoRect | null {
  if (!imageElement || !imageElement.complete || imageElement.naturalWidth === 0) {
    drawWarmPaperBackground(ctx, width, height, theme);
    ctx.save();
    ctx.fillStyle = theme.inkSecondary;
    ctx.font = `600 ${Math.round(Math.min(width, height) * 0.03)}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const lines = wrapTextLines(
      ctx,
      'Chưa gán ảnh cho cảnh này — hãy tải ảnh ở Bước 1 hoặc bấm Tìm ảnh ở cột phải',
      width * 0.78,
      3,
    );
    lines.forEach((l, i) => ctx.fillText(l, width * 0.5, height * 0.43 + i * 32));
    ctx.restore();
    return null;
  }

  const eased = easeInOutQuad(progress);
  const zoom = beat.zoomFrom + (beat.zoomTo - beat.zoomFrom) * eased;
  const overlayMode: PhotoOverlayMode = beat.photoOverlay ?? inferDefaultPhotoOverlay(domain, beat.title);
  const minSide = Math.min(width, height);

  if (overlayMode === 'canva-split') {
    return drawCanvaSplitScene(ctx, width, height, beat, progress, theme, domain, imageElement, false);
  }
  if (overlayMode === 'canva-split-right') {
    return drawCanvaSplitScene(ctx, width, height, beat, progress, theme, domain, imageElement, true);
  }
  const isPdfFigure =
    /^asset_[a-z0-9]+_img_\d+$/i.test(beat.assetId || '') ||
    Math.max(imageElement.naturalWidth, imageElement.naturalHeight) < 420;
  if (overlayMode === 'vox-spotlight') {
    const vImgR = imageElement.naturalWidth / Math.max(1, imageElement.naturalHeight);
    if (isPdfFigure || vImgR > 1.72) {
      return drawCanvaSplitScene(ctx, width, height, beat, progress, theme, domain, imageElement, false);
    }
    return drawVoxSpotlightScene(ctx, width, height, beat, progress, theme, domain, imageElement);
  }
  if (overlayMode === 'magazine-hero') {
    return drawMagazineHeroScene(ctx, width, height, beat, progress, theme, domain, imageElement);
  }
  if (overlayMode === 'polaroid-collage') {
    return drawPolaroidCollageScene(ctx, width, height, beat, progress, theme, domain, imageElement);
  }
  if (overlayMode === 'cinema-letterbox') {
    return drawCinemaLetterboxScene(ctx, width, height, beat, progress, theme, domain, imageElement);
  }
  if (overlayMode === 'blueprint-callout') {
    const bImgR = imageElement.naturalWidth / Math.max(1, imageElement.naturalHeight);
    if (isPdfFigure || bImgR > 1.62) {
      return drawCanvaSplitScene(ctx, width, height, beat, progress, theme, domain, imageElement, false);
    }
    return drawBlueprintCalloutScene(ctx, width, height, beat, progress, theme, domain, imageElement);
  }
  if (overlayMode === 'infographic-reveal') {
    return drawInfographicRevealScene(ctx, width, height, beat, progress, theme, domain, imageElement);
  }

  ctx.save();
  ctx.fillStyle = '#141418';
  ctx.fillRect(0, 0, width, height);

  let photoRect: PhotoRect;
  if (overlayMode === 'before-after-split') {
    // Smooth animated Before–After vertical split wipe (works with 2 real photos OR 1 photo raw-vs-lit reveal!)
    const splitFrac = 0.18 + easeInOutQuad(progress) * 0.64;
    const splitX = width * splitFrac;

    // LEFT SIDE (BEFORE)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, splitX, height);
    ctx.clip();
    if (!compareImageElement || !compareImageElement.complete || compareImageElement.naturalWidth === 0) {
      ctx.filter = 'grayscale(78%) brightness(0.86) contrast(0.95)';
    }
    photoRect = drawFittedPhoto(ctx, imageElement, width, height, beat, zoom);
    ctx.filter = 'none';
    ctx.restore();

    // RIGHT SIDE (AFTER)
    ctx.save();
    ctx.beginPath();
    ctx.rect(splitX, 0, width - splitX, height);
    ctx.clip();
    const afterImg =
      compareImageElement && compareImageElement.complete && compareImageElement.naturalWidth > 0
        ? compareImageElement
        : imageElement;
    drawFittedPhoto(ctx, afterImg, width, height, beat, zoom);
    ctx.restore();

    // Crisp vertical divider + handle
    ctx.save();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(3, minSide * 0.005);
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(splitX, 0);
    ctx.lineTo(splitX, height * 0.8);
    ctx.stroke();
    ctx.shadowColor = 'transparent';

    const handleY = height * 0.45;
    const handleR = Math.max(14, minSide * 0.028);
    ctx.beginPath();
    ctx.arc(splitX, handleY, handleR, 0, Math.PI * 2);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.round(handleR * 0.8)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('↔', splitX, handleY + 1);

    // TRƯỚC / SAU badges
    const pillF = Math.round(minSide * 0.022);
    ctx.font = `800 ${pillF}px "Be Vietnam Pro", system-ui, sans-serif`;
    const drawSidePill = (label: string, px: number, bg: string) => {
      const pw = ctx.measureText(label).width + pillF * 1.4;
      const ph = pillF * 1.85;
      drawRoundedRect(ctx, px, height * 0.13, pw, ph, 7);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, px + pw / 2, height * 0.13 + ph / 2 + 1);
    };
    drawSidePill('TRƯỚC', width * 0.05, 'rgba(30, 41, 59, 0.82)');
    drawSidePill('SAU', width * 0.95 - (ctx.measureText('SAU').width + pillF * 1.4), theme.accent);
    ctx.restore();
  } else {
    photoRect = drawFittedPhoto(ctx, imageElement, width, height, beat, zoom);

    if (overlayMode === 'golden-ratio') {
      drawGoldenRatioOverlay(ctx, width, height, progress, minSide);
    } else if (overlayMode === 'sun-wind-analysis') {
      drawSunWindAnalysisOverlay(ctx, width, height, progress, minSide);
    } else if (overlayMode === 'color-palette-60-30-10') {
      drawColorPalette603010Overlay(ctx, width, height, progress, minSide, imageElement);
    } else if (overlayMode === 'landmark-hud') {
      drawLandmarkHudOverlay(ctx, width, height, beat, progress, theme, minSide);
    } else if (overlayMode === 'technical-scan') {
      const scanY = height * (0.12 + ((progress * 1.35) % 1) * 0.62);
      const scanGrad = ctx.createLinearGradient(0, scanY - 22, 0, scanY + 22);
      scanGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      scanGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.2)');
      scanGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = scanGrad;
      ctx.fillRect(0, scanY - 22, width, 44);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.5)';
      ctx.lineWidth = Math.max(1.5, minSide * 0.0022);
      ctx.beginPath();
      ctx.moveTo(width * 0.06, scanY);
      ctx.lineTo(width * 0.94, scanY);
      ctx.stroke();

      const targetX = width * beat.focusX;
      const targetY = height * Math.min(0.68, Math.max(0.18, beat.focusY));
      const ringR = minSide * (0.07 + 0.01 * Math.sin(progress * Math.PI * 6));
      ctx.save();
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = Math.max(2, minSide * 0.0036);
      ctx.globalAlpha = 0.72;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -progress * 70;
      ctx.beginPath();
      ctx.arc(targetX, targetY, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Minimal clean top-left editorial title pill (sits cleanly in the top safe margin above charts/slides!)
  if (overlayMode !== 'landmark-hud') {
    const badgeText = beat.title.slice(0, 42);
    const badgeFont = Math.round(minSide * 0.02);
    ctx.font = `700 ${badgeFont}px "Be Vietnam Pro", system-ui, sans-serif`;
    const bw = Math.min(width * 0.62, ctx.measureText(badgeText).width + badgeFont * 1.8);
    const bh = badgeFont * 1.8;
    const bx = Math.max(14, width * 0.022);
    const by = Math.max(10, height * 0.022);
    drawRoundedRect(ctx, bx, by, bw, bh, bh / 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, bx + bw / 2, by + bh / 2 + 0.5, bw - badgeFont * 1.1);
  }

  // Subtle bottom gradient scrim so subtitles remain high-contrast
  const vig = ctx.createLinearGradient(0, height * 0.66, 0, height);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.48)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, height * 0.66, width, height * 0.34);
  ctx.restore();
  return photoRect;
}

function drawCalloutPill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  label: string,
  color: string,
  width: number,
  minSide: number,
) {
  const fontSize = Math.round(minSide * 0.025);
  ctx.font = `700 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
  const padX = fontSize * 0.72;
  const padY = fontSize * 0.42;
  const textW = ctx.measureText(label).width;
  const w = Math.min(width * 0.84, textW + padX * 2);
  const h = fontSize + padY * 2;
  // Clamp horizontally so pill NEVER clips past left or right edge
  const clampedX = Math.max(16, Math.min(width - w - 16, cx - w / 2));
  const clampedY = Math.max(20, cy - h / 2);

  drawRoundedRect(ctx, clampedX, clampedY, w, h, 10);
  ctx.fillStyle = '#FFF9F0';
  ctx.shadowColor = 'rgba(0,0,0,0.12)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, minSide * 0.003);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, clampedX + w / 2, clampedY + h / 2 + 1, w - padX);
}

function drawDragHandle(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  minSide: number,
  accentColor = '#EA580C',
) {
  const hr = Math.max(6.5, minSide * 0.012);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.arc(hx, hy, hr, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-4) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function hitTestAnnotationHandle(
  px: number,
  py: number,
  annotations: VectorAnnotation[],
  coordRect: { x: number; y: number; w: number; h: number },
  minSide: number,
): AnnotationHitResult | null {
  const handleHitR = Math.max(15, minSide * 0.032);
  const refMin = Math.min(coordRect.w, coordRect.h);

  // Iterate reverse so top-most rendered annotation is picked first
  for (let i = annotations.length - 1; i >= 0; i -= 1) {
    const ann = annotations[i];
    const x = coordRect.x + ann.x * coordRect.w;
    const y = coordRect.y + ann.y * coordRect.h;

    if (ann.type === 'arrow') {
      const x2 = coordRect.x + (ann.x2 ?? Math.min(0.88, ann.x + 0.14)) * coordRect.w;
      const y2 = coordRect.y + (ann.y2 ?? Math.min(0.74, ann.y + 0.12)) * coordRect.h;
      if (Math.hypot(px - x2, py - y2) <= handleHitR) return { id: ann.id, part: 'tip' };
      if (Math.hypot(px - x, py - y) <= handleHitR) return { id: ann.id, part: 'origin' };
      if (pointToSegmentDist(px, py, x, y, x2, y2) <= handleHitR * 0.9) {
        return { id: ann.id, part: 'move' };
      }
      if (ann.label && Math.abs(px - x) <= Math.max(60, ann.label.length * 4.5) && Math.abs(py - (y - 24)) <= 22) {
        return { id: ann.id, part: 'move' };
      }
    } else if (ann.type === 'dashedBox') {
      const w = (ann.w ?? 0.42) * coordRect.w;
      const h = (ann.h ?? 0.28) * coordRect.h;
      if (Math.hypot(px - x, py - y) <= handleHitR) return { id: ann.id, part: 'tl' };
      if (Math.hypot(px - (x + w), py - y) <= handleHitR) return { id: ann.id, part: 'tr' };
      if (Math.hypot(px - x, py - (y + h)) <= handleHitR) return { id: ann.id, part: 'bl' };
      if (Math.hypot(px - (x + w), py - (y + h)) <= handleHitR) return { id: ann.id, part: 'br' };
      const pad = 12;
      if (px >= x - pad && px <= x + w + pad && py >= y - 28 && py <= y + h + pad) {
        return { id: ann.id, part: 'move' };
      }
    } else if (ann.type === 'spotlight' || ann.type === 'laserCursor' || ann.type === 'stressBulb') {
      const defaultR = ann.type === 'laserCursor' ? 0.034 : ann.type === 'stressBulb' ? 0.12 : 0.095;
      const r = (ann.radius ?? defaultR) * refMin;
      if (Math.hypot(px - (x + r), py - y) <= handleHitR) return { id: ann.id, part: 'radius' };
      if (Math.hypot(px - x, py - y) <= Math.max(r + 10, handleHitR)) {
        return { id: ann.id, part: 'move' };
      }
      if (ann.label && Math.abs(px - x) <= Math.max(60, ann.label.length * 4.5) && Math.abs(py - (y - r - 22)) <= 20) {
        return { id: ann.id, part: 'move' };
      }
    } else if (ann.type === 'callout') {
      const halfW = Math.max(58, ((ann.label || '').length * 4.5) + 16);
      if (Math.abs(px - x) <= halfW && Math.abs(py - y) <= 22) {
        return { id: ann.id, part: 'move' };
      }
    }
  }
  return null;
}

function drawAnnotations(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  annotations: VectorAnnotation[],
  progress: number,
  coordRect?: PhotoRect | null,
  selectedAnnotationId?: string | null,
) {
  const minSide = Math.min(width, height);
  const anim = easeOutCubic(Math.min(1, progress * 2.0));
  const rx = coordRect ? coordRect.x : 0;
  const ry = coordRect ? coordRect.y : 0;
  const rw = coordRect ? coordRect.w : width;
  const rh = coordRect ? coordRect.h : height;
  const refMin = Math.min(rw, rh);

  for (const ann of annotations) {
    const color = ann.color || '#C2410C';
    const x = rx + ann.x * rw;
    const y = ry + ann.y * rh;
    const isSelected = Boolean(selectedAnnotationId && ann.id === selectedAnnotationId);

    ctx.save();
    if (ann.type === 'arrow') {
      const x2 = rx + (ann.x2 ?? Math.min(0.88, ann.x + 0.14)) * rw;
      const y2 = ry + (ann.y2 ?? Math.min(0.74, ann.y + 0.12)) * rh;
      const drawAnim = isSelected ? 1 : anim;
      const curX = x + (x2 - x) * drawAnim;
      const curY = y + (y2 - y) * drawAnim;

      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = Math.max(4.5, minSide * 0.0075);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(curX, curY);
      ctx.stroke();

      const angle = Math.atan2(y2 - y, x2 - x);
      const headLen = Math.max(14, minSide * 0.024);
      ctx.beginPath();
      ctx.moveTo(curX, curY);
      ctx.lineTo(
        curX - headLen * Math.cos(angle - Math.PI / 6),
        curY - headLen * Math.sin(angle - Math.PI / 6),
      );
      ctx.lineTo(
        curX - headLen * Math.cos(angle + Math.PI / 6),
        curY - headLen * Math.sin(angle + Math.PI / 6),
      );
      ctx.closePath();
      ctx.fill();

      if (ann.label) {
        drawCalloutPill(ctx, x, y - 26, ann.label, color, width, minSide);
      }
      if (isSelected) {
        drawDragHandle(ctx, x, y, minSide, color);
        drawDragHandle(ctx, x2, y2, minSide, color);
      }
    } else if (ann.type === 'spotlight' || ann.type === 'laserCursor') {
      const pulse = isSelected ? 1 : 1 + 0.1 * Math.sin(progress * Math.PI * 7);
      const r = (ann.radius ?? (ann.type === 'laserCursor' ? 0.034 : 0.095)) * refMin * pulse;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle =
        ann.type === 'laserCursor' ? 'rgba(239, 68, 68, 0.34)' : 'rgba(249, 115, 22, 0.16)';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(3.5, minSide * 0.005);
      ctx.stroke();

      if (ann.type === 'laserCursor') {
        ctx.beginPath();
        ctx.arc(x, y, r * 0.4, 0, Math.PI * 2);
        ctx.fillStyle = '#EF4444';
        ctx.fill();
      }
      if (ann.label) {
        drawCalloutPill(ctx, x, y - r - 24, ann.label, color, width, minSide);
      }
      if (isSelected) {
        drawDragHandle(ctx, x, y, minSide, color);
        drawDragHandle(ctx, x + r, y, minSide, color);
      }
    } else if (ann.type === 'dashedBox') {
      const w = (ann.w ?? 0.42) * rw;
      const h = (ann.h ?? 0.28) * rh;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(3.5, minSide * 0.005);
      ctx.setLineDash([16, 10]);
      ctx.lineDashOffset = isSelected ? 0 : -progress * 80;
      ctx.globalAlpha = isSelected ? 1 : anim;
      ctx.strokeRect(x, y, w, h);
      ctx.setLineDash([]);
      if (ann.label) {
        drawCalloutPill(ctx, x + w / 2, Math.max(24, y - 16), ann.label, color, width, minSide);
      }
      if (isSelected) {
        drawDragHandle(ctx, x, y, minSide, color);
        drawDragHandle(ctx, x + w, y, minSide, color);
        drawDragHandle(ctx, x, y + h, minSide, color);
        drawDragHandle(ctx, x + w, y + h, minSide, color);
      }
    } else if (ann.type === 'stressBulb') {
      const pulse = isSelected ? 1 : 1 + 0.05 * Math.sin(progress * Math.PI * 6);
      const r = (ann.radius ?? 0.12) * refMin * (isSelected ? 1 : 0.7 + 0.3 * anim) * pulse;
      for (let i = 3; i >= 1; i -= 1) {
        ctx.beginPath();
        ctx.ellipse(x, y, r * (0.45 + i * 0.25), r * (0.55 + i * 0.28), 0, 0, Math.PI * 2);
        ctx.fillStyle =
          i === 3
            ? 'rgba(239, 68, 68, 0.2)'
            : i === 2
              ? 'rgba(234, 88, 12, 0.28)'
              : 'rgba(185, 28, 28, 0.36)';
        ctx.fill();
      }
      if (ann.label) {
        drawCalloutPill(ctx, x + r * 0.85, y, ann.label, color, width, minSide);
      }
      if (isSelected) {
        drawDragHandle(ctx, x, y, minSide, color);
        drawDragHandle(ctx, x + r, y, minSide, color);
      }
    } else if (ann.type === 'callout' && ann.label) {
      ctx.globalAlpha = isSelected ? 1 : anim;
      drawCalloutPill(ctx, x, y, ann.label, color, width, minSide);
      if (isSelected) {
        drawDragHandle(ctx, x, y + 22, minSide, color);
      }
    }
    ctx.restore();
  }
}

function drawInfographicRevealScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  beat: VideoBeat,
  progress: number,
  theme: VideoThemeSpec,
  domain: string,
  imageElement: HTMLImageElement,
): PhotoRect {
  const isVertical = height > width;
  const minSide = Math.min(width, height);
  ctx.save();

  // Clean themed editorial backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, theme.bgTop);
  bgGrad.addColorStop(0.55, theme.bgMid);
  bgGrad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid
  ctx.strokeStyle = theme.gridColor;
  ctx.lineWidth = 1;
  const step = Math.round(minSide * 0.045);
  for (let x = 0; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Top compact slide header
  const padX = Math.round(width * (isVertical ? 0.05 : 0.045));
  const hdrTop = Math.round(height * (isVertical ? 0.032 : 0.036));
  const titleSize = Math.round(minSide * (isVertical ? 0.038 : 0.034));
  const badgeSize = Math.round(minSide * (isVertical ? 0.019 : 0.017));

  ctx.font = `700 ${badgeSize}px "Be Vietnam Pro", system-ui, sans-serif`;
  const cleanDomain = domain && domain.trim().toLowerCase() !== 'auto' ? domain.trim() : 'INFOGRAPHIC AI';
  const domainLabel = cleanDomain.toUpperCase().slice(0, 32);
  const badgeW = Math.min(width * 0.6, ctx.measureText(domainLabel).width + badgeSize * 1.8);
  const badgeH = Math.round(badgeSize * 1.85);
  const badgeX = (width - badgeW) / 2;
  drawRoundedRect(ctx, badgeX, hdrTop, badgeW, badgeH, badgeH / 2);
  ctx.fillStyle = theme.isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(29, 78, 216, 0.10)';
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = theme.accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(domainLabel, width / 2, hdrTop + badgeH / 2 + 0.5);

  const titleY = hdrTop + badgeH + Math.round(titleSize * 0.85);
  ctx.font = `800 ${titleSize}px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = theme.inkPrimary;
  ctx.fillText(beat.title.slice(0, 56), width / 2, titleY);

  // Infographic card container (safe above subtitle band)
  const cardTop = titleY + Math.round(titleSize * 0.8);
  const cardBottom = height * (isVertical ? 0.83 : 0.845);
  const cardX = padX;
  const cardW = width - padX * 2;
  const cardH = Math.max(180, cardBottom - cardTop);
  const cardR = Math.round(minSide * 0.024);

  // Gentle rise-in entrance for the frame
  const introT = Math.min(1, progress / 0.16);
  const riseOffset = (1 - easeInOutQuad(introT)) * Math.round(minSide * 0.025);

  ctx.save();
  ctx.translate(0, riseOffset);
  ctx.globalAlpha = Math.max(0.15, introT);

  // Card shadow & frame
  ctx.shadowColor = theme.isDark ? 'rgba(0,0,0,0.45)' : 'rgba(15,23,42,0.14)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  drawRoundedRect(ctx, cardX, cardTop, cardW, cardH, cardR);
  ctx.fillStyle = theme.isDark ? '#0F172A' : '#FFFFFF';
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Fit infographic cleanly inside card (contain with subtle Ken Burns)
  const imgRatio = imageElement.naturalWidth / Math.max(1, imageElement.naturalHeight);
  const boxRatio = cardW / cardH;
  const zoom = 1.0 + easeInOutQuad(progress) * 0.03;
  let drawW = cardW;
  let drawH = cardH;
  if (imgRatio > boxRatio) {
    drawW = cardW * zoom;
    drawH = drawW / imgRatio;
  } else {
    drawH = cardH * zoom;
    drawW = drawH * imgRatio;
  }
  const drawX = cardX + (cardW - drawW) / 2;
  const drawY = cardTop + (cardH - drawH) / 2;

  // Clip to rounded card
  ctx.save();
  drawRoundedRect(ctx, cardX, cardTop, cardW, cardH, cardR);
  ctx.clip();

  // Dimmed blueprint ghost of full infographic so viewer sees upcoming spatial structure
  ctx.save();
  ctx.globalAlpha = 0.11;
  ctx.drawImage(imageElement, drawX, drawY, drawW, drawH);
  ctx.restore();

  // Progressive 3-Zone Reveal Curtain (Left -> Right on 16:9, Top -> Bottom on 9:16)
  // Smoothly reveals zone 1 (0..33%), zone 2 (33..66%), zone 3 (66..100%) synced with narration!
  const revealFrac = Math.min(1, Math.max(0.08, 0.08 + easeInOutQuad(Math.min(1, progress / 0.84)) * 0.92));
  ctx.save();
  ctx.beginPath();
  if (isVertical) {
    ctx.rect(cardX, cardTop, cardW, cardH * revealFrac);
  } else {
    ctx.rect(cardX, cardTop, cardW * revealFrac, cardH);
  }
  ctx.clip();
  ctx.drawImage(imageElement, drawX, drawY, drawW, drawH);
  ctx.restore();

  // Subtle luminous reveal sweep line while actively revealing
  if (revealFrac < 0.985) {
    ctx.save();
    if (isVertical) {
      const sy = cardTop + cardH * revealFrac;
      const g = ctx.createLinearGradient(0, sy - 26, 0, sy + 6);
      g.addColorStop(0, 'rgba(56,189,248,0)');
      g.addColorStop(0.85, theme.accent);
      g.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = g;
      ctx.globalAlpha = 0.45;
      ctx.fillRect(cardX, sy - 26, cardW, 32);
    } else {
      const sx = cardX + cardW * revealFrac;
      const g = ctx.createLinearGradient(sx - 32, 0, sx + 8, 0);
      g.addColorStop(0, 'rgba(56,189,248,0)');
      g.addColorStop(0.85, theme.accent);
      g.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = g;
      ctx.globalAlpha = 0.45;
      ctx.fillRect(sx - 32, cardTop, 40, cardH);
    }
    ctx.restore();
  }

  ctx.restore(); // end card clip

  // Crisp card border
  drawRoundedRect(ctx, cardX, cardTop, cardW, cardH, cardR);
  ctx.strokeStyle = theme.isDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
  ctx.restore();
  return { x: cardX, y: cardTop, w: cardW, h: cardH, isLetterboxed: false };
}

function drawSubtitleBox(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  beat: VideoBeat,
  progress: number,
  preset: SubtitlePreset,
  theme: VideoThemeSpec,
  subtitleMode: SubtitleLanguageMode = 'vi',
  subtitleBottomPct = 3,
) {
  const currentMs = progress * beat.durationMs;
  const resolvedCap = resolveActiveCaption(beat, currentMs, subtitleMode, 6);
  if (!resolvedCap.primary.trim()) return;

  const viCues = splitVietnameseCaptions(beat.id, beat.narration, 0, beat.durationMs, 6);
  const activeCue =
    viCues.find((c) => currentMs >= c.startMs && currentMs <= c.endMs) ??
    viCues[viCues.length - 1];
  const cueDuration = Math.max(300, (activeCue?.endMs ?? beat.durationMs) - (activeCue?.startMs ?? 0));
  const cueFrac = Math.max(0, Math.min(1, (currentMs - (activeCue?.startMs ?? 0)) / cueDuration));

  const minSide = Math.min(width, height);
  const isVertical = height > width;
  const fontSize = Math.round(minSide * (isVertical ? 0.030 : 0.033));
  const secFontSize = Math.round(fontSize * 0.72);
  ctx.save();
  ctx.font = `700 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
  const maxTextW = width * (isVertical ? 0.86 : 0.82);
  const lines = wrapTextLines(ctx, resolvedCap.primary, maxTextW, 2);

  let secLines: string[] = [];
  if (resolvedCap.secondary) {
    ctx.font = `500 ${secFontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    secLines = wrapTextLines(ctx, resolvedCap.secondary, maxTextW, 2);
  }

  ctx.font = `700 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
  const primaryMaxW = Math.max(...lines.map((l) => ctx.measureText(l).width));
  ctx.font = `500 ${secFontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
  const secMaxW = secLines.length > 0 ? Math.max(...secLines.map((l) => ctx.measureText(l).width)) : 0;

  const lineH = fontSize * 1.24;
  const secLineH = secFontSize * 1.26;
  const padY = fontSize * (isVertical ? 0.28 : 0.34);
  const gapSec = secLines.length > 0 ? fontSize * 0.14 : 0;

  const boxW = Math.min(width * 0.92, Math.max(primaryMaxW, secMaxW) + fontSize * (isVertical ? 1.05 : 1.25));
  const boxH = lines.length * lineH + gapSec + secLines.length * secLineH + padY * 2;

  // Lower, non-obstructive placement controlled by subtitleBottomPct (default 3% from bottom!)
  const clampedBottom = Math.max(1.5, Math.min(24, subtitleBottomPct));
  const boxY = height * (1 - clampedBottom / 100) - boxH;
  const boxX = (width - boxW) / 2;

  if (preset === 'reel-beige') {
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 10);
    ctx.fillStyle = theme.subBg;
    ctx.shadowColor = 'rgba(0,0,0,0.16)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = theme.subBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = `700 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = theme.subText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, boxY + padY + (idx + 0.5) * lineH);
    });
  } else if (preset === 'karaoke-gold' || preset === 'word-box' || preset === 'pill') {
    const radius = preset === 'pill' ? Math.round(boxH / 2) : 14;
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, radius);
    if (preset === 'pill') {
      ctx.fillStyle = '#2F5BE0';
      ctx.fill();
    } else if (preset === 'word-box') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(18, 18, 22, 0.90)';
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    ctx.font = `700 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    const allWords = resolvedCap.primary.split(/\s+/);
    const activeWordIdx = Math.min(allWords.length - 1, Math.floor(cueFrac * allWords.length));
    let runningWordIdx = 0;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    lines.forEach((line, lIdx) => {
      const lineWords = line.split(/\s+/);
      const lineW = ctx.measureText(line).width;
      let cursorX = (width - lineW) / 2;
      const y = boxY + padY + (lIdx + 0.5) * lineH;
      lineWords.forEach((w, wIdx) => {
        const isCurrent = runningWordIdx === activeWordIdx;
        const spoken = runningWordIdx <= activeWordIdx;
        const wordW = ctx.measureText(w).width;
        if (preset === 'word-box' && isCurrent) {
          drawRoundedRect(
            ctx,
            cursorX - 5,
            y - fontSize * 0.62,
            wordW + 10,
            fontSize * 1.22,
            7,
          );
          ctx.fillStyle = '#7C3AED';
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
        } else if (preset === 'pill') {
          ctx.fillStyle = isCurrent ? '#FDE047' : '#FFFFFF';
        } else if (preset === 'word-box') {
          ctx.fillStyle = '#F8FAFC';
        } else {
          ctx.fillStyle = spoken ? '#FDE047' : '#CBD5E1';
        }
        const suffix = wIdx < lineWords.length - 1 ? ' ' : '';
        ctx.fillText(w + suffix, cursorX, y);
        cursorX += ctx.measureText(w + suffix).width;
        runningWordIdx += 1;
      });
    });
  } else if (preset === 'bold-pop' || preset === 'film-subtitle') {
    const isBoldPop = preset === 'bold-pop';
    ctx.font = `${isBoldPop ? 800 : 600} ${Math.round(fontSize * (isBoldPop ? 1.06 : 1.0))}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = isBoldPop ? Math.max(5, fontSize * 0.16) : Math.max(3.5, fontSize * 0.11);
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    lines.forEach((line, idx) => {
      const txt = isBoldPop ? line.toUpperCase() : line;
      const y = boxY + padY + (idx + 0.5) * lineH;
      ctx.strokeText(txt, width / 2, y);
      ctx.fillStyle = isBoldPop ? '#FFFFFF' : '#FFE11A';
      ctx.fillText(txt, width / 2, y);
    });
    ctx.shadowColor = 'transparent';
  } else if (preset === 'light-box' || preset === 'handwritten') {
    const isHand = preset === 'handwritten';
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, isHand ? 12 : 8);
    ctx.fillStyle = isHand ? 'rgba(255, 248, 225, 0.96)' : 'rgba(255, 255, 255, 0.95)';
    ctx.shadowColor = 'rgba(0,0,0,0.18)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = isHand ? 'rgba(180, 145, 90, 0.45)' : 'rgba(15, 23, 42, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = `${isHand ? 600 : 700} ${fontSize}px ${isHand ? '"Comic Sans MS", "Be Vietnam Pro", cursive' : '"Be Vietnam Pro", system-ui, sans-serif'}`;
    ctx.fillStyle = isHand ? '#1F2937' : '#111827';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, boxY + padY + (idx + 0.5) * lineH);
    });
  } else {
    // 'classic' & 'academic-dark'
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, preset === 'classic' ? 8 : 12);
    ctx.fillStyle = preset === 'classic' ? 'rgba(0, 0, 0, 0.78)' : 'rgba(15, 23, 42, 0.86)';
    ctx.fill();
    ctx.font = `700 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, boxY + padY + (idx + 0.5) * lineH);
    });
  }

  // Secondary Bilingual English line
  if (secLines.length > 0) {
    ctx.font = `500 ${secFontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.fillStyle =
      preset === 'reel-beige'
        ? theme.subText
        : preset === 'light-box' || preset === 'handwritten'
          ? '#374151'
          : '#E2E8F0';
    ctx.globalAlpha = 0.85;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const secStartY = boxY + padY + lines.length * lineH + gapSec;
    secLines.forEach((sLine, idx) => {
      ctx.fillText(sLine, width / 2, secStartY + (idx + 0.5) * secLineH);
    });
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

export function renderExplainerFrame(params: RenderFrameParams): void {
  const {
    ctx,
    width,
    height,
    beat,
    progress,
    themeId,
    brandPaletteId,
    subtitlePreset,
    subtitleMode = 'vi',
    subtitleBottomPct = 3,
    imageElement,
    compareImageElement,
    projectId,
    projectTitle,
    domain,
    selectedAnnotationId,
  } = params;

  const theme = resolveEffectiveVideoTheme(themeId, brandPaletteId);
  ctx.clearRect(0, 0, width, height);

  let photoRect: PhotoRect | null = null;
  if (beat.visualMode === 'title-card') {
    drawTitleCardScene(ctx, width, height, beat, progress, domain, projectTitle, theme, projectId);
  } else if (beat.visualMode === 'image-focus') {
    photoRect = drawImageFocusScene(
      ctx,
      width,
      height,
      beat,
      progress,
      theme,
      domain,
      imageElement,
      compareImageElement,
    );
  } else if (beat.diagramPreset === 'pile-group-stress') {
    drawPileGroupStressDiagram(ctx, width, height, beat, progress, theme);
  } else {
    drawGeneric2DDiagram(ctx, width, height, beat, progress, theme);
  }

  if (
    (beat.visualMode === 'image-focus' && beat.photoOverlay !== 'infographic-reveal') ||
    (beat.visualMode === 'diagram-2d' && beat.diagramPreset === 'pile-group-stress')
  ) {
    drawAnnotations(ctx, width, height, beat.annotations, progress, photoRect, selectedAnnotationId);
  } else if ((beat.visualMode === 'diagram-2d' || beat.photoOverlay === 'infographic-reveal') && selectedAnnotationId) {
    // Generic 2D fallback cards stay clean without H5-intended floating circles unless teacher actively selects an annotation
    drawAnnotations(ctx, width, height, beat.annotations, progress, null, selectedAnnotationId);
  } else if (beat.visualMode === 'title-card' && beat.annotations.length > 0) {
    const safeTitleAnns = beat.annotations.filter((a) => a.y >= 0.58 || a.y <= 0.16);
    if (safeTitleAnns.length > 0) {
      drawAnnotations(ctx, width, height, safeTitleAnns, progress, null, selectedAnnotationId);
    }
  }

  drawSubtitleBox(
    ctx,
    width,
    height,
    beat,
    progress,
    subtitlePreset,
    theme,
    subtitleMode,
    subtitleBottomPct,
  );

  // Smooth fade-in on first 6% of each scene
  if (progress < 0.06) {
    ctx.save();
    ctx.fillStyle = theme.isDark
      ? `rgba(11, 17, 32, ${(1 - progress / 0.06) * 0.45})`
      : `rgba(248, 243, 232, ${(1 - progress / 0.06) * 0.45})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Crisp top global timeline progress bar
  ctx.save();
  const barH = Math.max(5, Math.round(height * 0.004));
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(0, 0, width, barH);
  const globalFrac = (params.beatIndex + progress) / Math.max(1, params.totalBeats);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, 0, width * globalFrac, barH);
  ctx.restore();
}

export async function compressImageInBrowser(
  file: File,
  maxDim = 1024,
  quality = 0.84,
): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  savedVisionPct: number;
}> {
  const rawUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không đọc được ảnh tải lên'));
      el.src = rawUrl;
    });

    const origMax = Math.max(img.naturalWidth, img.naturalHeight);
    const scale = origMax > maxDim ? maxDim / origMax : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const sizeBytes = Math.round((dataUrl.length * 3) / 4);
    const origPixels = img.naturalWidth * img.naturalHeight;
    const newPixels = width * height;
    const savedVisionPct =
      origPixels > newPixels ? Math.round((1 - newPixels / origPixels) * 100) : 0;

    return { dataUrl, width, height, sizeBytes, savedVisionPct };
  } finally {
    URL.revokeObjectURL(rawUrl);
  }
}
