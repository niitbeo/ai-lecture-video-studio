/*!
 * TactileViz v1.2.0 — Offline Braun/Rams 2D Tactile Conceptual Instrument & LayerFlow Engine
 * Adapted from github.com/Aaryan1524/Visualize (Engine C, MIT License © 2026 Aaryan).
 * Zero external CDN, spring physics, ceramic keycaps, Bézier pulse threads, labeled packet pipes, Code-Sync HUD & 2D LayerFlow Encapsulation.
 */
(() => {
  // Users/nguyenletruong/.gemini/antigravity/brain/3de09570-ef25-4cd5-8e81-e093440a03f2/scratch/Aaryan1524-Visualize/src/studio/engine-c.ts
  var MONOCHROME_TOKENS = {
    clayLight: "#f7f6f2",
    clayMid: "#ebe9e2",
    clayDark: "#d4d1c7",
    graphite: "#2d3036"
  };
  var ACCENT_TOKENS = {
    orange: "#e05a1e",
    cobalt: "#2563eb",
    ember: "#ef4444",
    teal: "#0d9488",
    gold: "#d69624"
  };
  var THEME_PALETTES = {
    light: {
      bg: "#f6f5f0",
      bgInner: "#faf9f5",
      bgOuter: "#ecebe4",
      dot: "rgba(27, 27, 25, 0.095)",
      dotMajor: "rgba(27, 27, 25, 0.175)",
      cardFill: {
        clayLight: MONOCHROME_TOKENS.clayLight,
        clayMid: MONOCHROME_TOKENS.clayMid,
        clayDark: MONOCHROME_TOKENS.clayDark,
        graphite: MONOCHROME_TOKENS.graphite
      },
      cardStroke: "rgba(45, 48, 54, 0.16)",
      cardStrokeStrong: "rgba(45, 48, 54, 0.30)",
      ink: "#16171a",
      inkSecondary: "#5b5e66",
      inkMuted: "#81858f",
      inkOnGraphite: "#f7f6f2",
      zoneFill: "rgba(235, 233, 226, 0.38)",
      zoneStroke: "rgba(45, 48, 54, 0.22)",
      connectorStroke: "rgba(45, 48, 54, 0.44)",
      connectorHalo: "rgba(246, 245, 240, 0.88)",
      pillBg: "#f7f6f2",
      pillStroke: "rgba(45, 48, 54, 0.18)",
      arrayHeaderBg: "#ebe9e2",
      arrayCellBg: "#f7f6f2",
      arrayDivider: "rgba(45, 48, 54, 0.14)",
      shadowColor: "#121418",
      shadowOpacity: 0.08,
      accents: {
        orange: ACCENT_TOKENS.orange,
        cobalt: ACCENT_TOKENS.cobalt,
        ember: ACCENT_TOKENS.ember,
        teal: ACCENT_TOKENS.teal,
        gold: ACCENT_TOKENS.gold
      },
      accentTints: {
        orange: "rgba(224, 90, 30, 0.11)",
        cobalt: "rgba(37, 99, 235, 0.10)",
        ember: "rgba(239, 68, 68, 0.11)",
        teal: "rgba(13, 148, 136, 0.11)",
        gold: "rgba(214, 150, 36, 0.12)"
      },
      tactile: {
        plateFill: "#f0eee6",
        plateStroke: "rgba(27, 27, 25, 0.11)",
        wellFill: "#eae7de",
        wellStroke: "rgba(27, 27, 25, 0.11)",
        wellInsetLine: "rgba(27, 27, 25, 0.12)",
        wellNumeral: "rgba(27, 27, 25, 0.28)",
        tileFill: "#fbfaf6",
        tileStroke: "#d1cec3",
        tileTopHighlight: "rgba(255, 255, 255, 0.88)",
        tileInk: "#1b1b19",
        tileSubInk: "rgba(27, 27, 25, 0.50)",
        emptyKeyInk: "rgba(27, 27, 25, 0.34)",
        eyebrowInk: "rgba(27, 27, 25, 0.45)",
        tickInk: "rgba(27, 27, 25, 0.40)",
        linkTickInk: "rgba(27, 27, 25, 0.32)",
        threadInactive: "rgba(27, 27, 25, 0.14)",
        evictEdgeLine: "rgba(27, 27, 25, 0.24)",
        pipeTrack: "rgba(27, 27, 25, 0.10)"
      }
    },
    dark: {
      bg: "#111317",
      bgInner: "#181c23",
      bgOuter: "#0b0d10",
      dot: "rgba(255, 255, 255, 0.06)",
      dotMajor: "rgba(255, 255, 255, 0.125)",
      cardFill: {
        clayLight: "#1a1d24",
        clayMid: "#21252f",
        clayDark: "#2a2f3b",
        graphite: "#333947"
      },
      cardStroke: "rgba(255, 255, 255, 0.12)",
      cardStrokeStrong: "rgba(255, 255, 255, 0.24)",
      ink: "#f2f2ef",
      inkSecondary: "#a3a7b2",
      inkMuted: "#747986",
      inkOnGraphite: "#f7f6f2",
      zoneFill: "rgba(26, 29, 36, 0.44)",
      zoneStroke: "rgba(255, 255, 255, 0.15)",
      connectorStroke: "rgba(226, 230, 240, 0.44)",
      connectorHalo: "rgba(17, 19, 23, 0.88)",
      pillBg: "#1a1d24",
      pillStroke: "rgba(255, 255, 255, 0.16)",
      arrayHeaderBg: "#222631",
      arrayCellBg: "#1a1d24",
      arrayDivider: "rgba(255, 255, 255, 0.11)",
      shadowColor: "#000000",
      shadowOpacity: 0.42,
      accents: {
        orange: "#f2733b",
        cobalt: "#60a5fa",
        ember: "#f87171",
        teal: "#2dd4bf",
        gold: "#eab308"
      },
      accentTints: {
        orange: "rgba(242, 115, 59, 0.16)",
        cobalt: "rgba(96, 165, 250, 0.15)",
        ember: "rgba(248, 113, 113, 0.16)",
        teal: "rgba(45, 212, 191, 0.15)",
        gold: "rgba(234, 179, 8, 0.16)"
      },
      tactile: {
        plateFill: "#161a21",
        plateStroke: "rgba(255, 255, 255, 0.08)",
        wellFill: "#191d24",
        wellStroke: "rgba(255, 255, 255, 0.09)",
        wellInsetLine: "rgba(0, 0, 0, 0.45)",
        wellNumeral: "rgba(236, 234, 226, 0.24)",
        tileFill: "#eceae2",
        tileStroke: "rgba(255, 255, 255, 0.24)",
        tileTopHighlight: "rgba(255, 255, 255, 0.70)",
        tileInk: "#1b1b19",
        tileSubInk: "rgba(27, 27, 25, 0.56)",
        emptyKeyInk: "rgba(236, 234, 226, 0.34)",
        eyebrowInk: "rgba(236, 234, 226, 0.48)",
        tickInk: "rgba(236, 234, 226, 0.44)",
        linkTickInk: "rgba(236, 234, 226, 0.34)",
        threadInactive: "rgba(236, 234, 226, 0.15)",
        evictEdgeLine: "rgba(236, 234, 226, 0.28)",
        pipeTrack: "rgba(255, 255, 255, 0.09)"
      }
    }
  };
  function snapToGrid(value, grid = 16) {
    if (!Number.isFinite(value)) return 0;
    if (!Number.isFinite(grid) || grid <= 0) return value;
    const snapped = Math.round(value / grid) * grid;
    return snapped === 0 ? 0 : snapped;
  }
  function stepSpring(state, target, dt, stiffness = 220, damping) {
    const safeTarget = Number.isFinite(target) ? target : 0;
    const val0 = Number.isFinite(state.value) ? state.value : safeTarget;
    const vel0 = Number.isFinite(state.velocity) ? state.velocity : 0;
    const safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    if (safeDt === 0) {
      return { value: val0, velocity: vel0 };
    }
    const k = Number.isFinite(stiffness) && stiffness > 0 ? stiffness : 220;
    const omega = Math.sqrt(k);
    const c = damping != null && Number.isFinite(damping) && damping >= 0 ? damping : 2 * omega;
    const zeta = c / (2 * omega);
    const x0 = val0 - safeTarget;
    const v0 = vel0;
    let x;
    let v;
    if (Math.abs(zeta - 1) < 1e-4) {
      const exp = Math.exp(-omega * safeDt);
      const b = v0 + omega * x0;
      x = (x0 + b * safeDt) * exp;
      v = (v0 - omega * b * safeDt) * exp;
    } else if (zeta < 1) {
      const wd = omega * Math.sqrt(Math.max(1e-9, 1 - zeta * zeta));
      const exp = Math.exp(-zeta * omega * safeDt);
      const cos = Math.cos(wd * safeDt);
      const sin = Math.sin(wd * safeDt);
      const A = x0;
      const B = (v0 + zeta * omega * x0) / wd;
      x = exp * (A * cos + B * sin);
      v = exp * ((-zeta * omega * A + wd * B) * cos + (-zeta * omega * B - wd * A) * sin);
    } else {
      const s = omega * Math.sqrt(Math.max(1e-9, zeta * zeta - 1));
      const r1 = -zeta * omega + s;
      const r2 = -zeta * omega - s;
      const denom = r1 - r2;
      const c1 = (v0 - r2 * x0) / denom;
      const c2 = x0 - c1;
      const e1 = Math.exp(r1 * safeDt);
      const e2 = Math.exp(r2 * safeDt);
      x = c1 * e1 + c2 * e2;
      v = c1 * r1 * e1 + c2 * r2 * e2;
    }
    if (!Number.isFinite(x) || !Number.isFinite(v)) {
      return { value: safeTarget, velocity: 0 };
    }
    if (Math.abs(x) < 1e-4 && Math.abs(v) < 1e-4) {
      return { value: safeTarget, velocity: 0 };
    }
    return { value: safeTarget + x, velocity: v };
  }
  function logicalToViewport(point, camera, viewport, logicalSize = { width: 1120, height: 640 }) {
    const vw = Math.max(1, viewport.width);
    const vh = Math.max(1, viewport.height);
    const lw = Math.max(1, logicalSize.width);
    const lh = Math.max(1, logicalSize.height);
    const zoom = Number.isFinite(camera.zoom) && camera.zoom > 0.05 ? camera.zoom : 1;
    const baseScale = Math.min(vw / lw, vh / lh);
    const scale = baseScale * zoom;
    const x = vw * 0.5 + (point.x - camera.x) * scale;
    const y = vh * 0.5 + (point.y - camera.y) * scale;
    const visible = x >= -40 && x <= vw + 40 && y >= -40 && y <= vh + 40;
    return { x, y, scale, visible };
  }
  function viewportToLogical(point, camera, viewport, logicalSize = { width: 1120, height: 640 }) {
    const vw = Math.max(1, viewport.width);
    const vh = Math.max(1, viewport.height);
    const lw = Math.max(1, logicalSize.width);
    const lh = Math.max(1, logicalSize.height);
    const zoom = Number.isFinite(camera.zoom) && camera.zoom > 0.05 ? camera.zoom : 1;
    const baseScale = Math.min(vw / lw, vh / lh);
    const scale = Math.max(1e-6, baseScale * zoom);
    return {
      x: camera.x + (point.x - vw * 0.5) / scale,
      y: camera.y + (point.y - vh * 0.5) / scale
    };
  }
  function toRect(input) {
    if ("w" in input && "h" in input) {
      return { x: input.x, y: input.y, w: Math.max(0, input.w), h: Math.max(0, input.h) };
    }
    return { x: input.x, y: input.y, w: 0, h: 0 };
  }
  function rectCenter(r) {
    return { x: r.x + r.w * 0.5, y: r.y + r.h * 0.5 };
  }
  function inflateRect(r, pad) {
    return {
      x: r.x - pad,
      y: r.y - pad,
      w: r.w + pad * 2,
      h: r.h + pad * 2
    };
  }
  function rectsNearlyEqual(a, b) {
    return Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.w - b.w) < 1 && Math.abs(a.h - b.h) < 1;
  }
  function pointInsideRect(p, r, eps = 1e-4) {
    return p.x > r.x + eps && p.x < r.x + r.w - eps && p.y > r.y + eps && p.y < r.y + r.h - eps;
  }
  function segmentIntersectsRect(a, b, r) {
    const eps = 1e-3;
    const minX = Math.min(a.x, b.x);
    const maxX = Math.max(a.x, b.x);
    const minY = Math.min(a.y, b.y);
    const maxY = Math.max(a.y, b.y);
    if (maxX <= r.x + eps || minX >= r.x + r.w - eps) return false;
    if (maxY <= r.y + eps || minY >= r.y + r.h - eps) return false;
    if (Math.abs(a.y - b.y) <= eps) {
      return a.y > r.y + eps && a.y < r.y + r.h - eps && maxX > r.x + eps && minX < r.x + r.w - eps;
    }
    if (Math.abs(a.x - b.x) <= eps) {
      return a.x > r.x + eps && a.x < r.x + r.w - eps && maxY > r.y + eps && minY < r.y + r.h - eps;
    }
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    let t0 = 0;
    let t1 = 1;
    const checks = [
      [-dx, a.x - (r.x + eps)],
      [dx, r.x + r.w - eps - a.x],
      [-dy, a.y - (r.y + eps)],
      [dy, r.y + r.h - eps - a.y]
    ];
    for (const [p, q] of checks) {
      if (Math.abs(p) < 1e-9) {
        if (q < 0) return false;
      } else {
        const t = q / p;
        if (p < 0) {
          if (t > t1) return false;
          if (t > t0) t0 = t;
        } else {
          if (t < t0) return false;
          if (t < t1) t1 = t;
        }
      }
    }
    return t0 <= t1;
  }
  function resolvePortSide(from, to, side, isTarget) {
    if (side && side !== "auto") return side;
    const fc = rectCenter(from);
    const tc = rectCenter(to);
    const dx = tc.x - fc.x;
    const dy = tc.y - fc.y;
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (!isTarget) return dx >= 0 ? "right" : "left";
      return dx >= 0 ? "left" : "right";
    }
    if (!isTarget) return dy >= 0 ? "bottom" : "top";
    return dy >= 0 ? "top" : "bottom";
  }
  function portAnchor(rect, side) {
    switch (side) {
      case "left":
        return { x: rect.x, y: rect.y + rect.h * 0.5 };
      case "right":
        return { x: rect.x + rect.w, y: rect.y + rect.h * 0.5 };
      case "top":
        return { x: rect.x + rect.w * 0.5, y: rect.y };
      case "bottom":
        return { x: rect.x + rect.w * 0.5, y: rect.y + rect.h };
    }
  }
  function sideNormal(side) {
    switch (side) {
      case "left":
        return { x: -1, y: 0 };
      case "right":
        return { x: 1, y: 0 };
      case "top":
        return { x: 0, y: -1 };
      case "bottom":
        return { x: 0, y: 1 };
    }
  }
  function simplifyOrthogonalPoints(raw) {
    const dedup = [];
    for (const pt of raw) {
      const prev = dedup[dedup.length - 1];
      if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.5) {
        dedup.push({ x: pt.x, y: pt.y });
      }
    }
    if (dedup.length <= 2) return dedup;
    const out = [dedup[0]];
    for (let i = 1; i < dedup.length - 1; i++) {
      const a = out[out.length - 1];
      const b = dedup[i];
      const c = dedup[i + 1];
      const sameX = Math.abs(a.x - b.x) < 0.5 && Math.abs(b.x - c.x) < 0.5;
      const sameY = Math.abs(a.y - b.y) < 0.5 && Math.abs(b.y - c.y) < 0.5;
      if (!sameX && !sameY) {
        out.push(b);
      }
    }
    out.push(dedup[dedup.length - 1]);
    return out;
  }
  function pathHitsAnyRect(pts, rects) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      for (const r of rects) {
        if (segmentIntersectsRect(a, b, r)) return true;
      }
    }
    return false;
  }
  function polylineLength(pts) {
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      total += Math.hypot(b.x - a.x, b.y - a.y);
    }
    return total;
  }
  function countBends(pts) {
    return Math.max(0, pts.length - 2);
  }
  function buildRoundedOrthogonalPath(points, radius = 10) {
    if (points.length === 0) return "";
    const p0 = points[0];
    if (points.length === 1) return `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)}`;
    const rMax = Math.max(0, radius);
    const parts = [`M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)}`];
    for (let i = 1; i < points.length - 1; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const next = points[i + 1];
      const dx1 = curr.x - prev.x;
      const dy1 = curr.y - prev.y;
      const len1 = Math.hypot(dx1, dy1);
      const dx2 = next.x - curr.x;
      const dy2 = next.y - curr.y;
      const len2 = Math.hypot(dx2, dy2);
      if (len1 < 1e-4 || len2 < 1e-4 || rMax <= 0.1) {
        parts.push(`L ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`);
        continue;
      }
      const r = Math.min(rMax, len1 * 0.45, len2 * 0.45);
      const inX = curr.x - dx1 / len1 * r;
      const inY = curr.y - dy1 / len1 * r;
      const outX = curr.x + dx2 / len2 * r;
      const outY = curr.y + dy2 / len2 * r;
      parts.push(`L ${inX.toFixed(2)} ${inY.toFixed(2)}`);
      parts.push(
        `Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${outX.toFixed(2)} ${outY.toFixed(2)}`
      );
    }
    const last = points[points.length - 1];
    parts.push(`L ${last.x.toFixed(2)} ${last.y.toFixed(2)}`);
    return parts.join(" ");
  }
  function samplePolyline(points, t) {
    if (points.length === 0) return { x: 0, y: 0, angle: 0 };
    if (points.length === 1) return { x: points[0].x, y: points[0].y, angle: 0 };
    const clamped = Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0;
    const lengths = [];
    let total = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      lengths.push(len);
      total += len;
    }
    if (total <= 1e-6) {
      const first = points[0];
      return { x: first.x, y: first.y, angle: 0 };
    }
    const targetDist = clamped * total;
    let accum = 0;
    for (let i = 0; i < lengths.length; i++) {
      const segLen = lengths[i];
      const a = points[i];
      const b = points[i + 1];
      if (accum + segLen >= targetDist || i === lengths.length - 1) {
        const localT = segLen > 1e-6 ? Math.max(0, Math.min(1, (targetDist - accum) / segLen)) : 0;
        return {
          x: a.x + (b.x - a.x) * localT,
          y: a.y + (b.y - a.y) * localT,
          angle: Math.atan2(b.y - a.y, b.x - a.x)
        };
      }
      accum += segLen;
    }
    const last = points[points.length - 1];
    const prev = points[points.length - 2];
    return {
      x: last.x,
      y: last.y,
      angle: Math.atan2(last.y - prev.y, last.x - prev.x)
    };
  }
  function sampleCubicBezier(p0, p1, p2, p3, t) {
    const u = Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0;
    const inv = 1 - u;
    const inv2 = inv * inv;
    const inv3 = inv2 * inv;
    const u2 = u * u;
    const u3 = u2 * u;
    const x = inv3 * p0.x + 3 * inv2 * u * p1.x + 3 * inv * u2 * p2.x + u3 * p3.x;
    const y = inv3 * p0.y + 3 * inv2 * u * p1.y + 3 * inv * u2 * p2.y + u3 * p3.y;
    const dx = 3 * inv2 * (p1.x - p0.x) + 6 * inv * u * (p2.x - p1.x) + 3 * u2 * (p3.x - p2.x);
    const dy = 3 * inv2 * (p1.y - p0.y) + 6 * inv * u * (p2.y - p1.y) + 3 * u2 * (p3.y - p2.y);
    const angle = Math.abs(dx) < 1e-7 && Math.abs(dy) < 1e-7 ? 0 : Math.atan2(dy, dx);
    return { x, y, angle };
  }
  function buildArcBezier(from, to, curveDip) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const sign = dy >= 0 ? 1 : -1;
    const handle = curveDip != null && Number.isFinite(curveDip) && curveDip > 0 ? curveDip : Math.max(38, Math.min(132, Math.abs(dy) * 0.52 + Math.abs(dx) * 0.08));
    const p0 = { x: from.x, y: from.y };
    const p1 = { x: from.x, y: from.y + sign * handle };
    const p2 = { x: to.x, y: to.y - sign * handle };
    const p3 = { x: to.x, y: to.y };
    const d = `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} C ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}, ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`;
    const mid = sampleCubicBezier(p0, p1, p2, p3, 0.5);
    return { p0, p1, p2, p3, d, midpoint: { x: mid.x, y: mid.y } };
  }
  function computeLiftArcOffset(travelProgress, peakHeight = 32) {
    if (!Number.isFinite(travelProgress) || !Number.isFinite(peakHeight) || peakHeight <= 0) {
      return 0;
    }
    const u = Math.max(0, Math.min(1, travelProgress));
    const lift = -peakHeight * Math.sin(Math.PI * u);
    return Math.abs(lift) < 1e-6 ? 0 : lift;
  }
  function formatFlowPipeLabel(label) {
    return label ?? "";
  }
  function computeFlowPipeGeometry(from, to, laneOffset = 0) {
    const rawDx = to.x - from.x;
    const rawDy = to.y - from.y;
    const dist = Math.hypot(rawDx, rawDy);
    const safeOffset = Number.isFinite(laneOffset) ? laneOffset : 0;
    let cdx = rawDx;
    let cdy = rawDy;
    if (cdx < -1e-6 || Math.abs(cdx) <= 1e-6 && cdy < 0) {
      cdx = -cdx;
      cdy = -cdy;
    }
    const normal = dist > 1e-6 ? { x: -cdy / dist, y: cdx / dist } : { x: 0, y: 1 };
    const start = {
      x: from.x + normal.x * safeOffset,
      y: from.y + normal.y * safeOffset
    };
    const end = {
      x: to.x + normal.x * safeOffset,
      y: to.y + normal.y * safeOffset
    };
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    let p1;
    let p2;
    if (Math.abs(dx) >= Math.abs(dy)) {
      const h = Math.max(30, Math.abs(dx) * 0.42);
      const s = dx >= 0 ? 1 : -1;
      p1 = { x: start.x + s * h, y: start.y };
      p2 = { x: end.x - s * h, y: end.y };
    } else {
      const h = Math.max(30, Math.abs(dy) * 0.42);
      const s = dy >= 0 ? 1 : -1;
      p1 = { x: start.x, y: start.y + s * h };
      p2 = { x: end.x, y: end.y - s * h };
    }
    const d = `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} C ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}, ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
    const midSample = sampleCubicBezier(start, p1, p2, end, 0.5);
    const midpoint = { x: midSample.x, y: midSample.y };
    let labelPos;
    if (Math.abs(safeOffset) < 1e-6) {
      labelPos = { x: midpoint.x, y: midpoint.y - 10 };
    } else {
      const dir = safeOffset > 0 ? 1 : -1;
      const ox = normal.x * dir;
      const oy = normal.y * dir;
      if (Math.abs(oy) >= Math.abs(ox)) {
        labelPos = { x: midpoint.x, y: midpoint.y + (oy > 0 ? 15 : -10) };
      } else {
        labelPos = { x: midpoint.x + ox * 16, y: midpoint.y + 3 };
      }
    }
    const nearEnd = sampleCubicBezier(start, p1, p2, end, 0.995);
    const endAngle = dist > 1e-6 ? Math.hypot(end.x - nearEnd.x, end.y - nearEnd.y) > 1e-6 ? nearEnd.angle : Math.atan2(dy, dx) : 0;
    const arrowLen = 7.5;
    const arrowWing = 4.2;
    const cos = Math.cos(endAngle);
    const sin = Math.sin(endAngle);
    const lx = end.x - cos * arrowLen - sin * arrowWing;
    const ly = end.y - sin * arrowLen + cos * arrowWing;
    const rx = end.x - cos * arrowLen + sin * arrowWing;
    const ry = end.y - sin * arrowLen - cos * arrowWing;
    const arrowPath = `M ${lx.toFixed(2)} ${ly.toFixed(2)} L ${end.x.toFixed(2)} ${end.y.toFixed(2)} L ${rx.toFixed(2)} ${ry.toFixed(2)}`;
    return { start, p1, p2, end, d, midpoint, normal, labelPos, endAngle, arrowPath };
  }
  function dedupeSorted(values, tol = 1.5) {
    const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
    const out = [];
    for (const v of sorted) {
      const prev = out[out.length - 1];
      if (prev === void 0 || Math.abs(v - prev) > tol) {
        out.push(v);
      }
    }
    return out;
  }
  function routeOrthogonalVisibilityAStar(start, end, inflatedObstacles, fromRect, toRect2, margin) {
    const rawXs = [start.x, end.x, (start.x + end.x) * 0.5];
    const rawYs = [start.y, end.y, (start.y + end.y) * 0.5];
    let minX = Math.min(start.x, end.x, fromRect.x, toRect2.x);
    let maxX = Math.max(start.x, end.x, fromRect.x + fromRect.w, toRect2.x + toRect2.w);
    let minY = Math.min(start.y, end.y, fromRect.y, toRect2.y);
    let maxY = Math.max(start.y, end.y, fromRect.y + fromRect.h, toRect2.y + toRect2.h);
    for (const r of inflatedObstacles) {
      rawXs.push(r.x, r.x + r.w);
      rawYs.push(r.y, r.y + r.h);
      minX = Math.min(minX, r.x);
      maxX = Math.max(maxX, r.x + r.w);
      minY = Math.min(minY, r.y);
      maxY = Math.max(maxY, r.y + r.h);
    }
    rawXs.push(minX - margin, maxX + margin);
    rawYs.push(minY - margin, maxY + margin);
    const xs = dedupeSorted(rawXs);
    const ys = dedupeSorted(rawYs);
    const findNearest = (arr, v) => {
      let bestIdx = 0;
      let bestDiff = Infinity;
      for (let i = 0; i < arr.length; i++) {
        const d = Math.abs(arr[i] - v);
        if (d < bestDiff) {
          bestDiff = d;
          bestIdx = i;
        }
      }
      return bestIdx;
    };
    const sx = findNearest(xs, start.x);
    const sy = findNearest(ys, start.y);
    const gx = findNearest(xs, end.x);
    const gy = findNearest(ys, end.y);
    const strideY = xs.length;
    const strideD = xs.length * ys.length;
    const encode = (ix, iy, d) => d * strideD + iy * strideY + ix;
    const gScore = /* @__PURE__ */ new Map();
    const fScore = /* @__PURE__ */ new Map();
    const cameFrom = /* @__PURE__ */ new Map();
    const openSet = [];
    const inOpen = /* @__PURE__ */ new Set();
    const closed = /* @__PURE__ */ new Set();
    const startKey = encode(sx, sy, 0);
    gScore.set(startKey, 0);
    const h0 = Math.abs(xs[gx] - xs[sx]) + Math.abs(ys[gy] - ys[sy]);
    fScore.set(startKey, h0);
    openSet.push(startKey);
    inOpen.add(startKey);
    const BEND_PENALTY = 28;
    const dirs = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 2],
      [0, -1, 2]
    ];
    let foundKey = -1;
    let iter = 0;
    const maxIter = Math.min(12e3, strideD * 6 + 200);
    while (openSet.length > 0 && iter++ < maxIter) {
      let bestPos = 0;
      let bestF = fScore.get(openSet[0]) ?? Infinity;
      for (let i = 1; i < openSet.length; i++) {
        const f = fScore.get(openSet[i]) ?? Infinity;
        if (f < bestF) {
          bestF = f;
          bestPos = i;
        }
      }
      const currKey = openSet.splice(bestPos, 1)[0];
      inOpen.delete(currKey);
      if (closed.has(currKey)) continue;
      closed.add(currKey);
      const d = Math.floor(currKey / strideD);
      const rem = currKey % strideD;
      const iy = Math.floor(rem / strideY);
      const ix = rem % strideY;
      if (ix === gx && iy === gy) {
        foundKey = currKey;
        break;
      }
      const currPt = { x: xs[ix], y: ys[iy] };
      const currG = gScore.get(currKey) ?? Infinity;
      for (const [dx, dy, nextDir] of dirs) {
        const nx = ix + dx;
        const ny = iy + dy;
        if (nx < 0 || nx >= xs.length || ny < 0 || ny >= ys.length) continue;
        const nextPt = { x: xs[nx], y: ys[ny] };
        let blocked = false;
        for (const obs of inflatedObstacles) {
          if (segmentIntersectsRect(currPt, nextPt, obs)) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;
        const nextKey = encode(nx, ny, nextDir);
        if (closed.has(nextKey)) continue;
        const dist = Math.abs(nextPt.x - currPt.x) + Math.abs(nextPt.y - currPt.y);
        const bendCost = d !== 0 && d !== nextDir ? BEND_PENALTY : 0;
        const tentativeG = currG + dist + bendCost;
        if (tentativeG < (gScore.get(nextKey) ?? Infinity)) {
          cameFrom.set(nextKey, currKey);
          gScore.set(nextKey, tentativeG);
          const h = Math.abs(xs[gx] - nextPt.x) + Math.abs(ys[gy] - nextPt.y);
          fScore.set(nextKey, tentativeG + h);
          if (!inOpen.has(nextKey)) {
            openSet.push(nextKey);
            inOpen.add(nextKey);
          }
        }
      }
    }
    if (foundKey < 0) return null;
    const rev = [];
    let k = foundKey;
    while (k !== void 0) {
      const rem = k % strideD;
      const iy = Math.floor(rem / strideY);
      const ix = rem % strideY;
      rev.push({ x: xs[ix], y: ys[iy] });
      k = cameFrom.get(k);
    }
    rev.reverse();
    return rev;
  }
  function routeOrthogonal(fromBox, toBox, obstacles = [], opts = {}) {
    const fromRect = toRect(fromBox);
    const toRectBox = toRect(toBox);
    const radius = opts.radius ?? 10;
    const padding = opts.padding ?? 12;
    const stub = opts.stub ?? 18;
    const bendOffset = opts.bendOffset ?? 0;
    const fromSide = resolvePortSide(fromRect, toRectBox, opts.fromSide, false);
    const toSide = resolvePortSide(fromRect, toRectBox, opts.toSide, true);
    const pStart = portAnchor(fromRect, fromSide);
    const pEnd = portAnchor(toRectBox, toSide);
    const nStart = sideNormal(fromSide);
    const nEnd = sideNormal(toSide);
    const rawObstacles = obstacles.filter(
      (o) => o.w > 0 && o.h > 0 && !rectsNearlyEqual(o, fromRect) && !rectsNearlyEqual(o, toRectBox) && !pointInsideRect(pStart, o) && !pointInsideRect(pEnd, o)
    );
    const inflated = rawObstacles.map((o) => inflateRect(o, padding));
    const rawGap = Math.hypot(pEnd.x - pStart.x, pEnd.y - pStart.y);
    const effStub = Math.min(stub, Math.max(6, rawGap * 0.35));
    const sStart = {
      x: pStart.x + nStart.x * effStub,
      y: pStart.y + nStart.y * effStub
    };
    const sEnd = {
      x: pEnd.x + nEnd.x * effStub,
      y: pEnd.y + nEnd.y * effStub
    };
    const midX = (sStart.x + sEnd.x) * 0.5 + bendOffset;
    const midY = (sStart.y + sEnd.y) * 0.5 + bendOffset;
    const candidates = [];
    if (Math.abs(pStart.x - pEnd.x) < 1 && (fromSide === "bottom" || fromSide === "top")) {
      candidates.push([pStart, pEnd]);
    }
    if (Math.abs(pStart.y - pEnd.y) < 1 && (fromSide === "left" || fromSide === "right")) {
      candidates.push([pStart, pEnd]);
    }
    if (fromSide === "top" || fromSide === "bottom") {
      candidates.push([pStart, sStart, { x: sStart.x, y: midY }, { x: sEnd.x, y: midY }, sEnd, pEnd]);
      candidates.push([pStart, sStart, { x: sEnd.x, y: sStart.y }, sEnd, pEnd]);
      candidates.push([pStart, sStart, { x: sStart.x, y: sEnd.y }, sEnd, pEnd]);
      candidates.push([pStart, sStart, { x: midX, y: sStart.y }, { x: midX, y: sEnd.y }, sEnd, pEnd]);
    } else {
      candidates.push([pStart, sStart, { x: midX, y: sStart.y }, { x: midX, y: sEnd.y }, sEnd, pEnd]);
      candidates.push([pStart, sStart, { x: sStart.x, y: sEnd.y }, sEnd, pEnd]);
      candidates.push([pStart, sStart, { x: sEnd.x, y: sStart.y }, sEnd, pEnd]);
      candidates.push([pStart, sStart, { x: sStart.x, y: midY }, { x: sEnd.x, y: midY }, sEnd, pEnd]);
    }
    let bestPoints = null;
    let bestScore = Infinity;
    for (const cand of candidates) {
      const simplified = simplifyOrthogonalPoints(cand);
      if (pathHitsAnyRect(simplified, inflated)) continue;
      const score = polylineLength(simplified) + countBends(simplified) * 26;
      if (score < bestScore) {
        bestScore = score;
        bestPoints = simplified;
      }
    }
    if (!bestPoints) {
      const aStar = routeOrthogonalVisibilityAStar(
        sStart,
        sEnd,
        inflated,
        fromRect,
        toRectBox,
        Math.max(padding + 12, 24)
      );
      if (aStar && aStar.length >= 2) {
        const full = simplifyOrthogonalPoints([pStart, ...aStar, pEnd]);
        if (!pathHitsAnyRect(full, inflated)) {
          bestPoints = full;
        }
      }
    }
    if (!bestPoints) {
      let minX = Math.min(pStart.x, pEnd.x, fromRect.x, toRectBox.x);
      let maxX = Math.max(pStart.x, pEnd.x, fromRect.x + fromRect.w, toRectBox.x + toRectBox.w);
      let minY = Math.min(pStart.y, pEnd.y, fromRect.y, toRectBox.y);
      let maxY = Math.max(pStart.y, pEnd.y, fromRect.y + fromRect.h, toRectBox.y + toRectBox.h);
      for (const r of inflated) {
        minX = Math.min(minX, r.x);
        maxX = Math.max(maxX, r.x + r.w);
        minY = Math.min(minY, r.y);
        maxY = Math.max(maxY, r.y + r.h);
      }
      const padOut = Math.max(20, padding + 10);
      const detours = [
        [pStart, sStart, { x: sStart.x, y: minY - padOut }, { x: sEnd.x, y: minY - padOut }, sEnd, pEnd],
        [pStart, sStart, { x: sStart.x, y: maxY + padOut }, { x: sEnd.x, y: maxY + padOut }, sEnd, pEnd],
        [pStart, sStart, { x: minX - padOut, y: sStart.y }, { x: minX - padOut, y: sEnd.y }, sEnd, pEnd],
        [pStart, sStart, { x: maxX + padOut, y: sStart.y }, { x: maxX + padOut, y: sEnd.y }, sEnd, pEnd]
      ];
      for (const d of detours) {
        const sim = simplifyOrthogonalPoints(d);
        if (!pathHitsAnyRect(sim, inflated)) {
          const score = polylineLength(sim) + countBends(sim) * 26;
          if (score < bestScore) {
            bestScore = score;
            bestPoints = sim;
          }
        }
      }
    }
    if (!bestPoints) {
      bestPoints = simplifyOrthogonalPoints([
        pStart,
        sStart,
        { x: sStart.x, y: midY },
        { x: sEnd.x, y: midY },
        sEnd,
        pEnd
      ]);
    }
    const length = polylineLength(bestPoints);
    const mid = samplePolyline(bestPoints, 0.5);
    return {
      points: bestPoints,
      path: buildRoundedOrthogonalPath(bestPoints, radius),
      length,
      midpoint: { x: mid.x, y: mid.y },
      fromSide,
      toSide
    };
  }
  var SVG_NS = "http://www.w3.org/2000/svg";
  function normalizeAccentKey(raw) {
    if (raw === null || raw === void 0) return null;
    const s = String(raw).trim().toLowerCase();
    if (!s || s === "none" || s === "null" || s === "undefined" || s === "default") return null;
    if (s === "orange" || s === "cobalt" || s === "ember" || s === "teal" || s === "gold") return s;
    if (/^(?:blue|indigo|sky|navy|purple|violet|slate|gray|grey|steel|primary)$/.test(s)) return "cobalt";
    if (/^(?:teal|emerald|green|mint|cyan|lime|jade|success|ok)$/.test(s)) return "teal";
    if (/^(?:red|rose|crimson|pink|coral|maroon|danger|error|warn|alert)$/.test(s)) return "ember";
    if (/^(?:amber|yellow|ochre|brass|mustard|cream)$/.test(s)) return "gold";
    if (/^(?:tangerine|vermilion|rust|terracotta|peach|accent)$/.test(s)) return "orange";
    const hm = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
    if (hm) {
      const hex = hm[1].length === 3 ? hm[1][0] + hm[1][0] + hm[1][1] + hm[1][1] + hm[1][2] + hm[1][2] : hm[1];
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (b >= r && b >= g) return "cobalt";
      if (g >= r && g >= b) return "teal";
      if (r > 190 && g > 140 && b < 90) return "gold";
      if (r > 190 && g > 70 && b < 80) return "orange";
      return "ember";
    }
    return "cobalt";
  }
  function safeSvgAttrVal(k, v) {
    if (v === void 0 || v === null) return k === "stroke" || k === "fill" ? "#64748B" : null;
    if (typeof v === "number") {
      if (!Number.isFinite(v)) return null;
      return String(v);
    }
    const str = String(v);
    if (!str || str === "undefined" || str === "null" || str === "NaN") {
      return k === "stroke" || k === "fill" ? "#64748B" : null;
    }
    return str;
  }
  function svgEl(tag, attrs) {
    const el2 = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        const sv = safeSvgAttrVal(k, v);
        if (sv !== null) el2.setAttribute(k, sv);
      }
    }
    return el2;
  }
  function setAttrs(el2, attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      const sv = safeSvgAttrVal(k, v);
      if (sv !== null) el2.setAttribute(k, sv);
    }
  }
  function createEditorialStage(canvas, opts = {}) {
    const logicalSize = {
      width: opts.width ?? 1120,
      height: opts.height ?? 640
    };
    const grid = opts.grid ?? 16;
    let theme = opts.theme === "dark" ? "dark" : "light";
    const presets = {
      hero: { x: logicalSize.width * 0.5, y: logicalSize.height * 0.5, zoom: 1 },
      overview: { x: logicalSize.width * 0.5, y: logicalSize.height * 0.5, zoom: 1 },
      ...opts.cameraPresets ?? {}
    };
    const initialPresetName = opts.initialCamera ?? "overview";
    const initialPreset = presets[initialPresetName] ?? presets.hero ?? { x: logicalSize.width * 0.5, y: logicalSize.height * 0.5, zoom: 1 };
    let activePresetName = initialPresetName;
    let activePresetZoom = initialPreset.zoom;
    let camTarget = {
      x: initialPreset.x,
      y: initialPreset.y,
      zoom: initialPreset.zoom ?? 1
    };
    let camX = { value: camTarget.x, velocity: 0 };
    let camY = { value: camTarget.y, velocity: 0 };
    let camZoom = { value: camTarget.zoom, velocity: 0 };
    let viewport = {
      width: canvas.clientWidth || window.innerWidth || logicalSize.width,
      height: canvas.clientHeight || window.innerHeight || logicalSize.height
    };
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let focusSet = null;
    let accentOverrides = {};
    let revealSet = null;
    const zones = /* @__PURE__ */ new Map();
    const nodes = /* @__PURE__ */ new Map();
    const arrayRows = /* @__PURE__ */ new Map();
    const connectors = /* @__PURE__ */ new Map();
    const packets = /* @__PURE__ */ new Map();
    const strips = /* @__PURE__ */ new Map();
    const tracks = /* @__PURE__ */ new Map();
    const arcLinks = /* @__PURE__ */ new Map();
    const stageNodes = /* @__PURE__ */ new Map();
    const flowPipes = /* @__PURE__ */ new Map();
    const parent = canvas.parentElement ?? document.body;
    const existingSvg = parent.querySelector("svg.ec-svg");
    if (existingSvg) existingSvg.remove();
    const svg = svgEl("svg", {
      class: "ec-svg",
      "aria-hidden": "true"
    });
    svg.style.position = "absolute";
    svg.style.inset = "0";
    svg.style.width = "100%";
    svg.style.height = "100%";
    svg.style.pointerEvents = "none";
    svg.style.overflow = "hidden";
    svg.style.zIndex = "2";
    parent.appendChild(svg);
    const defs = svgEl("defs");
    svg.appendChild(defs);
    const shadowFilter = svgEl("filter", {
      id: "ec-card-shadow",
      x: "-16%",
      y: "-16%",
      width: "132%",
      height: "145%"
    });
    const feDropShadow = svgEl("feDropShadow", {
      dx: "0",
      dy: "4",
      stdDeviation: "6",
      "flood-color": "#121418",
      "flood-opacity": "0.08"
    });
    shadowFilter.appendChild(feDropShadow);
    defs.appendChild(shadowFilter);
    const tactileShadowFilter = svgEl("filter", {
      id: "ec-tactile-shadow",
      x: "-18%",
      y: "-18%",
      width: "136%",
      height: "152%"
    });
    const feTactileShadow = svgEl("feDropShadow", {
      dx: "0",
      dy: "2.4",
      stdDeviation: "2.8",
      "flood-color": "#141412",
      "flood-opacity": "0.10"
    });
    tactileShadowFilter.appendChild(feTactileShadow);
    defs.appendChild(tactileShadowFilter);
    const tactileLiftedFilter = svgEl("filter", {
      id: "ec-tactile-lifted-shadow",
      x: "-30%",
      y: "-25%",
      width: "160%",
      height: "185%"
    });
    const feTactileLifted = svgEl("feDropShadow", {
      dx: "0",
      dy: "13",
      stdDeviation: "9.5",
      "flood-color": "#101216",
      "flood-opacity": "0.22"
    });
    tactileLiftedFilter.appendChild(feTactileLifted);
    defs.appendChild(tactileLiftedFilter);
    const dotGlowFilter = svgEl("filter", {
      id: "ec-dot-glow",
      x: "-120%",
      y: "-120%",
      width: "340%",
      height: "340%"
    });
    const feDotBlur = svgEl("feGaussianBlur", { stdDeviation: "2.8", result: "blur" });
    const feDotMerge = svgEl("feMerge");
    feDotMerge.appendChild(svgEl("feMergeNode", { in: "blur" }));
    feDotMerge.appendChild(svgEl("feMergeNode", { in: "SourceGraphic" }));
    dotGlowFilter.appendChild(feDotBlur);
    dotGlowFilter.appendChild(feDotMerge);
    defs.appendChild(dotGlowFilter);
    const glowFilter = svgEl("filter", {
      id: "ec-packet-glow",
      x: "-80%",
      y: "-80%",
      width: "260%",
      height: "260%"
    });
    const feBlur = svgEl("feGaussianBlur", { stdDeviation: "4", result: "blur" });
    const feMerge = svgEl("feMerge");
    feMerge.appendChild(svgEl("feMergeNode", { in: "blur" }));
    feMerge.appendChild(svgEl("feMergeNode", { in: "SourceGraphic" }));
    glowFilter.appendChild(feBlur);
    glowFilter.appendChild(feMerge);
    defs.appendChild(glowFilter);
    const markerPaths = /* @__PURE__ */ new Map();
    const markerKeys = [
      "default",
      "orange",
      "cobalt",
      "ember",
      "teal",
      "gold"
    ];
    for (const key of markerKeys) {
      const mEnd = svgEl("marker", {
        id: `ec-arrow-${key}`,
        viewBox: "0 0 10 10",
        refX: "8.2",
        refY: "5",
        markerWidth: "6.5",
        markerHeight: "6.5",
        orient: "auto",
        markerUnits: "strokeWidth"
      });
      const pEnd = svgEl("path", { d: "M 1 1.5 L 8.5 5 L 1 8.5 z" });
      mEnd.appendChild(pEnd);
      defs.appendChild(mEnd);
      markerPaths.set(`end-${key}`, pEnd);
      const mStart = svgEl("marker", {
        id: `ec-arrow-start-${key}`,
        viewBox: "0 0 10 10",
        refX: "1.8",
        refY: "5",
        markerWidth: "6.5",
        markerHeight: "6.5",
        orient: "auto",
        markerUnits: "strokeWidth"
      });
      const pStart = svgEl("path", { d: "M 9 1.5 L 1.5 5 L 9 8.5 z" });
      mStart.appendChild(pStart);
      defs.appendChild(mStart);
      markerPaths.set(`start-${key}`, pStart);
    }
    const worldGroup = svgEl("g", { class: "ec-world" });
    const zonesLayer = svgEl("g", { class: "ec-zones" });
    const connectorsLayer = svgEl("g", { class: "ec-connectors" });
    const flowPipesLayer = svgEl("g", { class: "ec-flow-pipes" });
    const arraysLayer = svgEl("g", { class: "ec-arrays" });
    const stripsLayer = svgEl("g", { class: "ec-strips" });
    const tracksLayer = svgEl("g", { class: "ec-tracks" });
    const arcLinksLayer = svgEl("g", { class: "ec-arc-links" });
    const stageNodesLayer = svgEl("g", { class: "ec-stage-nodes" });
    const nodesLayer = svgEl("g", { class: "ec-nodes" });
    const packetsLayer = svgEl("g", { class: "ec-packets" });
    worldGroup.appendChild(zonesLayer);
    worldGroup.appendChild(connectorsLayer);
    worldGroup.appendChild(flowPipesLayer);
    worldGroup.appendChild(arraysLayer);
    worldGroup.appendChild(stripsLayer);
    worldGroup.appendChild(tracksLayer);
    worldGroup.appendChild(arcLinksLayer);
    worldGroup.appendChild(stageNodesLayer);
    worldGroup.appendChild(nodesLayer);
    worldGroup.appendChild(packetsLayer);
    svg.appendChild(worldGroup);
    function syncThemeDefs() {
      const pal = THEME_PALETTES[theme];
      setAttrs(feDropShadow, {
        "flood-color": pal.shadowColor,
        "flood-opacity": pal.shadowOpacity
      });
      setAttrs(feTactileShadow, {
        "flood-color": theme === "dark" ? "#000000" : "#141412",
        "flood-opacity": theme === "dark" ? "0.42" : "0.10"
      });
      setAttrs(feTactileLifted, {
        "flood-color": theme === "dark" ? "#000000" : "#101216",
        "flood-opacity": theme === "dark" ? "0.56" : "0.20"
      });
      for (const key of markerKeys) {
        const color = key === "default" ? pal.connectorStroke : pal.accents[key];
        markerPaths.get(`end-${key}`)?.setAttribute("fill", color);
        markerPaths.get(`start-${key}`)?.setAttribute("fill", color);
      }
    }
    syncThemeDefs();
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragCamStartX = 0;
    let dragCamStartY = 0;
    const onPointerDown = (e) => {
      if (e.button !== 0) return;
      isDragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragCamStartX = camX.value;
      dragCamStartY = camY.value;
      camTarget = { x: camX.value, y: camY.value, zoom: camZoom.value };
      camX.velocity = 0;
      camY.velocity = 0;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
      }
    };
    const onPointerMove = (e) => {
      if (!isDragging) return;
      const baseScale = Math.min(
        Math.max(1, viewport.width) / logicalSize.width,
        Math.max(1, viewport.height) / logicalSize.height
      );
      const scale = Math.max(1e-4, baseScale * camZoom.value);
      const dx = (e.clientX - dragStartX) / scale;
      const dy = (e.clientY - dragStartY) / scale;
      camTarget.x = dragCamStartX - dx;
      camTarget.y = dragCamStartY - dy;
      camX.value = camTarget.x;
      camY.value = camTarget.y;
      camX.velocity = 0;
      camY.velocity = 0;
    };
    const onPointerUp = (e) => {
      if (!isDragging) return;
      isDragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
      }
    };
    const onWheel = (e) => {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 14e-4);
      const nextZoom = Math.max(0.55, Math.min(2.4, camTarget.zoom * factor));
      const rect = canvas.getBoundingClientRect();
      const pointerPx = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const before = viewportToLogical(
        pointerPx,
        { x: camX.value, y: camY.value, zoom: camZoom.value },
        viewport,
        logicalSize
      );
      camTarget.zoom = nextZoom;
      const after = viewportToLogical(
        pointerPx,
        { x: camTarget.x, y: camTarget.y, zoom: nextZoom },
        viewport,
        logicalSize
      );
      camTarget.x += before.x - after.x;
      camTarget.y += before.y - after.y;
    };
    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    function isRevealed(id, group) {
      if (!revealSet) return true;
      return revealSet.has(id) || group != null && revealSet.has(group);
    }
    function isFocused(id, group) {
      if (!focusSet || focusSet.size === 0) return true;
      return focusSet.has(id) || group != null && focusSet.has(group);
    }
    function resolveAccent(id, group, fallback) {
      if (accentOverrides[id]) return normalizeAccentKey(accentOverrides[id]);
      if (group && accentOverrides[group]) return normalizeAccentKey(accentOverrides[group]);
      return normalizeAccentKey(fallback);
    }
    function upsertZone(id, spec) {
      const snappedX = snapToGrid(spec.x, grid);
      const snappedY = snapToGrid(spec.y, grid);
      const norm = { ...spec, x: snappedX, y: snappedY };
      let ent = zones.get(id);
      if (!ent) {
        const el2 = svgEl("g", { class: "ec-zone", "data-id": id });
        const bgRect = svgEl("rect", { rx: "14", ry: "14", "stroke-dasharray": "5 5" });
        const titleText = svgEl("text", {
          x: "16",
          y: "22",
          "font-family": "var(--mono, ui-monospace, monospace)",
          "font-size": "10.5",
          "font-weight": "600",
          "letter-spacing": "0.08em"
        });
        const subtitleText = svgEl("text", {
          x: "16",
          y: "22",
          "text-anchor": "end",
          "font-family": "var(--sans, ui-sans-serif, system-ui, sans-serif)",
          "font-size": "11",
          "font-weight": "500"
        });
        el2.appendChild(bgRect);
        el2.appendChild(titleText);
        el2.appendChild(subtitleText);
        zonesLayer.appendChild(el2);
        const initVis = norm.visible !== false && isRevealed(id, norm.group);
        ent = {
          id,
          spec: norm,
          x: { value: snappedX, velocity: 0 },
          y: { value: snappedY, velocity: 0 },
          opacity: { value: initVis ? 1 : 0, velocity: 0 },
          scale: { value: initVis ? 1 : 0.94, velocity: 0 },
          el: el2,
          bgRect,
          titleText,
          subtitleText
        };
        zones.set(id, ent);
      } else {
        ent.spec = norm;
      }
    }
    function upsertNode(id, spec) {
      const snappedX = snapToGrid(spec.x, grid);
      const snappedY = snapToGrid(spec.y, grid);
      const norm = { ...spec, x: snappedX, y: snappedY };
      let ent = nodes.get(id);
      if (!ent) {
        const el2 = svgEl("g", { class: "ec-node", "data-id": id });
        const haloRect = svgEl("rect", { rx: "14", ry: "14", fill: "none" });
        const cardRect = svgEl("rect", {
          rx: "11",
          ry: "11",
          filter: "url(#ec-card-shadow)"
        });
        const accentBar = svgEl("rect", { rx: "2", ry: "2" });
        const titleText = svgEl("text", {
          "font-family": "var(--sans, ui-sans-serif, system-ui, sans-serif)",
          "font-size": "14",
          "font-weight": "650",
          "letter-spacing": "-0.015em"
        });
        const subtitleText = svgEl("text", {
          "font-family": "var(--mono, ui-monospace, monospace)",
          "font-size": "11",
          "font-weight": "500"
        });
        const valuePillBg = svgEl("rect", { rx: "6", ry: "6" });
        const valueText = svgEl("text", {
          "font-family": "var(--mono, ui-monospace, monospace)",
          "font-size": "12",
          "font-weight": "600",
          "text-anchor": "middle"
        });
        const badgeBg = svgEl("rect", { rx: "999", ry: "999" });
        const badgeText = svgEl("text", {
          "font-family": "var(--mono, ui-monospace, monospace)",
          "font-size": "9.5",
          "font-weight": "600",
          "letter-spacing": "0.06em",
          "text-anchor": "middle"
        });
        el2.appendChild(haloRect);
        el2.appendChild(cardRect);
        el2.appendChild(accentBar);
        el2.appendChild(titleText);
        el2.appendChild(subtitleText);
        el2.appendChild(valuePillBg);
        el2.appendChild(valueText);
        el2.appendChild(badgeBg);
        el2.appendChild(badgeText);
        nodesLayer.appendChild(el2);
        const initVis = norm.visible !== false && isRevealed(id, norm.group);
        ent = {
          id,
          spec: norm,
          x: { value: snappedX, velocity: 0 },
          y: { value: snappedY, velocity: 0 },
          opacity: { value: initVis ? 1 : 0, velocity: 0 },
          scale: { value: initVis ? 1 : 0.92, velocity: 0 },
          el: el2,
          haloRect,
          cardRect,
          accentBar,
          titleText,
          subtitleText,
          valuePillBg,
          valueText,
          badgeBg,
          badgeText
        };
        nodes.set(id, ent);
      } else {
        ent.spec = norm;
      }
    }
    function upsertArrayRow(id, spec) {
      const snappedX = snapToGrid(spec.x, grid);
      const snappedY = snapToGrid(spec.y, grid);
      const norm = { ...spec, x: snappedX, y: snappedY };
      let ent = arrayRows.get(id);
      if (!ent) {
        const el2 = svgEl("g", { class: "ec-array", "data-id": id });
        const labelText = svgEl("text", {
          "font-family": "var(--mono, ui-monospace, monospace)",
          "font-size": "10.5",
          "font-weight": "600",
          "letter-spacing": "0.06em"
        });
        const subtitleText = svgEl("text", {
          "font-family": "var(--sans, ui-sans-serif, system-ui, sans-serif)",
          "font-size": "11",
          "font-weight": "500",
          "text-anchor": "end"
        });
        const frameRect = svgEl("rect", {
          rx: "10",
          ry: "10",
          filter: "url(#ec-card-shadow)"
        });
        const cellsLayer = svgEl("g", { class: "ec-array-cells" });
        el2.appendChild(labelText);
        el2.appendChild(subtitleText);
        el2.appendChild(frameRect);
        el2.appendChild(cellsLayer);
        arraysLayer.appendChild(el2);
        const initVis = norm.visible !== false && isRevealed(id, norm.group);
        ent = {
          id,
          spec: norm,
          x: { value: snappedX, velocity: 0 },
          y: { value: snappedY, velocity: 0 },
          opacity: { value: initVis ? 1 : 0, velocity: 0 },
          scale: { value: initVis ? 1 : 0.92, velocity: 0 },
          el: el2,
          labelText,
          subtitleText,
          frameRect,
          cellsLayer,
          cellDoms: /* @__PURE__ */ new Map(),
          cellRects: /* @__PURE__ */ new Map()
        };
        arrayRows.set(id, ent);
      } else {
        ent.spec = norm;
      }
    }
    function upsertConnector(id, spec) {
      let ent = connectors.get(id);
      if (!ent) {
        const el2 = svgEl("g", { class: "ec-connector", "data-id": id });
        const haloPath = svgEl("path", {
          fill: "none",
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        });
        const strokePath = svgEl("path", {
          fill: "none",
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        });
        const pillGroup = svgEl("g", { class: "ec-connector-pill" });
        const pillRect = svgEl("rect", { rx: "999", ry: "999" });
        const pillText = svgEl("text", {
          "font-family": "var(--mono, ui-monospace, monospace)",
          "font-size": "10",
          "font-weight": "600",
          "text-anchor": "middle",
          "dominant-baseline": "central"
        });
        pillGroup.appendChild(pillRect);
        pillGroup.appendChild(pillText);
        el2.appendChild(haloPath);
        el2.appendChild(strokePath);
        el2.appendChild(pillGroup);
        connectorsLayer.appendChild(el2);
        const initVis = spec.visible !== false && isRevealed(id, spec.group);
        ent = {
          id,
          spec,
          opacity: { value: initVis ? 1 : 0, velocity: 0 },
          points: [],
          midpoint: { x: 0, y: 0 },
          el: el2,
          haloPath,
          strokePath,
          pillGroup,
          pillRect,
          pillText
        };
        connectors.set(id, ent);
      } else {
        ent.spec = spec;
      }
    }
    function upsertPacket(id, spec) {
      let ent = packets.get(id);
      const pClamped = Math.max(0, Math.min(1, spec.progress));
      if (!ent) {
        const el2 = svgEl("g", { class: "ec-packet", "data-id": id });
        const glowCircle = svgEl("circle", { r: "11", filter: "url(#ec-packet-glow)" });
        const coreCircle = svgEl("circle", { r: "5.2" });
        const labelBg = svgEl("rect", { rx: "999", ry: "999" });
        const labelText = svgEl("text", {
          "font-family": "var(--mono, ui-monospace, monospace)",
          "font-size": "9.5",
          "font-weight": "600",
          "text-anchor": "middle",
          "dominant-baseline": "central"
        });
        el2.appendChild(glowCircle);
        el2.appendChild(coreCircle);
        el2.appendChild(labelBg);
        el2.appendChild(labelText);
        packetsLayer.appendChild(el2);
        const initVis = spec.visible !== false && isRevealed(id, spec.group);
        ent = {
          id,
          spec: { ...spec, progress: pClamped },
          progress: { value: pClamped, velocity: 0 },
          opacity: { value: initVis ? 1 : 0, velocity: 0 },
          pos: { x: 0, y: 0 },
          trails: [],
          el: el2,
          glowCircle,
          coreCircle,
          labelBg,
          labelText
        };
        packets.set(id, ent);
      } else {
        if (pClamped + 0.4 < ent.progress.value) {
          ent.progress = { value: pClamped, velocity: 0 };
          ent.trails.length = 0;
        }
        ent.spec = { ...spec, progress: pClamped };
      }
    }
    function strip(id, spec) {
      const safeX = Number.isFinite(spec.x) ? spec.x : 0;
      const safeY = Number.isFinite(spec.y) ? spec.y : 0;
      const norm = { ...spec, x: safeX, y: safeY };
      let ent = strips.get(id);
      if (!ent) {
        const el2 = svgEl("g", { class: "ec-strip", "data-id": id });
        const eyebrowText = svgEl("text", {
          "font-family": "var(--mono, ui-monospace, monospace)",
          "font-size": "10.5",
          "font-weight": "600",
          "letter-spacing": "0.14em"
        });
        const plateRect = svgEl("rect", { rx: "12", ry: "12" });
        const itemsLayer = svgEl("g", { class: "ec-strip-items" });
        el2.appendChild(eyebrowText);
        el2.appendChild(plateRect);
        el2.appendChild(itemsLayer);
        stripsLayer.appendChild(el2);
        const initVis = norm.visible !== false && isRevealed(id, norm.group);
        ent = {
          id,
          spec: norm,
          x: { value: safeX, velocity: 0 },
          y: { value: safeY, velocity: 0 },
          opacity: { value: initVis ? 1 : 0, velocity: 0 },
          scale: { value: initVis ? 1 : 0.96, velocity: 0 },
          el: el2,
          eyebrowText,
          plateRect,
          itemsLayer,
          itemDoms: /* @__PURE__ */ new Map(),
          anchors: /* @__PURE__ */ new Map(),
          itemRects: /* @__PURE__ */ new Map()
        };
        strips.set(id, ent);
      } else {
        ent.spec = norm;
      }
    }
    function track(id, spec) {
      const safeX = Number.isFinite(spec.x) ? spec.x : 0;
      const safeY = Number.isFinite(spec.y) ? spec.y : 0;
      const norm = { ...spec, x: safeX, y: safeY };
      let ent = tracks.get(id);
      if (!ent) {
        const el2 = svgEl("g", { class: "ec-track", "data-id": id });
        const eyebrowText = svgEl("text", {
          "font-family": "var(--mono, ui-monospace, monospace)",
          "font-size": "10.5",
          "font-weight": "600",
          "letter-spacing": "0.14em"
        });
        const platePath = svgEl("path");
        const evictLine = svgEl("line", { "stroke-dasharray": "3 4" });
        const leftTickText = svgEl("text", {
          "font-family": "var(--mono, ui-monospace, monospace)",
          "font-size": "10",
          "font-weight": "500",
          "letter-spacing": "0.08em",
          "text-anchor": "end",
          "dominant-baseline": "central"
        });
        const rightTickText = svgEl("text", {
          "font-family": "var(--mono, ui-monospace, monospace)",
          "font-size": "10",
          "font-weight": "500",
          "letter-spacing": "0.08em"
        });
        const evictTickText = svgEl("text", {
          "font-family": "var(--mono, ui-monospace, monospace)",
          "font-size": "10",
          "font-weight": "500",
          "letter-spacing": "0.06em"
        });
        const slotsLayer = svgEl("g", { class: "ec-track-slots" });
        const linksLayer = svgEl("g", { class: "ec-track-links" });
        const tilesLayer = svgEl("g", { class: "ec-track-tiles" });
        el2.appendChild(eyebrowText);
        el2.appendChild(platePath);
        el2.appendChild(evictLine);
        el2.appendChild(leftTickText);
        el2.appendChild(rightTickText);
        el2.appendChild(evictTickText);
        el2.appendChild(slotsLayer);
        el2.appendChild(linksLayer);
        el2.appendChild(tilesLayer);
        tracksLayer.appendChild(el2);
        const initVis = norm.visible !== false && isRevealed(id, norm.group);
        ent = {
          id,
          spec: norm,
          x: { value: safeX, velocity: 0 },
          y: { value: safeY, velocity: 0 },
          opacity: { value: initVis ? 1 : 0, velocity: 0 },
          scale: { value: initVis ? 1 : 0.96, velocity: 0 },
          el: el2,
          eyebrowText,
          platePath,
          evictLine,
          leftTickText,
          rightTickText,
          evictTickText,
          slotsLayer,
          linksLayer,
          tilesLayer,
          slotDoms: [],
          linkPaths: [],
          tileDoms: /* @__PURE__ */ new Map(),
          anchors: /* @__PURE__ */ new Map(),
          tileRects: /* @__PURE__ */ new Map()
        };
        tracks.set(id, ent);
      } else {
        ent.spec = norm;
      }
    }
    function arcLink(id, spec) {
      let ent = arcLinks.get(id);
      if (!ent) {
        const el2 = svgEl("g", { class: "ec-arc-link", "data-id": id });
        const glowPath = svgEl("path", { fill: "none", "stroke-linecap": "round" });
        const strokePath = svgEl("path", { fill: "none", "stroke-linecap": "round" });
        const startRing = svgEl("circle", { r: "3.2" });
        const endRing = svgEl("circle", { r: "3.2" });
        const pulseHalo = svgEl("circle", { r: "7.5", filter: "url(#ec-dot-glow)" });
        const pulseCore = svgEl("circle", { r: "3.6" });
        el2.appendChild(glowPath);
        el2.appendChild(strokePath);
        el2.appendChild(startRing);
        el2.appendChild(endRing);
        el2.appendChild(pulseHalo);
        el2.appendChild(pulseCore);
        arcLinksLayer.appendChild(el2);
        const initVis = spec.visible !== false && isRevealed(id, spec.group);
        ent = {
          id,
          spec,
          opacity: { value: initVis ? 1 : 0, velocity: 0 },
          pulsePhase: 0,
          midpoint: { x: 0, y: 0 },
          el: el2,
          glowPath,
          strokePath,
          startRing,
          endRing,
          pulseHalo,
          pulseCore
        };
        arcLinks.set(id, ent);
      } else {
        if (spec.active && !ent.spec.active) {
          ent.pulsePhase = 0;
        }
        ent.spec = spec;
      }
    }
    function stageNode(id, spec) {
      const safeX = Number.isFinite(spec.x) ? spec.x : 0;
      const safeY = Number.isFinite(spec.y) ? spec.y : 0;
      const norm = { ...spec, x: safeX, y: safeY };
      let ent = stageNodes.get(id);
      if (!ent) {
        const el2 = svgEl("g", { class: "ec-stage-node", "data-id": id });
        const tileRect = svgEl("rect", { rx: "9", ry: "9", filter: "url(#ec-tactile-shadow)" });
        const tileHighlight = svgEl("line", { "stroke-linecap": "round" });
        const circleShape = svgEl("circle", { filter: "url(#ec-tactile-shadow)" });
        const valueText = svgEl("text", {
          "font-family": "var(--sans, ui-sans-serif, system-ui, sans-serif)",
          "font-size": "18",
          "font-weight": "700",
          "text-anchor": "middle",
          "dominant-baseline": "central"
        });
        const subText = svgEl("text", {
          "font-family": "var(--mono, ui-monospace, monospace)",
          "font-size": "11",
          "font-weight": "500",
          "text-anchor": "middle",
          "dominant-baseline": "central"
        });
        el2.appendChild(tileRect);
        el2.appendChild(tileHighlight);
        el2.appendChild(circleShape);
        el2.appendChild(valueText);
        el2.appendChild(subText);
        stageNodesLayer.appendChild(el2);
        const initVis = norm.visible !== false && isRevealed(id, norm.group);
        ent = {
          id,
          spec: norm,
          x: { value: safeX, velocity: 0 },
          y: { value: safeY, velocity: 0 },
          opacity: { value: initVis ? 1 : 0, velocity: 0 },
          scale: { value: initVis ? 1 : 0.94, velocity: 0 },
          el: el2,
          tileRect,
          tileHighlight,
          circleShape,
          valueText,
          subText
        };
        stageNodes.set(id, ent);
      } else {
        ent.spec = norm;
      }
    }
    function flowPipe(id, spec) {
      let ent = flowPipes.get(id);
      if (!ent) {
        const el2 = svgEl("g", { class: "ec-flow-pipe", "data-id": id });
        const trackPath = svgEl("path", { fill: "none", "stroke-linecap": "round" });
        const strokePath = svgEl("path", { fill: "none", "stroke-linecap": "round" });
        const arrowPath = svgEl("path", {
          fill: "none",
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        });
        const beads = [
          svgEl("circle", { r: "3.2", filter: "url(#ec-dot-glow)" }),
          svgEl("circle", { r: "3.2", filter: "url(#ec-dot-glow)" }),
          svgEl("circle", { r: "3.2", filter: "url(#ec-dot-glow)" })
        ];
        const labelText = svgEl("text", {
          "font-family": "var(--mono, ui-monospace, monospace)",
          "font-size": "10",
          "font-weight": "500",
          "letter-spacing": "0.06em",
          "text-anchor": "middle"
        });
        el2.appendChild(trackPath);
        el2.appendChild(strokePath);
        el2.appendChild(arrowPath);
        for (const b of beads) el2.appendChild(b);
        el2.appendChild(labelText);
        flowPipesLayer.appendChild(el2);
        const initVis = spec.visible !== false && isRevealed(id, spec.group);
        ent = {
          id,
          spec,
          opacity: { value: initVis ? 1 : 0, velocity: 0 },
          phase: 0,
          midpoint: { x: 0, y: 0 },
          el: el2,
          trackPath,
          strokePath,
          arrowPath,
          beads,
          labelText
        };
        flowPipes.set(id, ent);
      } else {
        ent.spec = spec;
      }
    }
    function removeMissing(activeIds) {
      const keep = activeIds instanceof Set ? activeIds : new Set(activeIds);
      for (const [id, ent] of zones) {
        if (!keep.has(id)) ent.spec = { ...ent.spec, visible: false };
      }
      for (const [id, ent] of nodes) {
        if (!keep.has(id)) ent.spec = { ...ent.spec, visible: false };
      }
      for (const [id, ent] of arrayRows) {
        if (!keep.has(id)) ent.spec = { ...ent.spec, visible: false };
      }
      for (const [id, ent] of connectors) {
        if (!keep.has(id)) ent.spec = { ...ent.spec, visible: false };
      }
      for (const [id, ent] of packets) {
        if (!keep.has(id)) ent.spec = { ...ent.spec, visible: false };
      }
      for (const [id, ent] of strips) {
        if (!keep.has(id)) ent.spec = { ...ent.spec, visible: false };
      }
      for (const [id, ent] of tracks) {
        if (!keep.has(id)) ent.spec = { ...ent.spec, visible: false };
      }
      for (const [id, ent] of arcLinks) {
        if (!keep.has(id)) ent.spec = { ...ent.spec, visible: false };
      }
      for (const [id, ent] of stageNodes) {
        if (!keep.has(id)) ent.spec = { ...ent.spec, visible: false };
      }
      for (const [id, ent] of flowPipes) {
        if (!keep.has(id)) ent.spec = { ...ent.spec, visible: false };
      }
    }
    function resolveTactileAnchor(ref) {
      for (const st of strips.values()) {
        const hit = st.anchors.get(ref);
        if (hit) return { pt: hit, visible: st.opacity.value >= 0.08 };
      }
      for (const tr of tracks.values()) {
        const hit = tr.anchors.get(ref);
        if (hit) return { pt: hit, visible: tr.opacity.value >= 0.08 };
      }
      for (const sn of stageNodes.values()) {
        const shape = sn.spec.shape ?? "tile";
        const w = shape === "circle" ? (sn.spec.r ?? 32) * 2 : sn.spec.w ?? 96;
        const h = shape === "circle" ? (sn.spec.r ?? 32) * 2 : sn.spec.h ?? 64;
        const cx = sn.x.value + w * 0.5;
        const cy = sn.y.value + h * 0.5;
        if (ref === sn.id) return { pt: { x: cx, y: cy }, visible: sn.opacity.value >= 0.08 };
        if (ref === `${sn.id}_top`) return { pt: { x: cx, y: sn.y.value - 2 }, visible: sn.opacity.value >= 0.08 };
        if (ref === `${sn.id}_bottom`) return { pt: { x: cx, y: sn.y.value + h + 4 }, visible: sn.opacity.value >= 0.08 };
      }
      const fp = flowPipes.get(ref);
      if (fp) return { pt: fp.midpoint, visible: fp.opacity.value >= 0.08 };
      const al = arcLinks.get(ref);
      if (al) return { pt: al.midpoint, visible: al.opacity.value >= 0.08 };
      return null;
    }
    function resolveArcEndpoint(ref, preferSuffix) {
      if (Array.isArray(ref)) {
        return { x: Number(ref[0]) || 0, y: Number(ref[1]) || 0 };
      }
      const preferred = resolveTactileAnchor(`${ref}${preferSuffix}`);
      if (preferred) return preferred.pt;
      const exact = resolveTactileAnchor(ref);
      if (exact) return exact.pt;
      const rectOrPt = resolveEntityRect(ref);
      if (!rectOrPt) return null;
      if ("w" in rectOrPt) {
        return preferSuffix === "_bottom" ? { x: rectOrPt.x + rectOrPt.w * 0.5, y: rectOrPt.y + rectOrPt.h } : { x: rectOrPt.x + rectOrPt.w * 0.5, y: rectOrPt.y };
      }
      return rectOrPt;
    }
    function resolveEntityRect(ref) {
      if (Array.isArray(ref)) {
        return { x: Number(ref[0]) || 0, y: Number(ref[1]) || 0 };
      }
      const node = nodes.get(ref);
      if (node) {
        return { x: node.x.value, y: node.y.value, w: node.spec.w, h: node.spec.h };
      }
      for (const st of strips.values()) {
        const r = st.itemRects.get(ref);
        if (r) return r;
      }
      for (const tr of tracks.values()) {
        const r = tr.tileRects.get(ref);
        if (r) return r;
      }
      const sn = stageNodes.get(ref);
      if (sn) {
        const shape = sn.spec.shape ?? "tile";
        const w = shape === "circle" ? (sn.spec.r ?? 32) * 2 : sn.spec.w ?? 96;
        const h = shape === "circle" ? (sn.spec.r ?? 32) * 2 : sn.spec.h ?? 64;
        return { x: sn.x.value, y: sn.y.value, w, h };
      }
      for (const arr2 of arrayRows.values()) {
        const direct = arr2.cellRects.get(ref);
        if (direct) return direct;
        if (ref.startsWith(`${arr2.id}:`)) {
          const sub = arr2.cellRects.get(ref.slice(arr2.id.length + 1));
          if (sub) return sub;
        }
      }
      const arr = arrayRows.get(ref);
      if (arr) {
        const gap = arr.spec.gap ?? 0;
        const count = Math.max(1, arr.spec.cells.length);
        const totalW = count * arr.spec.cellW + Math.max(0, count - 1) * gap;
        return { x: arr.x.value, y: arr.y.value, w: totalW, h: arr.spec.cellH };
      }
      const zone = zones.get(ref);
      if (zone) {
        return { x: zone.x.value, y: zone.y.value, w: zone.spec.w, h: zone.spec.h };
      }
      const conn = connectors.get(ref);
      if (conn) {
        return { x: conn.midpoint.x, y: conn.midpoint.y };
      }
      const tactile = resolveTactileAnchor(ref);
      if (tactile) return tactile.pt;
      return null;
    }
    function setFocus(ids, overrides) {
      focusSet = ids && ids.length > 0 ? new Set(ids) : null;
      accentOverrides = overrides ? { ...overrides } : {};
    }
    function setReveal(ids) {
      revealSet = ids ? new Set(ids) : null;
    }
    function setCamera(preset, zoom) {
      if (typeof preset === "string") {
        if (!(preset in presets)) {
          console.error(`[engine-c] Unknown camera preset "${preset}"`);
        }
        const p = presets[preset] ?? presets.overview ?? presets.hero;
        if (!p) return;
        activePresetName = preset in presets ? preset : activePresetName;
        activePresetZoom = zoom ?? p.zoom ?? 1;
        camTarget = { x: p.x, y: p.y, zoom: activePresetZoom };
      } else if (preset && typeof preset === "object") {
        camTarget = {
          x: Number.isFinite(preset.x) ? preset.x : logicalSize.width * 0.5,
          y: Number.isFinite(preset.y) ? preset.y : logicalSize.height * 0.5,
          zoom: zoom ?? preset.zoom ?? 1
        };
      }
    }
    function resetCamera() {
      setCamera(activePresetName, activePresetZoom);
    }
    function setTheme(nextTheme) {
      theme = nextTheme === "dark" ? "dark" : "light";
      syncThemeDefs();
    }
    function resize() {
      const w = canvas.clientWidth || window.innerWidth || logicalSize.width;
      const h = canvas.clientHeight || window.innerHeight || logicalSize.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewport = { width: Math.max(1, w), height: Math.max(1, h) };
      const targetW = Math.round(viewport.width * dpr);
      const targetH = Math.round(viewport.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    }
    function projectAnchor(id) {
      const cam = { x: camX.value, y: camY.value, zoom: camZoom.value };
      const tactile = resolveTactileAnchor(id);
      if (tactile) {
        if (!tactile.visible) {
          return { x: -9999, y: -9999, scale: 1, visible: false };
        }
        return logicalToViewport(tactile.pt, cam, viewport, logicalSize);
      }
      const node = nodes.get(id);
      if (node) {
        if (node.opacity.value < 0.08) {
          return { x: -9999, y: -9999, scale: 1, visible: false };
        }
        const ox = node.spec.anchorOffset?.x ?? node.spec.w * 0.5;
        const oy = node.spec.anchorOffset?.y ?? node.spec.h * 0.5;
        return logicalToViewport(
          { x: node.x.value + ox, y: node.y.value + oy },
          cam,
          viewport,
          logicalSize
        );
      }
      const rectOrPt = resolveEntityRect(id);
      if (!rectOrPt) return { x: -9999, y: -9999, scale: 1, visible: false };
      const arr = arrayRows.get(id);
      if (arr && arr.opacity.value < 0.08) {
        return { x: -9999, y: -9999, scale: 1, visible: false };
      }
      const zone = zones.get(id);
      if (zone && zone.opacity.value < 0.08) {
        return { x: -9999, y: -9999, scale: 1, visible: false };
      }
      const pt = "w" in rectOrPt ? { x: rectOrPt.x + rectOrPt.w * 0.5, y: rectOrPt.y + rectOrPt.h * 0.5 } : rectOrPt;
      return logicalToViewport(pt, cam, viewport, logicalSize);
    }
    function getRegisteredIds() {
      const ids = /* @__PURE__ */ new Set();
      const addGroup = (group) => {
        if (group) ids.add(group);
      };
      for (const st of strips.values()) {
        ids.add(st.id);
        ids.add(`${st.id}_top`);
        ids.add(`${st.id}_bottom`);
        addGroup(st.spec.group);
        for (const item of st.spec.items) {
          ids.add(item.id);
          ids.add(`${item.id}_top`);
          ids.add(`${item.id}_bottom`);
        }
        for (const key of st.anchors.keys()) ids.add(key);
      }
      for (const tr of tracks.values()) {
        ids.add(tr.id);
        ids.add(`${tr.id}_top`);
        ids.add(`${tr.id}_bottom`);
        ids.add(`${tr.id}_evict`);
        addGroup(tr.spec.group);
        for (let i = 0; i < tr.spec.slots; i++) {
          ids.add(`${tr.id}_slot_${i}`);
        }
        for (const tile of tr.spec.tiles) {
          ids.add(tile.id);
          ids.add(`${tile.id}_top`);
          ids.add(`${tile.id}_bottom`);
        }
        for (const tile of tr.spec.evictedTiles ?? []) {
          ids.add(tile.id);
          ids.add(`${tile.id}_top`);
          ids.add(`${tile.id}_bottom`);
        }
        for (const key of tr.anchors.keys()) ids.add(key);
      }
      for (const al of arcLinks.values()) {
        ids.add(al.id);
        addGroup(al.spec.group);
      }
      for (const sn of stageNodes.values()) {
        ids.add(sn.id);
        ids.add(`${sn.id}_top`);
        ids.add(`${sn.id}_bottom`);
        addGroup(sn.spec.group);
      }
      for (const fp of flowPipes.values()) {
        ids.add(fp.id);
        addGroup(fp.spec.group);
      }
      for (const z of zones.values()) {
        ids.add(z.id);
        addGroup(z.spec.group);
      }
      for (const n of nodes.values()) {
        ids.add(n.id);
        addGroup(n.spec.group);
      }
      for (const arr of arrayRows.values()) {
        ids.add(arr.id);
        addGroup(arr.spec.group);
        for (const cell of arr.spec.cells) {
          ids.add(cell.id);
          ids.add(`${arr.id}:${cell.id}`);
        }
      }
      for (const c of connectors.values()) {
        ids.add(c.id);
        addGroup(c.spec.group);
      }
      for (const p of packets.values()) {
        ids.add(p.id);
        addGroup(p.spec.group);
      }
      return Array.from(ids);
    }
    function getCameraPresets() {
      return Object.keys(presets);
    }
    const ctx2d = canvas.getContext("2d");
    function drawCanvasBackdrop(cam, scale) {
      if (!ctx2d) return;
      const pal = THEME_PALETTES[theme];
      const vw = viewport.width;
      const vh = viewport.height;
      ctx2d.save();
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      const grad = ctx2d.createRadialGradient(
        vw * 0.5,
        vh * 0.45,
        Math.min(vw, vh) * 0.05,
        vw * 0.5,
        vh * 0.45,
        Math.max(vw, vh) * 0.72
      );
      grad.addColorStop(0, pal.bgInner);
      grad.addColorStop(0.6, pal.bg);
      grad.addColorStop(1, pal.bgOuter);
      ctx2d.fillStyle = grad;
      ctx2d.fillRect(0, 0, vw, vh);
      const dotStep = 24;
      const topLeft = viewportToLogical({ x: 0, y: 0 }, cam, viewport, logicalSize);
      const botRight = viewportToLogical({ x: vw, y: vh }, cam, viewport, logicalSize);
      const startX = Math.floor(topLeft.x / dotStep) * dotStep;
      const endX = Math.ceil(botRight.x / dotStep) * dotStep;
      const startY = Math.floor(topLeft.y / dotStep) * dotStep;
      const endY = Math.ceil(botRight.y / dotStep) * dotStep;
      const dotR = Math.max(0.75, Math.min(1.5, 1.05 * scale));
      const majorR = Math.max(1.1, Math.min(2.1, 1.45 * scale));
      const majorEvery = dotStep * 4;
      ctx2d.fillStyle = pal.dot;
      ctx2d.beginPath();
      for (let lx = startX; lx <= endX; lx += dotStep) {
        const isMajorX = Math.abs(lx % majorEvery) < 1e-3;
        const sx = vw * 0.5 + (lx - cam.x) * scale;
        for (let ly = startY; ly <= endY; ly += dotStep) {
          if (isMajorX && Math.abs(ly % majorEvery) < 1e-3) continue;
          const sy = vh * 0.5 + (ly - cam.y) * scale;
          ctx2d.moveTo(sx + dotR, sy);
          ctx2d.arc(sx, sy, dotR, 0, Math.PI * 2);
        }
      }
      ctx2d.fill();
      ctx2d.fillStyle = pal.dotMajor;
      ctx2d.beginPath();
      for (let lx = startX; lx <= endX; lx += dotStep) {
        if (Math.abs(lx % majorEvery) >= 1e-3) continue;
        const sx = vw * 0.5 + (lx - cam.x) * scale;
        for (let ly = startY; ly <= endY; ly += dotStep) {
          if (Math.abs(ly % majorEvery) >= 1e-3) continue;
          const sy = vh * 0.5 + (ly - cam.y) * scale;
          ctx2d.moveTo(sx + majorR, sy);
          ctx2d.arc(sx, sy, majorR, 0, Math.PI * 2);
        }
      }
      ctx2d.fill();
      for (const pkt of packets.values()) {
        if (pkt.opacity.value < 0.05 || pkt.trails.length === 0) continue;
        for (const tr of pkt.trails) {
          const life = Math.max(0, 1 - tr.age / 0.42);
          if (life <= 0) continue;
          const px = vw * 0.5 + (tr.x - cam.x) * scale;
          const py = vh * 0.5 + (tr.y - cam.y) * scale;
          ctx2d.globalAlpha = life * life * 0.28 * pkt.opacity.value;
          ctx2d.fillStyle = pal.accents[tr.accent];
          ctx2d.beginPath();
          ctx2d.arc(px, py, Math.max(2, (3.2 + life * 3.8) * scale), 0, Math.PI * 2);
          ctx2d.fill();
        }
      }
      ctx2d.restore();
    }
    function render(dt = 0.016) {
      const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0.016;
      const pal = THEME_PALETTES[theme];
      if (!isDragging) {
        camX = stepSpring(camX, camTarget.x, safeDt, 145);
        camY = stepSpring(camY, camTarget.y, safeDt, 145);
      }
      camZoom = stepSpring(camZoom, camTarget.zoom, safeDt, 145);
      const cam = { x: camX.value, y: camY.value, zoom: camZoom.value };
      const baseScale = Math.min(
        Math.max(1, viewport.width) / logicalSize.width,
        Math.max(1, viewport.height) / logicalSize.height
      );
      const scale = baseScale * cam.zoom;
      const tx = viewport.width * 0.5 - cam.x * scale;
      const ty = viewport.height * 0.5 - cam.y * scale;
      worldGroup.setAttribute(
        "transform",
        `translate(${tx.toFixed(2)}, ${ty.toFixed(2)}) scale(${scale.toFixed(5)})`
      );
      for (const ent of zones.values()) {
        const revealed = ent.spec.visible !== false && isRevealed(ent.id, ent.spec.group);
        const focused = isFocused(ent.id, ent.spec.group);
        const targetOp = revealed ? focused ? 1 : 0.34 : 0;
        const targetScale = revealed ? 1 : 0.94;
        ent.x = stepSpring(ent.x, ent.spec.x, safeDt, 200);
        ent.y = stepSpring(ent.y, ent.spec.y, safeDt, 200);
        ent.opacity = stepSpring(ent.opacity, targetOp, safeDt, 190);
        ent.scale = stepSpring(ent.scale, targetScale, safeDt, 190);
        const op = Math.max(0, Math.min(1, ent.opacity.value));
        ent.el.style.display = op < 0.01 ? "none" : "";
        if (op < 0.01) continue;
        const cx = ent.spec.w * 0.5;
        const cy = ent.spec.h * 0.5;
        const sc = ent.scale.value;
        ent.el.setAttribute(
          "transform",
          `translate(${(ent.x.value + cx).toFixed(2)}, ${(ent.y.value + cy).toFixed(2)}) scale(${sc.toFixed(4)}) translate(${(-cx).toFixed(2)}, ${(-cy).toFixed(2)})`
        );
        ent.el.setAttribute("opacity", op.toFixed(3));
        const accent = resolveAccent(ent.id, ent.spec.group, ent.spec.accent);
        const stroke = accent && focusSet && focused ? pal.accents[accent] : pal.zoneStroke;
        setAttrs(ent.bgRect, {
          x: 0,
          y: 0,
          width: ent.spec.w,
          height: ent.spec.h,
          fill: pal.zoneFill,
          stroke,
          "stroke-width": accent && focusSet && focused ? 1.5 : 1
        });
        ent.titleText.textContent = ent.spec.title.toUpperCase();
        ent.titleText.setAttribute("fill", pal.inkSecondary);
        if (ent.spec.subtitle) {
          ent.subtitleText.textContent = ent.spec.subtitle;
          ent.subtitleText.setAttribute("x", String(ent.spec.w - 16));
          ent.subtitleText.setAttribute("fill", pal.inkMuted);
          ent.subtitleText.style.display = "";
        } else {
          ent.subtitleText.style.display = "none";
        }
      }
      for (const ent of arrayRows.values()) {
        const revealed = ent.spec.visible !== false && isRevealed(ent.id, ent.spec.group);
        const focused = isFocused(ent.id, ent.spec.group);
        const targetOp = revealed ? focused ? 1 : 0.28 : 0;
        const targetScale = revealed ? 1 : 0.92;
        ent.x = stepSpring(ent.x, ent.spec.x, safeDt, 220);
        ent.y = stepSpring(ent.y, ent.spec.y, safeDt, 220);
        ent.opacity = stepSpring(ent.opacity, targetOp, safeDt, 200);
        ent.scale = stepSpring(ent.scale, targetScale, safeDt, 200);
        const op = Math.max(0, Math.min(1, ent.opacity.value));
        ent.el.style.display = op < 0.01 ? "none" : "";
        const gap = ent.spec.gap ?? 0;
        const count = ent.spec.cells.length;
        const totalW = Math.max(
          ent.spec.cellW,
          count * ent.spec.cellW + Math.max(0, count - 1) * gap
        );
        const totalH = ent.spec.cellH;
        ent.cellRects.clear();
        for (let i = 0; i < count; i++) {
          const cell = ent.spec.cells[i];
          const cx = ent.x.value + i * (ent.spec.cellW + gap);
          const cy = ent.y.value;
          ent.cellRects.set(cell.id, { x: cx, y: cy, w: ent.spec.cellW, h: ent.spec.cellH });
        }
        if (op < 0.01) continue;
        const midX = totalW * 0.5;
        const midY = totalH * 0.5;
        ent.el.setAttribute(
          "transform",
          `translate(${(ent.x.value + midX).toFixed(2)}, ${(ent.y.value + midY).toFixed(2)}) scale(${ent.scale.value.toFixed(4)}) translate(${(-midX).toFixed(2)}, ${(-midY).toFixed(2)})`
        );
        ent.el.setAttribute("opacity", op.toFixed(3));
        if (ent.spec.label) {
          ent.labelText.textContent = ent.spec.label.toUpperCase();
          setAttrs(ent.labelText, { x: 2, y: -10, fill: pal.inkSecondary });
          ent.labelText.style.display = "";
        } else {
          ent.labelText.style.display = "none";
        }
        if (ent.spec.subtitle) {
          ent.subtitleText.textContent = ent.spec.subtitle;
          setAttrs(ent.subtitleText, { x: totalW - 2, y: -10, fill: pal.inkMuted });
          ent.subtitleText.style.display = "";
        } else {
          ent.subtitleText.style.display = "none";
        }
        const rowAccent = resolveAccent(ent.id, ent.spec.group, null);
        const frameStroke = rowAccent && focusSet && focused ? pal.accents[rowAccent] : pal.cardStroke;
        setAttrs(ent.frameRect, {
          x: 0,
          y: 0,
          width: totalW,
          height: totalH,
          fill: pal.arrayCellBg,
          stroke: frameStroke,
          "stroke-width": rowAccent && focusSet && focused ? 1.5 : 1
        });
        const activeCellIds = /* @__PURE__ */ new Set();
        const headerH = Math.min(24, Math.round(totalH * 0.34));
        for (let i = 0; i < count; i++) {
          const cell = ent.spec.cells[i];
          activeCellIds.add(cell.id);
          let cDom = ent.cellDoms.get(cell.id);
          if (!cDom) {
            const g = svgEl("g", { class: "ec-array-cell", "data-cell": cell.id });
            const rect = svgEl("rect", { rx: gap > 0 ? "8" : "0", ry: gap > 0 ? "8" : "0" });
            const headerBg = svgEl("rect");
            const headerText = svgEl("text", {
              "font-family": "var(--mono, ui-monospace, monospace)",
              "font-size": "11",
              "font-weight": "600",
              "text-anchor": "middle",
              "dominant-baseline": "central"
            });
            const valueText = svgEl("text", {
              "font-family": "var(--mono, ui-monospace, monospace)",
              "font-size": "12",
              "font-weight": "600",
              "text-anchor": "middle",
              "dominant-baseline": "central"
            });
            const badgeText = svgEl("text", {
              "font-family": "var(--mono, ui-monospace, monospace)",
              "font-size": "9",
              "font-weight": "600",
              "text-anchor": "middle",
              "dominant-baseline": "central",
              "letter-spacing": "0.05em"
            });
            const accentRing = svgEl("rect", {
              rx: "7",
              ry: "7",
              fill: "none"
            });
            g.appendChild(rect);
            g.appendChild(headerBg);
            g.appendChild(headerText);
            g.appendChild(valueText);
            g.appendChild(badgeText);
            g.appendChild(accentRing);
            ent.cellsLayer.appendChild(g);
            cDom = { g, rect, headerBg, headerText, valueText, badgeText, accentRing };
            ent.cellDoms.set(cell.id, cDom);
          }
          const localX = i * (ent.spec.cellW + gap);
          cDom.g.setAttribute("transform", `translate(${localX.toFixed(1)}, 0)`);
          cDom.g.setAttribute("opacity", cell.dimmed ? "0.42" : "1");
          const cAccent = resolveAccent(cell.id, void 0, cell.accent);
          const isCellActive = Boolean(cell.active);
          const cellFill = isCellActive && cAccent ? pal.accentTints[cAccent] : pal.arrayCellBg;
          setAttrs(cDom.rect, {
            x: 0.5,
            y: 0.5,
            width: ent.spec.cellW - 1,
            height: totalH - 1,
            fill: cellFill,
            stroke: pal.arrayDivider,
            "stroke-width": 1,
            rx: gap > 0 ? 8 : i === 0 || i === count - 1 ? 8 : 0
          });
          setAttrs(cDom.headerBg, {
            x: 1,
            y: 1,
            width: ent.spec.cellW - 2,
            height: headerH,
            fill: isCellActive && cAccent ? pal.accentTints[cAccent] : pal.arrayHeaderBg,
            rx: gap > 0 ? 7 : 0
          });
          cDom.headerText.textContent = cell.header ?? cell.key ?? String(i);
          setAttrs(cDom.headerText, {
            x: ent.spec.cellW * 0.5,
            y: headerH * 0.5 + 1,
            fill: isCellActive && cAccent ? pal.accents[cAccent] : pal.inkSecondary
          });
          cDom.valueText.textContent = cell.value;
          const valY = headerH + (totalH - headerH) * (cell.badge ? 0.38 : 0.52);
          setAttrs(cDom.valueText, {
            x: ent.spec.cellW * 0.5,
            y: valY,
            fill: cell.value === "\u2205" || cell.value === "\u2014" ? pal.inkMuted : pal.ink
          });
          if (cell.badge) {
            cDom.badgeText.textContent = cell.badge.toUpperCase();
            setAttrs(cDom.badgeText, {
              x: ent.spec.cellW * 0.5,
              y: totalH - 11,
              fill: cAccent ? pal.accents[cAccent] : pal.inkMuted
            });
            cDom.badgeText.style.display = "";
          } else {
            cDom.badgeText.style.display = "none";
          }
          if (isCellActive && cAccent) {
            setAttrs(cDom.accentRing, {
              x: 1.5,
              y: 1.5,
              width: ent.spec.cellW - 3,
              height: totalH - 3,
              stroke: pal.accents[cAccent],
              "stroke-width": 2
            });
            cDom.accentRing.style.display = "";
          } else {
            cDom.accentRing.style.display = "none";
          }
        }
        for (const [cid, cDom] of ent.cellDoms) {
          if (!activeCellIds.has(cid)) {
            cDom.g.remove();
            ent.cellDoms.delete(cid);
          }
        }
      }
      const obstacleRects = [];
      for (const ent of nodes.values()) {
        const revealed = ent.spec.visible !== false && isRevealed(ent.id, ent.spec.group);
        const focused = isFocused(ent.id, ent.spec.group);
        const dimmedBySpec = Boolean(ent.spec.dimmed);
        const targetOp = revealed ? focused && !dimmedBySpec ? 1 : 0.28 : 0;
        const targetScale = revealed ? 1 : 0.92;
        ent.x = stepSpring(ent.x, ent.spec.x, safeDt, 210);
        ent.y = stepSpring(ent.y, ent.spec.y, safeDt, 210);
        ent.opacity = stepSpring(ent.opacity, targetOp, safeDt, 200);
        ent.scale = stepSpring(ent.scale, targetScale, safeDt, 210);
        const op = Math.max(0, Math.min(1, ent.opacity.value));
        ent.el.style.display = op < 0.01 ? "none" : "";
        if (op < 0.01) continue;
        obstacleRects.push({
          x: ent.x.value,
          y: ent.y.value,
          w: ent.spec.w,
          h: ent.spec.h
        });
        const w = ent.spec.w;
        const h = ent.spec.h;
        const cx = w * 0.5;
        const cy = h * 0.5;
        ent.el.setAttribute(
          "transform",
          `translate(${(ent.x.value + cx).toFixed(2)}, ${(ent.y.value + cy).toFixed(2)}) scale(${ent.scale.value.toFixed(4)}) translate(${(-cx).toFixed(2)}, ${(-cy).toFixed(2)})`
        );
        ent.el.setAttribute("opacity", op.toFixed(3));
        const tone = ent.spec.tone ?? "clayLight";
        const isGraphite = tone === "graphite";
        const accent = resolveAccent(ent.id, ent.spec.group, ent.spec.accent);
        const highlight = Boolean(accent && (!focusSet || focused));
        const cardFill = pal.cardFill[tone] ?? pal.cardFill.clayLight;
        const strokeColor = highlight && accent ? pal.accents[accent] : pal.cardStroke;
        const strokeW = highlight && accent ? 1.8 : 1;
        if (highlight && accent) {
          setAttrs(ent.haloRect, {
            x: -4,
            y: -4,
            width: w + 8,
            height: h + 8,
            stroke: pal.accents[accent],
            "stroke-opacity": theme === "dark" ? 0.34 : 0.22,
            "stroke-width": 4
          });
          ent.haloRect.style.display = "";
        } else {
          ent.haloRect.style.display = "none";
        }
        setAttrs(ent.cardRect, {
          x: 0,
          y: 0,
          width: w,
          height: h,
          fill: cardFill,
          stroke: strokeColor,
          "stroke-width": strokeW
        });
        if (accent) {
          setAttrs(ent.accentBar, {
            x: 6,
            y: 10,
            width: 3.5,
            height: Math.max(12, h - 20),
            fill: pal.accents[accent],
            opacity: highlight ? 1 : 0.45
          });
          ent.accentBar.style.display = "";
        } else {
          ent.accentBar.style.display = "none";
        }
        const textLeft = accent ? 18 : 14;
        const titleColor = isGraphite ? pal.inkOnGraphite : pal.ink;
        const subColor = isGraphite ? "rgba(247, 246, 242, 0.72)" : pal.inkSecondary;
        const hasSub = Boolean(ent.spec.subtitle);
        const hasVal = Boolean(ent.spec.value);
        const titleY = hasSub ? Math.round(h * 0.41) : Math.round(h * 0.55);
        ent.titleText.textContent = ent.spec.title;
        setAttrs(ent.titleText, {
          x: textLeft,
          y: titleY,
          fill: titleColor
        });
        if (hasSub) {
          ent.subtitleText.textContent = ent.spec.subtitle;
          setAttrs(ent.subtitleText, {
            x: textLeft,
            y: Math.round(h * 0.72),
            fill: subColor
          });
          ent.subtitleText.style.display = "";
        } else {
          ent.subtitleText.style.display = "none";
        }
        if (hasVal) {
          const valStr = ent.spec.value;
          const pillW = Math.max(34, valStr.length * 8 + 14);
          const pillH = 22;
          const pillX = w - pillW - 10;
          const pillY = hasSub ? Math.max(11, titleY - 16) : Math.round((h - pillH) * 0.5);
          setAttrs(ent.valuePillBg, {
            x: pillX,
            y: pillY,
            width: pillW,
            height: pillH,
            fill: accent ? pal.accentTints[accent] : pal.arrayHeaderBg,
            stroke: accent ? pal.accents[accent] : pal.cardStroke,
            "stroke-opacity": accent ? 0.45 : 1,
            "stroke-width": 1
          });
          ent.valueText.textContent = valStr;
          setAttrs(ent.valueText, {
            x: pillX + pillW * 0.5,
            y: pillY + pillH * 0.5 + 4,
            fill: accent ? pal.accents[accent] : titleColor
          });
          ent.valuePillBg.style.display = "";
          ent.valueText.style.display = "";
        } else {
          ent.valuePillBg.style.display = "none";
          ent.valueText.style.display = "none";
        }
        if (ent.spec.badge) {
          const badgeStr = ent.spec.badge.toUpperCase();
          const bw = Math.max(38, badgeStr.length * 6.4 + 14);
          const bh = 16;
          const bx = w - bw - 8;
          const by = -8;
          setAttrs(ent.badgeBg, {
            x: bx,
            y: by,
            width: bw,
            height: bh,
            fill: accent ? pal.accents[accent] : pal.cardFill.graphite
          });
          ent.badgeText.textContent = badgeStr;
          setAttrs(ent.badgeText, {
            x: bx + bw * 0.5,
            y: by + bh * 0.5 + 3.2,
            fill: "#ffffff"
          });
          ent.badgeBg.style.display = "";
          ent.badgeText.style.display = "";
        } else {
          ent.badgeBg.style.display = "none";
          ent.badgeText.style.display = "none";
        }
      }
      for (const ent of connectors.values()) {
        const revealed = ent.spec.visible !== false && isRevealed(ent.id, ent.spec.group);
        const focused = isFocused(ent.id, ent.spec.group);
        const targetOp = revealed ? focused ? 1 : 0.22 : 0;
        ent.opacity = stepSpring(ent.opacity, targetOp, safeDt, 200);
        const op = Math.max(0, Math.min(1, ent.opacity.value));
        ent.el.style.display = op < 0.01 ? "none" : "";
        const fromRef = resolveEntityRect(ent.spec.from);
        const toRef = resolveEntityRect(ent.spec.to);
        if (!fromRef || !toRef) {
          ent.el.style.display = "none";
          continue;
        }
        const obstacles = ent.spec.avoidObstacles === false ? [] : obstacleRects;
        const routed = routeOrthogonal(fromRef, toRef, obstacles, {
          fromSide: ent.spec.fromSide,
          toSide: ent.spec.toSide,
          radius: 10,
          padding: ent.spec.padding ?? 12,
          stub: ent.spec.stub ?? 16,
          bendOffset: ent.spec.bendOffset ?? 0
        });
        ent.points = routed.points;
        ent.midpoint = routed.midpoint;
        if (op < 0.01) continue;
        const accent = resolveAccent(ent.id, ent.spec.group, ent.spec.accent);
        const isActive = Boolean(ent.spec.active) || Boolean(accent && focusSet && focused);
        const strokeColor = accent && (isActive || !focusSet) ? pal.accents[accent] : pal.connectorStroke;
        const markerKey = accent && (isActive || !focusSet) ? accent : "default";
        const strokeW = isActive ? 2.2 : 1.5;
        ent.el.setAttribute("opacity", op.toFixed(3));
        setAttrs(ent.haloPath, {
          d: routed.path,
          stroke: pal.connectorHalo,
          "stroke-width": strokeW + 3.5
        });
        setAttrs(ent.strokePath, {
          d: routed.path,
          stroke: strokeColor,
          "stroke-width": strokeW,
          "stroke-dasharray": ent.spec.dashed ? "5 4" : "",
          "marker-end": `url(#ec-arrow-${markerKey})`,
          "marker-start": ent.spec.bidirectional ? `url(#ec-arrow-start-${markerKey})` : ""
        });
        if (ent.spec.label) {
          const lbl = ent.spec.label;
          const pw = Math.max(36, lbl.length * 6.4 + 14);
          const ph = 18;
          ent.pillGroup.setAttribute(
            "transform",
            `translate(${routed.midpoint.x.toFixed(1)}, ${routed.midpoint.y.toFixed(1)})`
          );
          setAttrs(ent.pillRect, {
            x: -pw * 0.5,
            y: -ph * 0.5,
            width: pw,
            height: ph,
            fill: pal.pillBg,
            stroke: accent && isActive ? pal.accents[accent] : pal.pillStroke,
            "stroke-width": 1
          });
          ent.pillText.textContent = lbl;
          ent.pillText.setAttribute(
            "fill",
            accent && isActive ? pal.accents[accent] : pal.inkSecondary
          );
          ent.pillGroup.style.display = "";
        } else {
          ent.pillGroup.style.display = "none";
        }
      }
      for (const ent of packets.values()) {
        const conn = connectors.get(ent.spec.connectorId);
        const revealed = ent.spec.visible !== false && Boolean(conn && conn.points.length >= 2) && isRevealed(ent.id, ent.spec.group);
        const focused = isFocused(ent.id, ent.spec.group);
        const targetOp = revealed ? focused ? 1 : 0.45 : 0;
        ent.progress = stepSpring(ent.progress, ent.spec.progress, safeDt, 260);
        ent.opacity = stepSpring(ent.opacity, targetOp, safeDt, 220);
        for (let i = ent.trails.length - 1; i >= 0; i--) {
          ent.trails[i].age += safeDt;
          if (ent.trails[i].age > 0.42) {
            ent.trails.splice(i, 1);
          }
        }
        const op = Math.max(0, Math.min(1, ent.opacity.value));
        if (op < 0.01 || !conn || conn.points.length < 2) {
          ent.el.style.display = "none";
          continue;
        }
        const pt = samplePolyline(conn.points, ent.progress.value);
        ent.pos = { x: pt.x, y: pt.y };
        const accent = resolveAccent(ent.id, ent.spec.group, ent.spec.accent) ?? "orange";
        const color = pal.accents[accent];
        const lastTrail = ent.trails[ent.trails.length - 1];
        if (!lastTrail || Math.hypot(pt.x - lastTrail.x, pt.y - lastTrail.y) > 7) {
          ent.trails.push({ x: pt.x, y: pt.y, age: 0, accent });
          if (ent.trails.length > 18) ent.trails.shift();
        }
        ent.el.style.display = "";
        ent.el.setAttribute("opacity", op.toFixed(3));
        ent.el.setAttribute("transform", `translate(${pt.x.toFixed(2)}, ${pt.y.toFixed(2)})`);
        setAttrs(ent.glowCircle, { fill: color, opacity: theme === "dark" ? 0.52 : 0.36 });
        setAttrs(ent.coreCircle, { fill: color, stroke: "#ffffff", "stroke-width": 1.6 });
        if (ent.spec.label) {
          const lbl = ent.spec.label;
          const lw = Math.max(32, lbl.length * 6.2 + 12);
          const lh = 17;
          setAttrs(ent.labelBg, {
            x: -lw * 0.5,
            y: -24,
            width: lw,
            height: lh,
            fill: color
          });
          ent.labelText.textContent = lbl;
          setAttrs(ent.labelText, {
            x: 0,
            y: -24 + lh * 0.5,
            fill: "#ffffff"
          });
          ent.labelBg.style.display = "";
          ent.labelText.style.display = "";
        } else {
          ent.labelBg.style.display = "none";
          ent.labelText.style.display = "none";
        }
      }
      const tp = pal.tactile;
      for (const ent of strips.values()) {
        const revealed = ent.spec.visible !== false && isRevealed(ent.id, ent.spec.group);
        const focused = isFocused(ent.id, ent.spec.group);
        const targetOp = revealed ? focused ? 1 : 0.34 : 0;
        const targetScale = revealed ? 1 : 0.96;
        ent.x = stepSpring(ent.x, ent.spec.x, safeDt, 220);
        ent.y = stepSpring(ent.y, ent.spec.y, safeDt, 220);
        ent.opacity = stepSpring(ent.opacity, targetOp, safeDt, 200);
        ent.scale = stepSpring(ent.scale, targetScale, safeDt, 210);
        const itemW = ent.spec.itemW ?? 72;
        const itemH = ent.spec.itemH ?? 46;
        const gap = ent.spec.gap ?? 10;
        const count = ent.spec.items.length;
        const totalW = Math.max(itemW, count * itemW + Math.max(0, count - 1) * gap);
        const padX = 8;
        const padY = 7;
        ent.anchors.clear();
        ent.itemRects.clear();
        ent.anchors.set(ent.id, { x: ent.x.value + totalW * 0.5, y: ent.y.value + itemH * 0.5 });
        ent.anchors.set(`${ent.id}_top`, { x: ent.x.value + totalW * 0.5, y: ent.y.value - 2 });
        ent.anchors.set(`${ent.id}_bottom`, { x: ent.x.value + totalW * 0.5, y: ent.y.value + itemH + 8 });
        const activeItemIds = /* @__PURE__ */ new Set();
        for (let i = 0; i < count; i++) {
          const item = ent.spec.items[i];
          activeItemIds.add(item.id);
          let dom = ent.itemDoms.get(item.id);
          if (!dom) {
            const g = svgEl("g", { class: "ec-strip-key", "data-key-id": item.id });
            const wellRect = svgEl("rect", { rx: "8", ry: "8" });
            const wellInset = svgEl("line", { "stroke-linecap": "round" });
            const capGroup = svgEl("g", { class: "ec-strip-cap" });
            const capRect = svgEl("rect", {
              rx: "7.5",
              ry: "7.5",
              filter: "url(#ec-tactile-shadow)"
            });
            const capHighlight = svgEl("line", { "stroke-linecap": "round" });
            const keyText = svgEl("text", {
              "font-family": "var(--sans, ui-sans-serif, system-ui, sans-serif)",
              "text-anchor": "middle",
              "dominant-baseline": "central"
            });
            const dotHalo = svgEl("circle", { r: "7", filter: "url(#ec-dot-glow)" });
            const dotCore = svgEl("circle", { r: "3.5" });
            capGroup.appendChild(capRect);
            capGroup.appendChild(capHighlight);
            capGroup.appendChild(keyText);
            g.appendChild(wellRect);
            g.appendChild(wellInset);
            g.appendChild(capGroup);
            g.appendChild(dotHalo);
            g.appendChild(dotCore);
            ent.itemsLayer.appendChild(g);
            dom = {
              g,
              wellRect,
              wellInset,
              capGroup,
              capRect,
              capHighlight,
              keyText,
              dotHalo,
              dotCore,
              press: { value: item.active ? 2.5 : 0, velocity: 0 }
            };
            ent.itemDoms.set(item.id, dom);
          }
          const isActive = Boolean(item.active);
          const isOccupied = item.occupied !== void 0 ? Boolean(item.occupied) : isActive;
          dom.press = stepSpring(dom.press, isActive ? 2.5 : 0, safeDt, 320);
          const localX = i * (itemW + gap);
          const worldX = ent.x.value + localX;
          const worldY = ent.y.value;
          ent.itemRects.set(item.id, { x: worldX, y: worldY, w: itemW, h: itemH });
          ent.anchors.set(item.id, { x: worldX + itemW * 0.5, y: worldY + itemH * 0.5 });
          ent.anchors.set(`${item.id}_top`, { x: worldX + itemW * 0.5, y: worldY - 2 });
          ent.anchors.set(`${item.id}_bottom`, {
            x: worldX + itemW * 0.5,
            y: worldY + itemH + 8 + dom.press.value * 0.5
          });
          dom.g.setAttribute("transform", `translate(${localX.toFixed(1)}, 0)`);
          dom.g.setAttribute("opacity", item.dimmed ? "0.42" : "1");
          const itemAccent = resolveAccent(item.id, ent.spec.group, item.accent);
          const accentColor = itemAccent ? pal.accents[itemAccent] : pal.accents.cobalt;
          setAttrs(dom.wellRect, {
            x: 0,
            y: 0,
            width: itemW,
            height: itemH,
            fill: tp.wellFill,
            stroke: !isOccupied && isActive ? accentColor : tp.wellStroke,
            "stroke-width": !isOccupied && isActive ? 1.4 : 1
          });
          setAttrs(dom.wellInset, {
            x1: 5,
            y1: 1.5,
            x2: itemW - 5,
            y2: 1.5,
            stroke: tp.wellInsetLine,
            "stroke-width": 1
          });
          dom.capGroup.setAttribute("transform", `translate(0, ${dom.press.value.toFixed(2)})`);
          if (isOccupied) {
            setAttrs(dom.capRect, {
              x: 1,
              y: 1,
              width: itemW - 2,
              height: itemH - 2,
              fill: tp.tileFill,
              stroke: isActive ? accentColor : tp.tileStroke,
              "stroke-width": isActive ? 1.65 : 1
            });
            dom.capRect.style.display = "";
            setAttrs(dom.capHighlight, {
              x1: 8,
              y1: 2.3,
              x2: itemW - 8,
              y2: 2.3,
              stroke: tp.tileTopHighlight,
              "stroke-width": 1
            });
            dom.capHighlight.style.display = "";
            dom.keyText.textContent = String(item.key ?? item.label ?? item.title ?? item.id ?? "");
            setAttrs(dom.keyText, {
              x: itemW * 0.5,
              y: itemH * 0.5 + 0.5,
              "font-size": 16,
              "font-weight": 680,
              fill: tp.tileInk
            });
          } else {
            dom.capRect.style.display = "none";
            dom.capHighlight.style.display = "none";
            dom.keyText.textContent = String(item.key ?? item.label ?? item.title ?? item.id ?? "");
            setAttrs(dom.keyText, {
              x: itemW * 0.5,
              y: itemH * 0.5 + 0.5,
              "font-size": 14.5,
              "font-weight": 550,
              fill: isActive ? accentColor : tp.emptyKeyInk
            });
          }
          if (isActive) {
            const dotY = itemH + 8 + dom.press.value * 0.5;
            setAttrs(dom.dotHalo, {
              cx: itemW * 0.5,
              cy: dotY,
              fill: accentColor,
              opacity: theme === "dark" ? 0.34 : 0.22
            });
            setAttrs(dom.dotCore, {
              cx: itemW * 0.5,
              cy: dotY,
              fill: accentColor
            });
            dom.dotHalo.style.display = "";
            dom.dotCore.style.display = "";
          } else {
            dom.dotHalo.style.display = "none";
            dom.dotCore.style.display = "none";
          }
        }
        for (const [kid, dom] of ent.itemDoms) {
          if (!activeItemIds.has(kid)) {
            dom.g.remove();
            ent.itemDoms.delete(kid);
          }
        }
        const op = Math.max(0, Math.min(1, ent.opacity.value));
        ent.el.style.display = op < 0.01 ? "none" : "";
        if (op < 0.01) continue;
        const midX = totalW * 0.5;
        const midY = itemH * 0.5;
        ent.el.setAttribute(
          "transform",
          `translate(${(ent.x.value + midX).toFixed(2)}, ${(ent.y.value + midY).toFixed(2)}) scale(${ent.scale.value.toFixed(4)}) translate(${(-midX).toFixed(2)}, ${(-midY).toFixed(2)})`
        );
        ent.el.setAttribute("opacity", op.toFixed(3));
        if (ent.spec.eyebrow) {
          ent.eyebrowText.textContent = ent.spec.eyebrow.toUpperCase();
          setAttrs(ent.eyebrowText, {
            x: -padX + 2,
            y: -padY - 11,
            fill: tp.eyebrowInk
          });
          ent.eyebrowText.style.display = "";
        } else {
          ent.eyebrowText.style.display = "none";
        }
        setAttrs(ent.plateRect, {
          x: -padX,
          y: -padY,
          width: totalW + padX * 2,
          height: itemH + padY * 2,
          fill: tp.plateFill,
          stroke: tp.plateStroke,
          "stroke-width": 1
        });
      }
      for (const ent of tracks.values()) {
        const revealed = ent.spec.visible !== false && isRevealed(ent.id, ent.spec.group);
        const focused = isFocused(ent.id, ent.spec.group);
        const targetOp = revealed ? focused ? 1 : 0.34 : 0;
        const targetScale = revealed ? 1 : 0.96;
        ent.x = stepSpring(ent.x, ent.spec.x, safeDt, 210);
        ent.y = stepSpring(ent.y, ent.spec.y, safeDt, 210);
        ent.opacity = stepSpring(ent.opacity, targetOp, safeDt, 200);
        ent.scale = stepSpring(ent.scale, targetScale, safeDt, 210);
        const slots = Math.max(1, Math.round(ent.spec.slots));
        const slotW = ent.spec.slotW ?? 118;
        const slotH = ent.spec.slotH ?? 84;
        const gap = ent.spec.gap ?? 24;
        const railW = slots * slotW + Math.max(0, slots - 1) * gap;
        const padX = 14;
        const padY = 12;
        const evictEdge = Boolean(ent.spec.evictEdge);
        while (ent.slotDoms.length < slots) {
          const g = svgEl("g", { class: "ec-track-slot" });
          const wellRect = svgEl("rect", { rx: "10", ry: "10" });
          const wellInset = svgEl("line", { "stroke-linecap": "round" });
          const numeralText = svgEl("text", {
            "font-family": "var(--mono, ui-monospace, monospace)",
            "font-size": "11",
            "font-weight": "500",
            "letter-spacing": "0.10em",
            "text-anchor": "middle",
            "dominant-baseline": "central"
          });
          g.appendChild(wellRect);
          g.appendChild(wellInset);
          g.appendChild(numeralText);
          ent.slotsLayer.appendChild(g);
          ent.slotDoms.push({ g, wellRect, wellInset, numeralText });
        }
        while (ent.slotDoms.length > slots) {
          ent.slotDoms.pop()?.g.remove();
        }
        ent.anchors.clear();
        ent.tileRects.clear();
        ent.anchors.set(ent.id, { x: ent.x.value + railW * 0.5, y: ent.y.value + slotH * 0.5 });
        ent.anchors.set(`${ent.id}_top`, { x: ent.x.value + railW * 0.5, y: ent.y.value - padY });
        ent.anchors.set(`${ent.id}_bottom`, {
          x: ent.x.value + railW * 0.5,
          y: ent.y.value + slotH + padY + 2
        });
        for (let i = 0; i < slots; i++) {
          const sx = i * (slotW + gap);
          const sDom = ent.slotDoms[i];
          sDom.g.setAttribute("transform", `translate(${sx.toFixed(1)}, 0)`);
          setAttrs(sDom.wellRect, {
            x: 0,
            y: 0,
            width: slotW,
            height: slotH,
            fill: tp.wellFill,
            stroke: tp.wellStroke,
            "stroke-width": 1
          });
          setAttrs(sDom.wellInset, {
            x1: 8,
            y1: 1.5,
            x2: slotW - 8,
            y2: 1.5,
            stroke: tp.wellInsetLine,
            "stroke-width": 1
          });
          sDom.numeralText.textContent = String(i + 1).padStart(2, "0");
          setAttrs(sDom.numeralText, {
            x: slotW * 0.5,
            y: slotH * 0.52,
            fill: tp.wellNumeral
          });
          ent.anchors.set(`${ent.id}_slot_${i}`, {
            x: ent.x.value + sx + slotW * 0.5,
            y: ent.y.value + slotH * 0.5
          });
        }
        const showLinks = ent.spec.showLinks !== false;
        const occupiedCount = Math.min(slots, ent.spec.tiles.length);
        const linkCount = showLinks ? Math.max(0, occupiedCount - 1) : 0;
        while (ent.linkPaths.length < linkCount) {
          const p = svgEl("path", { fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" });
          ent.linksLayer.appendChild(p);
          ent.linkPaths.push(p);
        }
        while (ent.linkPaths.length > linkCount) {
          ent.linkPaths.pop()?.remove();
        }
        for (let i = 0; i < linkCount; i++) {
          const leftTile = ent.spec.tiles[i];
          const rightTile = ent.spec.tiles[i + 1];
          const midX2 = i * (slotW + gap) + slotW + gap * 0.5;
          const midY2 = slotH * 0.5;
          const half = Math.max(4, Math.min(7.5, gap * 0.34));
          const chev = 2.6;
          const d = `M ${(midX2 - half).toFixed(1)} ${midY2.toFixed(1)} H ${(midX2 + half).toFixed(1)} M ${(midX2 - half + chev).toFixed(1)} ${(midY2 - chev).toFixed(1)} L ${(midX2 - half).toFixed(1)} ${midY2.toFixed(1)} L ${(midX2 - half + chev).toFixed(1)} ${(midY2 + chev).toFixed(1)} M ${(midX2 + half - chev).toFixed(1)} ${(midY2 - chev).toFixed(1)} L ${(midX2 + half).toFixed(1)} ${midY2.toFixed(1)} L ${(midX2 + half - chev).toFixed(1)} ${(midY2 + chev).toFixed(1)}`;
          const activeNeighbor = leftTile?.state === "active" || leftTile?.state === "promoted" || rightTile?.state === "active" || rightTile?.state === "promoted";
          const activeAcc = normalizeAccentKey(leftTile?.accent ?? rightTile?.accent ?? null);
          setAttrs(ent.linkPaths[i], {
            d,
            stroke: activeNeighbor && activeAcc ? pal.accents[activeAcc] : tp.linkTickInk,
            "stroke-width": activeNeighbor ? 1.35 : 1.05,
            opacity: activeNeighbor ? 0.78 : 0.85
          });
        }
        const isInitialMount = ent.tileDoms.size === 0;
        const presentIds = /* @__PURE__ */ new Set();
        const liftedDoms = [];
        let hasVisibleEvicted = false;
        const ensureTileDom = (tileSpec, spawnX, spawnY, spawnOp, spawnScale, initSlot) => {
          let dom = ent.tileDoms.get(tileSpec.id);
          if (!dom) {
            const g = svgEl("g", { class: "ec-track-tile", "data-tile-id": tileSpec.id });
            const cardRect = svgEl("rect", {
              rx: "9",
              ry: "9",
              filter: "url(#ec-tactile-shadow)"
            });
            const topHighlight = svgEl("line", { "stroke-linecap": "round" });
            const accentPip = svgEl("rect", { rx: "1.25", ry: "1.25" });
            const keyText = svgEl("text", {
              "font-family": "var(--sans, ui-sans-serif, system-ui, sans-serif)",
              "font-size": "22",
              "font-weight": "700",
              "letter-spacing": "-0.02em",
              "text-anchor": "middle",
              "dominant-baseline": "central"
            });
            const subText = svgEl("text", {
              "font-family": "var(--mono, ui-monospace, monospace)",
              "font-size": "11.5",
              "font-weight": "500",
              "text-anchor": "middle",
              "dominant-baseline": "central"
            });
            g.appendChild(cardRect);
            g.appendChild(topHighlight);
            g.appendChild(accentPip);
            g.appendChild(keyText);
            g.appendChild(subText);
            ent.tilesLayer.appendChild(g);
            dom = {
              id: tileSpec.id,
              g,
              cardRect,
              topHighlight,
              accentPip,
              keyText,
              subText,
              x: { value: spawnX, velocity: 0 },
              y: { value: spawnY, velocity: 0 },
              rot: { value: 0, velocity: 0 },
              opacity: { value: spawnOp, velocity: 0 },
              scale: { value: spawnScale, velocity: 0 },
              prevSlot: initSlot,
              arcFromX: spawnX,
              arcToX: spawnX,
              arcPeak: 0,
              arcActive: false,
              liveLiftY: 0,
              wasEvicted: false
            };
            ent.tileDoms.set(tileSpec.id, dom);
          }
          return dom;
        };
        const styleTileDom = (dom, tileSpec, liveX, liveY, isEvicted) => {
          const isHighlighted = !isEvicted && (tileSpec.state === "active" || tileSpec.state === "promoted");
          const tileAcc = resolveAccent(tileSpec.id, ent.spec.group, tileSpec.accent);
          const accentColor = tileAcc ? pal.accents[tileAcc] : pal.accents.cobalt;
          const isLifted = Math.abs(dom.liveLiftY) > 2;
          const cx = slotW * 0.5;
          const cy = slotH * 0.5;
          dom.g.setAttribute(
            "transform",
            `translate(${(liveX + cx).toFixed(2)}, ${(liveY + cy).toFixed(2)}) rotate(${dom.rot.value.toFixed(2)}) scale(${dom.scale.value.toFixed(4)}) translate(${(-cx).toFixed(2)}, ${(-cy).toFixed(2)})`
          );
          dom.g.setAttribute("opacity", Math.max(0, Math.min(1, dom.opacity.value)).toFixed(3));
          setAttrs(dom.cardRect, {
            x: 1,
            y: 1,
            width: slotW - 2,
            height: slotH - 2,
            fill: tp.tileFill,
            stroke: isEvicted ? tileAcc ? pal.accents[tileAcc] : pal.accents.ember : isHighlighted ? accentColor : tp.tileStroke,
            "stroke-width": isHighlighted || isEvicted ? 1.65 : 1,
            filter: isLifted ? "url(#ec-tactile-lifted-shadow)" : "url(#ec-tactile-shadow)"
          });
          setAttrs(dom.topHighlight, {
            x1: 10,
            y1: 2.4,
            x2: slotW - 10,
            y2: 2.4,
            stroke: tp.tileTopHighlight,
            "stroke-width": 1
          });
          if (isHighlighted) {
            setAttrs(dom.accentPip, {
              x: slotW * 0.5 - 9,
              y: 7,
              width: 18,
              height: 2.5,
              fill: accentColor
            });
            dom.accentPip.style.display = "";
          } else {
            dom.accentPip.style.display = "none";
          }
          const hasSub = tileSpec.sublabel != null && tileSpec.sublabel !== "";
          dom.keyText.textContent = String(tileSpec.key ?? tileSpec.label ?? tileSpec.title ?? tileSpec.id ?? "");
          setAttrs(dom.keyText, {
            x: slotW * 0.5,
            y: hasSub ? slotH * 0.43 : slotH * 0.52,
            fill: tp.tileInk
          });
          if (hasSub) {
            dom.subText.textContent = tileSpec.sublabel;
            setAttrs(dom.subText, {
              x: slotW * 0.5,
              y: slotH * 0.72,
              fill: tp.tileSubInk
            });
            dom.subText.style.display = "";
          } else {
            dom.subText.style.display = "none";
          }
          const worldX = ent.x.value + liveX;
          const worldY = ent.y.value + liveY;
          ent.tileRects.set(tileSpec.id, { x: worldX, y: worldY, w: slotW, h: slotH });
          ent.anchors.set(tileSpec.id, { x: worldX + slotW * 0.5, y: worldY + slotH * 0.5 });
          ent.anchors.set(`${tileSpec.id}_top`, { x: worldX + slotW * 0.5, y: worldY - 1 });
          ent.anchors.set(`${tileSpec.id}_bottom`, {
            x: worldX + slotW * 0.5,
            y: worldY + slotH + 6
          });
        };
        for (let i = 0; i < Math.min(slots, ent.spec.tiles.length); i++) {
          const tile = ent.spec.tiles[i];
          presentIds.add(tile.id);
          const targetX = i * (slotW + gap);
          const spawnX = isInitialMount ? targetX : Math.max(-24, targetX - 24);
          const spawnY = isInitialMount ? 0 : -12;
          const dom = ensureTileDom(
            tile,
            spawnX,
            spawnY,
            isInitialMount ? 1 : 0.05,
            isInitialMount ? 1 : 0.94,
            i
          );
          if (dom.prevSlot !== null && dom.prevSlot !== i) {
            if (i < dom.prevSlot && !dom.wasEvicted) {
              dom.arcFromX = dom.x.value;
              dom.arcToX = targetX;
              dom.arcPeak = Math.min(42, 26 + (dom.prevSlot - i) * 7);
              dom.arcActive = true;
            } else {
              dom.arcActive = false;
            }
            dom.prevSlot = i;
          }
          dom.wasEvicted = false;
          const xStiff = dom.arcActive ? 145 : 205;
          dom.x = stepSpring(dom.x, targetX, safeDt, xStiff);
          dom.y = stepSpring(dom.y, 0, safeDt, 210);
          dom.rot = stepSpring(dom.rot, 0, safeDt, 210);
          dom.opacity = stepSpring(dom.opacity, 1, safeDt, 220);
          dom.scale = stepSpring(dom.scale, 1, safeDt, 220);
          let liftY = 0;
          if (dom.arcActive) {
            const span = dom.arcToX - dom.arcFromX;
            const progress = Math.abs(span) > 1 ? Math.max(0, Math.min(1, (dom.x.value - dom.arcFromX) / span)) : 1;
            liftY = computeLiftArcOffset(progress, dom.arcPeak);
            if (Math.abs(dom.x.value - dom.arcToX) < 1.2 && Math.abs(dom.x.velocity) < 8) {
              dom.arcActive = false;
              liftY = 0;
            }
          }
          dom.liveLiftY = liftY;
          const liveX = dom.x.value;
          const liveY = dom.y.value + liftY;
          if (Math.abs(liftY) > 1.5) liftedDoms.push(dom);
          dom.g.style.display = "";
          styleTileDom(dom, tile, liveX, liveY, false);
        }
        const evList = ent.spec.evictedTiles ?? [];
        for (let i = 0; i < evList.length; i++) {
          const tile = evList[i];
          if (presentIds.has(tile.id)) continue;
          presentIds.add(tile.id);
          hasVisibleEvicted = true;
          const lastSlotX = (slots - 1) * (slotW + gap);
          const dropX = railW + 40;
          const dropY = 20;
          const dom = ensureTileDom(tile, lastSlotX, 0, 0.96, 1, slots - 1);
          dom.arcActive = false;
          dom.liveLiftY = 0;
          dom.wasEvicted = true;
          dom.x = stepSpring(dom.x, dropX, safeDt, 150);
          dom.y = stepSpring(dom.y, dropY, safeDt, 150);
          dom.rot = stepSpring(dom.rot, 7.5, safeDt, 150);
          dom.opacity = stepSpring(dom.opacity, 0.56, safeDt, 170);
          dom.scale = stepSpring(dom.scale, 0.96, safeDt, 170);
          dom.g.style.display = "";
          styleTileDom(dom, tile, dom.x.value, dom.y.value, true);
        }
        for (const [tid, dom] of ent.tileDoms) {
          if (presentIds.has(tid)) continue;
          dom.opacity = stepSpring(dom.opacity, 0, safeDt, 240);
          if (dom.opacity.value < 0.02) {
            dom.g.remove();
            ent.tileDoms.delete(tid);
          } else {
            dom.g.setAttribute("opacity", dom.opacity.value.toFixed(3));
          }
        }
        for (const lDom of liftedDoms) {
          if (ent.tilesLayer.lastChild !== lDom.g) {
            ent.tilesLayer.appendChild(lDom.g);
          }
        }
        ent.anchors.set(`${ent.id}_evict`, {
          x: ent.x.value + (hasVisibleEvicted ? railW + 40 + slotW * 0.5 : railW + 48),
          y: ent.y.value + (hasVisibleEvicted ? 20 + slotH + 6 : slotH + padY + 2)
        });
        const op = Math.max(0, Math.min(1, ent.opacity.value));
        ent.el.style.display = op < 0.01 ? "none" : "";
        if (op < 0.01) continue;
        const midX = railW * 0.5;
        const midY = slotH * 0.5;
        ent.el.setAttribute(
          "transform",
          `translate(${(ent.x.value + midX).toFixed(2)}, ${(ent.y.value + midY).toFixed(2)}) scale(${ent.scale.value.toFixed(4)}) translate(${(-midX).toFixed(2)}, ${(-midY).toFixed(2)})`
        );
        ent.el.setAttribute("opacity", op.toFixed(3));
        const isCacheRail = /recency|cache|lru|mru/i.test(String(ent.spec.eyebrow || ""));
        const leftTick = ent.spec.leftTick !== undefined ? ent.spec.leftTick : (isCacheRail ? "|\u2190 MRU" : "");
        const rightTick = ent.spec.rightTick !== undefined ? ent.spec.rightTick : (isCacheRail ? "LRU \u2192|" : "");
        const evictLabel = ent.spec.evictLabel ?? "evict \u2198";
        if (ent.spec.eyebrow) {
          ent.eyebrowText.textContent = ent.spec.eyebrow.toUpperCase();
          setAttrs(ent.eyebrowText, {
            x: -padX - 16,
            y: leftTick ? slotH * 0.5 - 9 : slotH * 0.5 + 3,
            "text-anchor": "end",
            fill: tp.eyebrowInk
          });
          ent.eyebrowText.style.display = "";
        } else {
          ent.eyebrowText.style.display = "none";
        }
        if (leftTick) {
          ent.leftTickText.textContent = leftTick;
          setAttrs(ent.leftTickText, {
            x: -padX - 16,
            y: ent.spec.eyebrow ? slotH * 0.5 + 9 : slotH * 0.5,
            fill: tp.tickInk
          });
          ent.leftTickText.style.display = "";
        } else {
          ent.leftTickText.style.display = "none";
        }
        if (evictEdge) {
          if (rightTick) {
            ent.rightTickText.textContent = rightTick;
            setAttrs(ent.rightTickText, {
              x: railW + 4,
              y: -padY - 12,
              "text-anchor": "end",
              "dominant-baseline": "auto",
              fill: tp.tickInk
            });
            ent.rightTickText.style.display = "";
          } else {
            ent.rightTickText.style.display = "none";
          }
          ent.evictTickText.textContent = evictLabel;
          setAttrs(ent.evictTickText, {
            x: railW + 26,
            y: -padY - 12,
            "text-anchor": "start",
            "dominant-baseline": "auto",
            fill: hasVisibleEvicted ? pal.accents.ember : tp.tickInk
          });
          ent.evictTickText.style.display = "";
          setAttrs(ent.evictLine, {
            x1: railW + 19,
            y1: -padY - 4,
            x2: railW + 19,
            y2: slotH + padY + 4,
            stroke: hasVisibleEvicted ? pal.accents.ember : tp.evictEdgeLine,
            "stroke-opacity": hasVisibleEvicted ? 0.65 : 1,
            "stroke-width": 1.15
          });
          ent.evictLine.style.display = "";
        } else {
          ent.evictLine.style.display = "none";
          ent.evictTickText.style.display = "none";
          if (rightTick) {
            ent.rightTickText.textContent = rightTick;
            setAttrs(ent.rightTickText, {
              x: railW + padX + 14,
              y: slotH * 0.5,
              "text-anchor": "start",
              "dominant-baseline": "central",
              fill: tp.tickInk
            });
            ent.rightTickText.style.display = "";
          } else {
            ent.rightTickText.style.display = "none";
          }
        }
        const x0 = -padX;
        const y0 = -padY;
        const y1 = slotH + padY;
        const r = 14;
        let plateD;
        if (evictEdge) {
          const xr = railW + 8;
          const ch = 7;
          plateD = `M ${(x0 + r).toFixed(1)} ${y0.toFixed(1)} H ${xr.toFixed(1)} L ${(xr + ch).toFixed(1)} ${(y0 + ch).toFixed(1)} V ${(y1 - ch).toFixed(1)} L ${xr.toFixed(1)} ${y1.toFixed(1)} H ${(x0 + r).toFixed(1)} Q ${x0.toFixed(1)} ${y1.toFixed(1)} ${x0.toFixed(1)} ${(y1 - r).toFixed(1)} V ${(y0 + r).toFixed(1)} Q ${x0.toFixed(1)} ${y0.toFixed(1)} ${(x0 + r).toFixed(1)} ${y0.toFixed(1)} Z`;
        } else {
          const x1 = railW + padX;
          plateD = `M ${(x0 + r).toFixed(1)} ${y0.toFixed(1)} H ${(x1 - r).toFixed(1)} Q ${x1.toFixed(1)} ${y0.toFixed(1)} ${x1.toFixed(1)} ${(y0 + r).toFixed(1)} V ${(y1 - r).toFixed(1)} Q ${x1.toFixed(1)} ${y1.toFixed(1)} ${(x1 - r).toFixed(1)} ${y1.toFixed(1)} H ${(x0 + r).toFixed(1)} Q ${x0.toFixed(1)} ${y1.toFixed(1)} ${x0.toFixed(1)} ${(y1 - r).toFixed(1)} V ${(y0 + r).toFixed(1)} Q ${x0.toFixed(1)} ${y0.toFixed(1)} ${(x0 + r).toFixed(1)} ${y0.toFixed(1)} Z`;
        }
        setAttrs(ent.platePath, {
          d: plateD,
          fill: tp.plateFill,
          stroke: tp.plateStroke,
          "stroke-width": 1
        });
      }
      for (const ent of stageNodes.values()) {
        const revealed = ent.spec.visible !== false && isRevealed(ent.id, ent.spec.group);
        const focused = isFocused(ent.id, ent.spec.group);
        const isMuted = ent.spec.state === "muted";
        const targetOp = revealed ? focused && !isMuted ? 1 : 0.36 : 0;
        const targetScale = revealed ? 1 : 0.94;
        ent.x = stepSpring(ent.x, ent.spec.x, safeDt, 210);
        ent.y = stepSpring(ent.y, ent.spec.y, safeDt, 210);
        ent.opacity = stepSpring(ent.opacity, targetOp, safeDt, 200);
        ent.scale = stepSpring(ent.scale, targetScale, safeDt, 210);
        const op = Math.max(0, Math.min(1, ent.opacity.value));
        ent.el.style.display = op < 0.01 ? "none" : "";
        if (op < 0.01) continue;
        const shape = ent.spec.shape ?? "tile";
        const w = shape === "circle" ? (ent.spec.r ?? 32) * 2 : ent.spec.w ?? 96;
        const h = shape === "circle" ? (ent.spec.r ?? 32) * 2 : ent.spec.h ?? 64;
        const cx = w * 0.5;
        const cy = h * 0.5;
        ent.el.setAttribute(
          "transform",
          `translate(${(ent.x.value + cx).toFixed(2)}, ${(ent.y.value + cy).toFixed(2)}) scale(${ent.scale.value.toFixed(4)}) translate(${(-cx).toFixed(2)}, ${(-cy).toFixed(2)})`
        );
        ent.el.setAttribute("opacity", op.toFixed(3));
        const isActive = ent.spec.state === "active";
        const acc = resolveAccent(ent.id, ent.spec.group, ent.spec.accent);
        const stroke = isActive && acc ? pal.accents[acc] : tp.tileStroke;
        const strokeW = isActive ? 1.75 : 1;
        if (shape === "circle") {
          ent.tileRect.style.display = "none";
          ent.tileHighlight.style.display = "none";
          setAttrs(ent.circleShape, {
            cx,
            cy,
            r: Math.max(8, (ent.spec.r ?? 32) - 1),
            fill: tp.tileFill,
            stroke,
            "stroke-width": strokeW
          });
          ent.circleShape.style.display = "";
        } else {
          ent.circleShape.style.display = "none";
          setAttrs(ent.tileRect, {
            x: 1,
            y: 1,
            width: w - 2,
            height: h - 2,
            fill: tp.tileFill,
            stroke,
            "stroke-width": strokeW
          });
          ent.tileRect.style.display = "";
          setAttrs(ent.tileHighlight, {
            x1: 9,
            y1: 2.3,
            x2: w - 9,
            y2: 2.3,
            stroke: tp.tileTopHighlight,
            "stroke-width": 1
          });
          ent.tileHighlight.style.display = "";
        }
        const hasSub = Boolean(ent.spec.sublabel);
        ent.valueText.textContent = String(ent.spec.value ?? ent.spec.label ?? ent.spec.title ?? ent.id ?? "");
        setAttrs(ent.valueText, {
          x: cx,
          y: hasSub ? h * 0.41 : cy,
          fill: tp.tileInk
        });
        if (hasSub) {
          ent.subText.textContent = ent.spec.sublabel;
          setAttrs(ent.subText, {
            x: cx,
            y: h * 0.72,
            fill: tp.tileSubInk
          });
          ent.subText.style.display = "";
        } else {
          ent.subText.style.display = "none";
        }
      }
      const activeArcEls = [];
      for (const ent of arcLinks.values()) {
        const revealed = ent.spec.visible !== false && isRevealed(ent.id, ent.spec.group);
        const focused = isFocused(ent.id, ent.spec.group);
        const targetOp = revealed ? focused ? 1 : 0.45 : 0;
        ent.opacity = stepSpring(ent.opacity, targetOp, safeDt, 210);
        const op = Math.max(0, Math.min(1, ent.opacity.value));
        const pFrom = resolveArcEndpoint(ent.spec.from, "_bottom");
        const pTo = resolveArcEndpoint(ent.spec.to, "_top");
        if (op < 0.01 || !pFrom || !pTo) {
          ent.el.style.display = "none";
          continue;
        }
        const bez = buildArcBezier(pFrom, pTo, ent.spec.curveDip);
        ent.midpoint = bez.midpoint;
        ent.el.style.display = "";
        ent.el.setAttribute("opacity", op.toFixed(3));
        const isActive = Boolean(ent.spec.active);
        const acc = resolveAccent(ent.id, ent.spec.group, ent.spec.accent) ?? "cobalt";
        const accentColor = pal.accents[acc];
        if (isActive) {
          activeArcEls.push(ent.el);
          const speed = ent.spec.pulseSpeed ?? 0.56;
          ent.pulsePhase = (ent.pulsePhase + safeDt * speed) % 1;
          setAttrs(ent.glowPath, {
            d: bez.d,
            stroke: accentColor,
            "stroke-width": 6,
            opacity: theme === "dark" ? 0.22 : 0.14
          });
          ent.glowPath.style.display = "";
          setAttrs(ent.strokePath, {
            d: bez.d,
            stroke: accentColor,
            "stroke-width": 2.2,
            opacity: 1
          });
          setAttrs(ent.startRing, {
            cx: pFrom.x,
            cy: pFrom.y,
            r: 3.2,
            fill: pal.bg,
            stroke: accentColor,
            "stroke-width": 1.6
          });
          setAttrs(ent.endRing, {
            cx: pTo.x,
            cy: pTo.y,
            r: 3.4,
            fill: pal.bg,
            stroke: accentColor,
            "stroke-width": 1.6
          });
          ent.startRing.style.display = "";
          ent.endRing.style.display = "";
          if (ent.spec.pulse !== false) {
            const pt = sampleCubicBezier(bez.p0, bez.p1, bez.p2, bez.p3, ent.pulsePhase);
            setAttrs(ent.pulseHalo, {
              cx: pt.x,
              cy: pt.y,
              fill: accentColor,
              opacity: theme === "dark" ? 0.42 : 0.28
            });
            setAttrs(ent.pulseCore, {
              cx: pt.x,
              cy: pt.y,
              fill: accentColor,
              stroke: "#ffffff",
              "stroke-width": 1.35
            });
            ent.pulseHalo.style.display = "";
            ent.pulseCore.style.display = "";
          } else {
            ent.pulseHalo.style.display = "none";
            ent.pulseCore.style.display = "none";
          }
        } else {
          ent.glowPath.style.display = "none";
          ent.pulseHalo.style.display = "none";
          ent.pulseCore.style.display = "none";
          setAttrs(ent.strokePath, {
            d: bez.d,
            stroke: tp.threadInactive,
            "stroke-width": 1.05,
            opacity: 1
          });
          setAttrs(ent.startRing, {
            cx: pFrom.x,
            cy: pFrom.y,
            r: 1.8,
            fill: tp.threadInactive,
            stroke: "none"
          });
          setAttrs(ent.endRing, {
            cx: pTo.x,
            cy: pTo.y,
            r: 1.8,
            fill: tp.threadInactive,
            stroke: "none"
          });
          ent.startRing.style.display = "";
          ent.endRing.style.display = "";
        }
      }
      for (const el2 of activeArcEls) {
        if (arcLinksLayer.lastChild !== el2) arcLinksLayer.appendChild(el2);
      }
      for (const ent of flowPipes.values()) {
        const revealed = ent.spec.visible !== false && isRevealed(ent.id, ent.spec.group);
        const focused = isFocused(ent.id, ent.spec.group);
        const targetOp = revealed ? focused ? 1 : 0.45 : 0;
        ent.opacity = stepSpring(ent.opacity, targetOp, safeDt, 200);
        const op = Math.max(0, Math.min(1, ent.opacity.value));
        const pFrom = resolveArcEndpoint(ent.spec.from, "_bottom");
        const pTo = resolveArcEndpoint(ent.spec.to, "_top");
        if (op < 0.01 || !pFrom || !pTo) {
          ent.el.style.display = "none";
          continue;
        }
        const geom = computeFlowPipeGeometry(pFrom, pTo, ent.spec.laneOffset ?? 0);
        ent.midpoint = geom.midpoint;
        const isActive = Boolean(ent.spec.active);
        const acc = resolveAccent(ent.id, ent.spec.group, ent.spec.accent) ?? "teal";
        const color = isActive ? pal.accents[acc] : tp.threadInactive;
        const rate = ent.spec.rate ?? 0.55;
        ent.phase = (ent.phase + safeDt * rate) % 1;
        ent.el.style.display = "";
        ent.el.setAttribute("opacity", op.toFixed(3));
        setAttrs(ent.trackPath, { d: geom.d, stroke: tp.pipeTrack, "stroke-width": 4.5 });
        setAttrs(ent.strokePath, { d: geom.d, stroke: color, "stroke-width": isActive ? 1.8 : 1.1 });
        if (ent.spec.arrowhead !== false) {
          setAttrs(ent.arrowPath, {
            d: geom.arrowPath,
            stroke: color,
            "stroke-width": isActive ? 1.9 : 1.25
          });
          ent.arrowPath.style.display = "";
        } else {
          ent.arrowPath.style.display = "none";
        }
        for (let i = 0; i < ent.beads.length; i++) {
          const bead = ent.beads[i];
          if (isActive && rate > 0) {
            const u = (ent.phase + i / ent.beads.length) % 1;
            const pt = sampleCubicBezier(geom.start, geom.p1, geom.p2, geom.end, u);
            setAttrs(bead, { cx: pt.x, cy: pt.y, fill: pal.accents[acc], opacity: 0.92 });
            bead.style.display = "";
          } else {
            bead.style.display = "none";
          }
        }
        const labelStr = formatFlowPipeLabel(ent.spec.label);
        if (labelStr) {
          ent.labelText.textContent = labelStr;
          setAttrs(ent.labelText, {
            x: geom.labelPos.x,
            y: geom.labelPos.y,
            fill: isActive ? pal.accents[acc] : tp.eyebrowInk
          });
          ent.labelText.style.display = "";
        } else {
          ent.labelText.style.display = "none";
        }
      }
      drawCanvasBackdrop(cam, scale);
    }
    function destroy() {
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      svg.remove();
    }
    resize();
    return {
      logicalSize,
      grid,
      svg,
      strip,
      track,
      arcLink,
      stageNode,
      flowPipe,
      upsertZone,
      upsertNode,
      upsertArrayRow,
      upsertConnector,
      upsertPacket,
      removeMissing,
      setFocus,
      setReveal,
      setCamera,
      goToCamera: setCamera,
      resetCamera,
      setTheme,
      resize,
      projectAnchor,
      getRegisteredIds,
      getCameraPresets,
      render,
      destroy
    };
  }

  // Users/nguyenletruong/.gemini/antigravity/brain/3de09570-ef25-4cd5-8e81-e093440a03f2/scratch/tactile_layer_flow.ts
  var SVG_NS2 = "http://www.w3.org/2000/svg";
  var ACCENT_MAP = {
    cobalt: { main: "#2563EB", softLight: "#EFF6FF", softDark: "rgba(37,99,235,0.22)", textDark: "#93C5FD" },
    blue: { main: "#2563EB", softLight: "#EFF6FF", softDark: "rgba(37,99,235,0.22)", textDark: "#93C5FD" },
    violet: { main: "#7C3AED", softLight: "#F5F3FF", softDark: "rgba(124,58,237,0.22)", textDark: "#C4B5FD" },
    purple: { main: "#7C3AED", softLight: "#F5F3FF", softDark: "rgba(124,58,237,0.22)", textDark: "#C4B5FD" },
    teal: { main: "#0D9488", softLight: "#F0FDFA", softDark: "rgba(13,148,136,0.22)", textDark: "#5EEAD4" },
    emerald: { main: "#059669", softLight: "#ECFDF5", softDark: "rgba(5,150,105,0.22)", textDark: "#6EE7B7" },
    green: { main: "#059669", softLight: "#ECFDF5", softDark: "rgba(5,150,105,0.22)", textDark: "#6EE7B7" },
    orange: { main: "#EA580C", softLight: "#FFF7ED", softDark: "rgba(234,88,12,0.22)", textDark: "#FDBA74" },
    amber: { main: "#D97706", softLight: "#FFFBEB", softDark: "rgba(217,119,6,0.22)", textDark: "#FCD34D" },
    gold: { main: "#CA8A04", softLight: "#FEFCE8", softDark: "rgba(202,138,4,0.22)", textDark: "#FDE047" },
    rose: { main: "#E11D48", softLight: "#FFF1F2", softDark: "rgba(225,29,72,0.22)", textDark: "#FDA4AF" },
    ember: { main: "#DC2626", softLight: "#FEF2F2", softDark: "rgba(220,38,38,0.22)", textDark: "#FCA5A5" },
    red: { main: "#DC2626", softLight: "#FEF2F2", softDark: "rgba(220,38,38,0.22)", textDark: "#FCA5A5" }
  };
  function getAccent(name) {
    const k = String(name || "cobalt").trim().toLowerCase();
    return ACCENT_MAP[k] || ACCENT_MAP.cobalt;
  }
  function el(tag, attrs, text) {
    const node = document.createElementNS(SVG_NS2, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v !== void 0 && v !== null && String(v) !== "NaN") {
          node.setAttribute(k, String(v));
        }
      }
    }
    if (text !== void 0) node.textContent = text;
    return node;
  }
  function wrapText(text, maxCharsPerLine, maxLines) {
    const words = String(text || "").trim().split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = "";
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (next.length > maxCharsPerLine && cur) {
        lines.push(cur);
        cur = w;
        if (lines.length >= maxLines - 1) break;
      } else {
        cur = next;
      }
    }
    if (cur && lines.length < maxLines) {
      const usedCount = lines.join(" ").split(/\s+/).filter(Boolean).length;
      const remaining = words.slice(usedCount).join(" ");
      if (remaining.length > maxCharsPerLine + 4) {
        lines.push(remaining.slice(0, maxCharsPerLine - 1).trimEnd() + "\u2026");
      } else {
        lines.push(remaining);
      }
    }
    return lines;
  }
  function detectDarkFromDom() {
    try {
      for (const node of [document.body, document.documentElement]) {
        if (!node) continue;
        const bg = window.getComputedStyle(node).backgroundColor || "";
        const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
        if (m) {
          const a = m[4] !== void 0 ? Number(m[4]) : 1;
          if (a < 0.05) continue;
          const lum = 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]);
          return lum < 135;
        }
      }
    } catch {
    }
    return false;
  }
  function readDomBgHex(fallbackDark) {
    try {
      const bg = window.getComputedStyle(document.body).backgroundColor || "";
      const m = bg.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/);
      if (m && (m[4] === void 0 || Number(m[4]) >= 0.5)) {
        return "#" + [Number(m[1]), Number(m[2]), Number(m[3])].map((n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, "0")).join("");
      }
    } catch {
    }
    return fallbackDark ? "#0B1222" : "#F8FAFC";
  }
  function createLayerFlow(target, spec) {
    const host = typeof target === "string" ? document.querySelector(target) : target;
    if (!host) return { setProgress: () => {
    }, update: () => {
    } };
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    host.style.overflow = "hidden";
    Array.from(host.querySelectorAll('[data-tactileviz-el="1"],[data-threeviz-el="1"]')).forEach((n) => n.remove());
    const isCinemaShell = Boolean(
      typeof window !== "undefined" && window.__CINEMA_SHELL__
    );
    let isDark = spec.theme === "dark" ? true : spec.theme === "light" ? false : detectDarkFromDom();
    let surfaceBg = isCinemaShell ? "transparent" : readDomBgHex(isDark);
    const layers = Array.isArray(spec.layers) && spec.layers.length > 0 ? spec.layers.slice(0, 8) : [];
    const baseSteps = Array.isArray(spec.steps) && spec.steps.length > 0 ? spec.steps : [];
    const variants = Array.isArray(spec.variants) && spec.variants.length > 0 ? spec.variants.slice(0, 4) : [{ name: "default", label: "\u0110\xF3ng g\xF3i (L7 \u2192 L1)", direction: "down", steps: baseSteps }];
    let activeVariantName = variants[0].name;
    const getActiveVariant = () => variants.find((v) => v.name === activeVariantName) || variants[0];
    const getActiveSteps = () => {
      const v = getActiveVariant();
      return Array.isArray(v.steps) && v.steps.length > 0 ? v.steps : baseSteps;
    };
    const svg = el("svg", {
      "data-tactileviz-el": "1",
      "data-threeviz-el": "1",
      "data-threeviz-overlay": "1",
      "data-vendor-viz": "TactileViz",
      class: "ec-svg ec-layer-flow",
      preserveAspectRatio: "xMidYMid meet"
    });
    svg.style.cssText = "position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;display:block;pointer-events:none;font-family:Inter,'Be Vietnam Pro',system-ui,-apple-system,sans-serif;";
    host.appendChild(svg);
    const hudBar = document.createElement("div");
    hudBar.setAttribute("data-tactileviz-el", "1");
    hudBar.setAttribute("data-threeviz-el", "1");
    hudBar.style.cssText = `position:absolute;top:6px;right:12px;display:${isCinemaShell ? "none" : "flex"};gap:8px;align-items:center;pointer-events:none;z-index:4;`;
    host.appendChild(hudBar);
    const postToParent = (payload) => {
      try {
        if (typeof window !== "undefined" && window.parent && window.parent !== window) {
          window.parent.postMessage(payload, "*");
        }
      } catch {
      }
    };
    let lastP = 0.05;
    let animClock = 0;
    let rafId = null;
    let lastTs = 0;
    const isHeadlessMp4 = typeof window !== "undefined" && (Boolean(window.__STUDIO_MP4_CAPTURE__) || /\bHeadlessChrome\b/i.test(navigator.userAgent || ""));
    const computePhaseStarts = (stepCount) => {
      const synced = typeof window !== "undefined" && Array.isArray(window.__SIM_PHASE_STARTS__) ? window.__SIM_PHASE_STARTS__ : null;
      if (synced && synced.length === stepCount) return synced;
      return Array.from({ length: stepCount }, (_, i) => i / Math.max(1, stepCount));
    };
    const renderFrame = (p, clockSec) => {
      const steps = getActiveSteps();
      if (!layers.length || !steps.length) return;
      const starts = computePhaseStarts(steps.length);
      const t = Math.max(0, Math.min(1, Number(p) || 0));
      let stepIdx = 0;
      for (let i = 0; i < steps.length; i++) {
        if (t >= (starts[i] ?? 0) - 2e-3) stepIdx = i;
      }
      const stepStart = starts[stepIdx] ?? 0;
      const stepEnd = stepIdx + 1 < starts.length ? starts[stepIdx + 1] : 1;
      const localP = Math.max(0, Math.min(1, (t - stepStart) / Math.max(0.01, stepEnd - stepStart)));
      const step = steps[stepIdx];
      const variant = getActiveVariant();
      const isUp = variant.direction === "up";
      const activeSet = new Set(step.activeLayers || []);
      const bg = surfaceBg;
      const cardBg = isDark ? "#151E31" : "#FFFFFF";
      const cardMuted = isDark ? "#101827" : "#F8FAFC";
      const stroke = isDark ? "rgba(148,163,184,0.22)" : "rgba(15,23,42,0.12)";
      const ink = isDark ? "#F8FAFC" : "#0F172A";
      const inkSub = isDark ? "#94A3B8" : "#475569";
      const inkMuted = isDark ? "#64748B" : "#64748B";
      const spineTrack = isDark ? "rgba(148,163,184,0.2)" : "rgba(15,23,42,0.10)";
      const stepAcc = getAccent(step.accent || layers.find((l) => l.id === step.focusLayer)?.accent);
      if (isCinemaShell) {
        let node = host;
        while (node) {
          node.style.setProperty("background", "transparent", "important");
          node.style.setProperty("background-color", "transparent", "important");
          node.style.setProperty("background-image", "none", "important");
          node = node.parentElement;
        }
        if (document.documentElement) {
          document.documentElement.style.setProperty("background", "transparent", "important");
          document.documentElement.style.setProperty("background-color", "transparent", "important");
          document.documentElement.style.setProperty("background-image", "none", "important");
        }
      } else {
        host.style.background = bg;
      }
      const hostW = host.clientWidth || 1120;
      const isPortrait = hostW < 600;
      const tel = step.telemetry || [
        { label: "\u0110\u01A0N V\u1ECA PDU", value: step.pduName },
        ...step.headerTag ? [{ label: "BI\u1EBEN \u0110\u1ED4I", value: step.headerTag }] : []
      ];
      if (isCinemaShell) {
        postToParent({ type: "sim:telemetry", items: tel });
      } else {
        hudBar.style.display = isPortrait ? "none" : "flex";
        hudBar.innerHTML = "";
        if (!isPortrait) {
          const pill = document.createElement("div");
          pill.style.cssText = `display:inline-flex;align-items:center;gap:8px;padding:4px 11px;border-radius:999px;font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;background:${isDark ? "rgba(15,23,42,0.86)" : "rgba(255,255,255,0.92)"};color:${ink};border:1px solid ${stroke};box-shadow:0 4px 14px rgba(0,0,0,0.06);`;
          pill.innerHTML = tel.map(
            (item) => `<span><span style="opacity:0.6;font-size:10px;margin-right:4px">${item.label}</span><strong>${item.value}</strong></span>`
          ).join('<span style="opacity:0.3">\xB7</span>');
          hudBar.appendChild(pill);
        }
      }
      const W = isPortrait ? 540 : 1120;
      const H = isPortrait ? 780 : 560;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const defs = el("defs");
      const pat = el("pattern", { id: "lf-dots", width: 28, height: 28, patternUnits: "userSpaceOnUse" });
      pat.appendChild(el("circle", { cx: 14, cy: 14, r: 1.15, fill: isDark ? "rgba(148,163,184,0.16)" : "rgba(15,23,42,0.08)" }));
      defs.appendChild(pat);
      const glow = el("filter", { id: "lf-glow", x: "-40%", y: "-40%", width: "180%", height: "180%" });
      glow.appendChild(el("feGaussianBlur", { stdDeviation: 4, result: "b" }));
      const merge = el("feMerge");
      merge.appendChild(el("feMergeNode", { in: "b" }));
      merge.appendChild(el("feMergeNode", { in: "SourceGraphic" }));
      glow.appendChild(merge);
      defs.appendChild(glow);
      svg.appendChild(defs);
      if (!isCinemaShell) {
        svg.appendChild(el("rect", { x: 0, y: 0, width: W, height: H, fill: bg }));
        svg.appendChild(el("rect", { x: 0, y: 0, width: W, height: H, fill: "url(#lf-dots)" }));
      }
      const n = layers.length;
      const stackX = isPortrait ? 18 : 24;
      const stackW = isPortrait ? 430 : 470;
      const stackTopY = isPortrait ? 34 : 52;
      const stackAvailH = isPortrait ? 356 : 488;
      const rowGap = isPortrait ? 6 : 10;
      const rowH = Math.floor((stackAvailH - rowGap * (n - 1)) / n);
      const spineX = isPortrait ? 492 : 542;
      svg.appendChild(
        el(
          "text",
          {
            x: stackX,
            y: stackTopY - 12,
            fill: inkMuted,
            "font-size": isPortrait ? 10 : 11,
            "font-weight": 800,
            "letter-spacing": "0.08em"
          },
          (spec.stackLabel || (isUp ? "B\xCAN NH\u1EACN \xB7 GI\u1EA2I G\xD3I (L1 \u2192 L7)" : "M\xD4 H\xCCNH 7 T\u1EA6NG \xB7 \u0110\xD3NG G\xD3I (L7 \u2192 L1)")).toUpperCase()
        )
      );
      const focusIdx = Math.max(
        0,
        layers.findIndex((l) => l.id === step.focusLayer || activeSet.has(l.id))
      );
      const activeIndices = layers.map((l, idx) => activeSet.has(l.id) ? idx : -1).filter((i) => i >= 0);
      const minActIdx = activeIndices.length ? Math.min(...activeIndices) : focusIdx;
      const maxActIdx = activeIndices.length ? Math.max(...activeIndices) : focusIdx;
      const startGlideIdx = isUp ? maxActIdx : minActIdx;
      const endGlideIdx = isUp ? minActIdx : maxActIdx;
      const glideIdx = startGlideIdx + (endGlideIdx - startGlideIdx) * Math.min(1, localP * 1.15);
      const rowCenterY = (idx) => stackTopY + idx * (rowH + rowGap) + rowH * 0.5;
      const topCenterY = rowCenterY(0);
      const botCenterY = rowCenterY(n - 1);
      const packetY = rowCenterY(glideIdx);
      const isLayerPassed = (idx) => isUp ? idx > maxActIdx : idx < minActIdx;
      layers.forEach((layer, idx) => {
        const y = stackTopY + idx * (rowH + rowGap);
        const cy = y + rowH * 0.5;
        const isAct = activeSet.has(layer.id);
        const passed = isLayerPassed(idx);
        const acc = getAccent(layer.accent);
        const fill = isAct ? isDark ? acc.softDark : acc.softLight : passed ? cardMuted : cardBg;
        const borderCol = isAct ? acc.main : stroke;
        const borderW = isAct ? 2.2 : 1.1;
        if (isAct && isDark) {
          svg.appendChild(
            el("rect", {
              x: stackX,
              y,
              width: stackW,
              height: rowH,
              rx: 12,
              fill: cardBg
            })
          );
        }
        svg.appendChild(
          el("rect", {
            x: stackX,
            y,
            width: stackW,
            height: rowH,
            rx: 12,
            fill,
            stroke: borderCol,
            "stroke-width": borderW,
            opacity: isAct ? 1 : passed ? 0.78 : 0.9
          })
        );
        svg.appendChild(
          el("rect", {
            x: stackX + 5,
            y: y + 7,
            width: isAct ? 5 : 3.5,
            height: rowH - 14,
            rx: 2.5,
            fill: acc.main,
            opacity: isAct ? 1 : passed ? 0.55 : 0.32
          })
        );
        const badgeW = isPortrait ? 34 : 38;
        const badgeH = Math.min(24, rowH - 16);
        svg.appendChild(
          el("rect", {
            x: stackX + 18,
            y: cy - badgeH / 2,
            width: badgeW,
            height: badgeH,
            rx: 7,
            fill: isAct ? acc.main : isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.06)"
          })
        );
        svg.appendChild(
          el(
            "text",
            {
              x: stackX + 18 + badgeW / 2,
              y: cy + 4,
              "text-anchor": "middle",
              "font-family": "ui-monospace,SFMono-Regular,Menlo,monospace",
              "font-size": isPortrait ? 11 : 12,
              "font-weight": 800,
              fill: isAct ? "#FFFFFF" : isDark ? acc.textDark : acc.main
            },
            layer.badge
          )
        );
        const textX = stackX + 18 + badgeW + 12;
        const hasRole = Boolean(layer.role && rowH >= 46);
        svg.appendChild(
          el(
            "text",
            {
              x: textX,
              y: hasRole ? y + rowH * 0.42 : cy + 4.5,
              "font-size": isPortrait ? 12.5 : 14.5,
              "font-weight": isAct ? 800 : 700,
              fill: ink
            },
            layer.name
          )
        );
        if (hasRole) {
          svg.appendChild(
            el(
              "text",
              {
                x: textX,
                y: y + rowH * 0.77,
                "font-size": isPortrait ? 10 : 11.5,
                "font-weight": 500,
                fill: isAct ? isDark ? "#E2E8F0" : "#334155" : inkSub
              },
              layer.role
            )
          );
        }
        if (layer.protocol) {
          const protoTxt = passed && !isAct ? `${layer.protocol} \u2713` : layer.protocol;
          const pW = Math.min(isPortrait ? 104 : 126, Math.max(66, protoTxt.length * 6.5 + 16));
          const pH = 22;
          const pX = stackX + stackW - pW - 10;
          svg.appendChild(
            el("rect", {
              x: pX,
              y: cy - pH / 2,
              width: pW,
              height: pH,
              rx: 11,
              fill: isAct ? isDark ? "rgba(15,23,42,0.75)" : "#FFFFFF" : isDark ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.04)",
              stroke: isAct ? acc.main : "transparent",
              "stroke-width": 1.2
            })
          );
          svg.appendChild(
            el(
              "text",
              {
                x: pX + pW / 2,
                y: cy + 3.5,
                "text-anchor": "middle",
                "font-family": "ui-monospace,SFMono-Regular,Menlo,monospace",
                "font-size": isPortrait ? 9.5 : 10.5,
                "font-weight": 700,
                fill: isAct ? isDark ? acc.textDark : acc.main : passed ? "#059669" : inkMuted
              },
              protoTxt
            )
          );
        }
        const tapStartX = stackX + stackW + 2;
        svg.appendChild(
          el("line", {
            x1: tapStartX,
            y1: cy,
            x2: spineX,
            y2: cy,
            stroke: isAct ? acc.main : spineTrack,
            "stroke-width": isAct ? 2.6 : 1.2,
            "stroke-dasharray": isAct ? "none" : "4 4"
          })
        );
        if (Math.abs(cy - packetY) >= 18) {
          svg.appendChild(
            el("circle", {
              cx: spineX,
              cy,
              r: isAct ? 5.5 : 3.2,
              fill: isAct ? acc.main : passed ? "#10B981" : isDark ? "#334155" : "#CBD5E1"
            })
          );
        }
      });
      svg.appendChild(
        el("line", {
          x1: spineX,
          y1: topCenterY,
          x2: spineX,
          y2: botCenterY,
          stroke: spineTrack,
          "stroke-width": 4,
          "stroke-linecap": "round"
        })
      );
      const trailStartY = isUp ? botCenterY : topCenterY;
      svg.appendChild(
        el("line", {
          x1: spineX,
          y1: trailStartY,
          x2: spineX,
          y2: packetY,
          stroke: stepAcc.main,
          "stroke-width": 4.5,
          "stroke-linecap": "round"
        })
      );
      for (let b = 0; b < 3; b++) {
        const frac = ((clockSec * 0.65 + b / 3) % 1 + 1) % 1;
        const by = trailStartY + (packetY - trailStartY) * frac;
        if (Math.abs(by - packetY) < 19) continue;
        svg.appendChild(
          el("circle", {
            cx: spineX,
            cy: by,
            r: 3.5,
            fill: "#FFFFFF",
            stroke: stepAcc.main,
            "stroke-width": 2,
            filter: "url(#lf-glow)"
          })
        );
      }
      const capW = isPortrait ? 52 : 58;
      const capH = 26;
      svg.appendChild(
        el("rect", {
          x: spineX - capW / 2,
          y: packetY - capH / 2,
          width: capW,
          height: capH,
          rx: 13,
          fill: stepAcc.main,
          stroke: "#FFFFFF",
          "stroke-width": 2,
          filter: "url(#lf-glow)"
        })
      );
      svg.appendChild(
        el(
          "text",
          {
            x: spineX,
            y: packetY + 4,
            "text-anchor": "middle",
            "font-family": "ui-monospace,SFMono-Regular,Menlo,monospace",
            "font-size": 10.5,
            "font-weight": 800,
            fill: "#FFFFFF"
          },
          step.packetTag.slice(0, 7)
        )
      );
      const inspX = isPortrait ? 18 : 596;
      const inspW = isPortrait ? 504 : 500;
      const card1Y = isPortrait ? 410 : 52;
      const card1H = isPortrait ? 116 : 162;
      const card2Y = isPortrait ? 538 : 230;
      const card2H = isPortrait ? 112 : 166;
      const card3Y = isPortrait ? 662 : 412;
      const card3H = isPortrait ? 102 : 128;
      if (!isPortrait) {
        const bridgeY = Math.max(card1Y + 28, Math.min(card2Y + 80, packetY));
        svg.appendChild(
          el("path", {
            d: `M${spineX + capW / 2 + 2},${packetY.toFixed(1)} C${(spineX + 42).toFixed(1)},${packetY.toFixed(1)} ${(inspX - 24).toFixed(1)},${bridgeY.toFixed(1)} ${inspX - 4},${bridgeY.toFixed(1)}`,
            fill: "none",
            stroke: stepAcc.main,
            "stroke-width": 2.4,
            "stroke-dasharray": "6 4"
          })
        );
        svg.appendChild(el("circle", { cx: inspX - 3, cy: bridgeY, r: 4, fill: stepAcc.main }));
      }
      svg.appendChild(
        el("rect", {
          x: inspX,
          y: card1Y,
          width: inspW,
          height: card1H,
          rx: 16,
          fill: cardBg,
          stroke: stepAcc.main,
          "stroke-width": 1.8
        })
      );
      svg.appendChild(
        el("rect", {
          x: inspX,
          y: card1Y,
          width: inspW,
          height: 6,
          rx: 3,
          fill: stepAcc.main
        })
      );
      const stepChipText = `B\u01AF\u1EDAC ${stepIdx + 1}/${steps.length} \xB7 ${step.pduName.toUpperCase()}`;
      svg.appendChild(
        el(
          "text",
          {
            x: inspX + 18,
            y: card1Y + 28,
            "font-family": "ui-monospace,SFMono-Regular,Menlo,monospace",
            "font-size": 10.5,
            "font-weight": 800,
            fill: isDark ? stepAcc.textDark : stepAcc.main,
            "letter-spacing": "0.06em"
          },
          stepChipText
        )
      );
      if (step.headerTag) {
        const htW = Math.min(185, Math.max(82, step.headerTag.length * 6.8 + 20));
        const htX = inspX + inspW - htW - 14;
        svg.appendChild(
          el("rect", {
            x: htX,
            y: card1Y + 14,
            width: htW,
            height: 22,
            rx: 11,
            fill: isDark ? stepAcc.softDark : stepAcc.softLight,
            stroke: stepAcc.main,
            "stroke-width": 1.1
          })
        );
        svg.appendChild(
          el(
            "text",
            {
              x: htX + htW / 2,
              y: card1Y + 28.5,
              "text-anchor": "middle",
              "font-family": "ui-monospace,SFMono-Regular,Menlo,monospace",
              "font-size": 10.5,
              "font-weight": 800,
              fill: isDark ? stepAcc.textDark : stepAcc.main
            },
            step.headerTag
          )
        );
      }
      svg.appendChild(
        el(
          "text",
          {
            x: inspX + 18,
            y: card1Y + (isPortrait ? 50 : 58),
            "font-size": isPortrait ? 14 : 17.5,
            "font-weight": 800,
            fill: ink
          },
          step.title.length > 50 ? step.title.slice(0, 49) + "\u2026" : step.title
        )
      );
      const descLines = wrapText(step.description, isPortrait ? 58 : 54, isPortrait ? 2 : 3);
      descLines.forEach((line, li) => {
        svg.appendChild(
          el(
            "text",
            {
              x: inspX + 18,
              y: card1Y + (isPortrait ? 72 : 86) + li * (isPortrait ? 17 : 22),
              "font-size": isPortrait ? 11.5 : 13.5,
              "font-weight": 500,
              fill: inkSub
            },
            line
          )
        );
      });
      svg.appendChild(
        el("rect", {
          x: inspX,
          y: card2Y,
          width: inspW,
          height: card2H,
          rx: 16,
          fill: cardBg,
          stroke,
          "stroke-width": 1.3
        })
      );
      svg.appendChild(
        el(
          "text",
          {
            x: inspX + 18,
            y: card2Y + 24,
            "font-family": "ui-monospace,SFMono-Regular,Menlo,monospace",
            "font-size": 10.5,
            "font-weight": 800,
            fill: inkMuted,
            "letter-spacing": "0.07em"
          },
          (spec.pduLabel || (isUp ? "B\xD3C T\xC1CH HEADER T\u1EEANG T\u1EA6NG (DECAPSULATION)" : "\u0110\xD3NG G\xD3I HEADER TR\u1EF0C TI\u1EBEP (LIVE PDU)")).toUpperCase()
        )
      );
      const blocks = Array.isArray(step.pduBlocks) && step.pduBlocks.length > 0 ? step.pduBlocks : [{ tag: "DATA", detail: "Payload", accent: "cobalt" }];
      const padX = 18;
      const bGap = 8;
      const innerW = inspW - padX * 2;
      const totalWeight = blocks.reduce((acc, b) => acc + (b.tag === "DATA" ? 1.7 : 1), 0);
      const barY = card2Y + (isPortrait ? 38 : 48);
      const barH = isPortrait ? 44 : 68;
      let curX = inspX + padX;
      blocks.forEach((blk) => {
        const weight = blk.tag === "DATA" ? 1.7 : 1;
        const bw = Math.max(54, (innerW - bGap * (blocks.length - 1)) * weight / totalWeight);
        const bAcc = getAccent(blk.accent);
        const isNew = Boolean(blk.highlight);
        const popY = isNew ? -4 : 0;
        svg.appendChild(
          el("rect", {
            x: curX,
            y: barY + popY,
            width: bw,
            height: barH,
            rx: 10,
            fill: isNew ? bAcc.main : isDark ? bAcc.softDark : bAcc.softLight,
            stroke: bAcc.main,
            "stroke-width": isNew ? 2.2 : 1.4
          })
        );
        svg.appendChild(
          el(
            "text",
            {
              x: curX + bw / 2,
              y: barY + popY + (blk.detail ? barH * 0.44 : barH * 0.56),
              "text-anchor": "middle",
              "font-family": "ui-monospace,SFMono-Regular,Menlo,monospace",
              "font-size": isPortrait ? 12 : 14.5,
              "font-weight": 800,
              fill: isNew ? "#FFFFFF" : isDark ? bAcc.textDark : bAcc.main
            },
            blk.tag
          )
        );
        if (blk.detail) {
          svg.appendChild(
            el(
              "text",
              {
                x: curX + bw / 2,
                y: barY + popY + barH * 0.78,
                "text-anchor": "middle",
                "font-family": "ui-monospace,SFMono-Regular,Menlo,monospace",
                "font-size": isPortrait ? 9.5 : 10.5,
                "font-weight": 700,
                fill: isNew ? "rgba(255,255,255,0.92)" : inkSub
              },
              blk.detail
            )
          );
        }
        curX += bw + bGap;
      });
      const brY = barY + barH + (isPortrait ? 10 : 16);
      svg.appendChild(
        el("path", {
          d: `M${inspX + padX},${brY - 4} L${inspX + padX},${brY + 3} L${inspX + inspW - padX},${brY + 3} L${inspX + inspW - padX},${brY - 4}`,
          fill: "none",
          stroke: stepAcc.main,
          "stroke-width": 1.6,
          opacity: 0.75
        })
      );
      svg.appendChild(
        el(
          "text",
          {
            x: inspX + inspW / 2,
            y: brY + (isPortrait ? 16 : 21),
            "text-anchor": "middle",
            "font-size": isPortrait ? 11.5 : 13,
            "font-weight": 800,
            fill: isDark ? stepAcc.textDark : stepAcc.main
          },
          `\u0110\u01A1n v\u1ECB d\u1EEF li\u1EC7u (PDU): ${step.pduName}`
        )
      );
      const sigOn = Boolean(step.signalActive);
      const wireAcc = sigOn ? getAccent("emerald") : getAccent("cobalt");
      svg.appendChild(
        el("rect", {
          x: inspX,
          y: card3Y,
          width: inspW,
          height: card3H,
          rx: 16,
          fill: sigOn ? isDark ? "#0D2622" : "#ECFDF5" : cardMuted,
          stroke: sigOn ? wireAcc.main : stroke,
          "stroke-width": sigOn ? 1.8 : 1.2
        })
      );
      svg.appendChild(
        el(
          "text",
          {
            x: inspX + 18,
            y: card3Y + 23,
            "font-family": "ui-monospace,SFMono-Regular,Menlo,monospace",
            "font-size": 10.5,
            "font-weight": 800,
            fill: sigOn ? isDark ? "#6EE7B7" : "#047857" : inkMuted,
            "letter-spacing": "0.07em"
          },
          (step.signalLabel || spec.wireLabel || "K\xCANH TRUY\u1EC0N V\u1EACT L\xDD \xB7 T\xCDN HI\u1EC6U BIT 0 & 1").toUpperCase()
        )
      );
      const waveX0 = inspX + 20;
      const waveW = inspW - 40;
      const waveMidY = card3Y + (isPortrait ? 64 : 78);
      const waveAmp = isPortrait ? 14 : 19;
      svg.appendChild(
        el("line", {
          x1: waveX0,
          y1: waveMidY,
          x2: waveX0 + waveW,
          y2: waveMidY,
          stroke: isDark ? "rgba(148,163,184,0.22)" : "rgba(15,23,42,0.12)",
          "stroke-width": 1.2,
          "stroke-dasharray": "4 4"
        })
      );
      if (sigOn) {
        const BITS = [1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1];
        const bitCount = isPortrait ? 12 : 16;
        const bitW = waveW / bitCount;
        const shift = Math.floor(clockSec * 3.5);
        let d = "";
        for (let i = 0; i < bitCount; i++) {
          const bit = BITS[(i + shift) % BITS.length];
          const x1 = waveX0 + i * bitW;
          const x2 = x1 + bitW;
          const y = bit ? waveMidY - waveAmp : waveMidY + waveAmp;
          d += i === 0 ? `M${x1.toFixed(1)},${y.toFixed(1)}` : ` L${x1.toFixed(1)},${y.toFixed(1)}`;
          d += ` L${x2.toFixed(1)},${y.toFixed(1)}`;
          svg.appendChild(
            el(
              "text",
              {
                x: (x1 + bitW * 0.5).toFixed(1),
                y: (bit ? waveMidY - waveAmp - 6 : waveMidY + waveAmp + 13).toFixed(1),
                "text-anchor": "middle",
                "font-family": "ui-monospace,SFMono-Regular,Menlo,monospace",
                "font-size": 10.5,
                "font-weight": 800,
                fill: bit ? isDark ? "#34D399" : "#059669" : inkSub
              },
              String(bit)
            )
          );
        }
        svg.appendChild(
          el("path", {
            d,
            fill: "none",
            stroke: isDark ? "#34D399" : "#059669",
            "stroke-width": 2.8,
            "stroke-linejoin": "round",
            "stroke-linecap": "round"
          })
        );
        const px = waveX0 + (clockSec * 0.45 % 1 + 1) % 1 * waveW;
        svg.appendChild(
          el("circle", {
            cx: px.toFixed(1),
            cy: waveMidY,
            r: 4.5,
            fill: "#10B981",
            stroke: "#FFFFFF",
            "stroke-width": 1.6,
            filter: "url(#lf-glow)"
          })
        );
      } else {
        const pct = Math.min(1, (stepIdx + 0.5) / Math.max(1, steps.length));
        svg.appendChild(
          el("line", {
            x1: waveX0,
            y1: waveMidY,
            x2: (waveX0 + waveW * pct).toFixed(1),
            y2: waveMidY,
            stroke: stepAcc.main,
            "stroke-width": 3,
            "stroke-linecap": "round",
            opacity: 0.6
          })
        );
        svg.appendChild(
          el(
            "text",
            {
              x: inspX + inspW / 2,
              y: waveMidY + 24,
              "text-anchor": "middle",
              "font-size": isPortrait ? 11 : 12,
              "font-weight": 600,
              fill: inkSub
            },
            isUp ? "\u0110\xE3 thu nh\u1EADn t\xEDn hi\u1EC7u t\u1EEB c\xE1p v\u1EADt l\xFD \u2192 \u0111ang b\xF3c t\xE1ch ng\u01B0\u1EE3c l\xEAn t\u1EA7ng 7" : "\u0110ang \u0111\xF3ng g\xF3i c\xE1c l\u1EDBp Header \u2014 chu\u1EA9n b\u1ECB chuy\u1EC3n xu\u1ED1ng t\u1EA7ng V\u1EADt l\xFD (Bit 0/1)"
          )
        );
      }
    };
    const applyProgress = (p) => {
      lastP = Math.max(0, Math.min(1, Number(p) || 0));
      animClock = lastP * (spec.durationSec || 24);
      renderFrame(lastP, animClock);
    };
    const SURFACE_MAP = {
      white: { dark: false, bg: "#F8FAFC" },
      light: { dark: false, bg: "#F8FAFC" },
      cream: { dark: false, bg: "#F6F5F0" },
      dark: { dark: true, bg: "#111317" },
      navy: { dark: true, bg: "#0B1222" }
    };
    const setTheme = (surface) => {
      const s = SURFACE_MAP[surface] || SURFACE_MAP.white;
      isDark = s.dark;
      surfaceBg = isCinemaShell ? "transparent" : s.bg;
      renderFrame(lastP, animClock);
    };
    const setVariant = (name) => {
      const found = variants.find((v) => v.name === name);
      if (!found) return;
      activeVariantName = found.name;
      renderFrame(lastP, animClock);
      publishMeta();
    };
    const getMeta = () => ({
      is3d: false,
      isTactile: true,
      title: spec.title || "",
      theme: isDark ? "dark" : "light",
      variants: variants.map((v) => ({ name: v.name, label: v.label, defaults: {} })),
      activeVariant: activeVariantName,
      controls: [],
      params: {},
      inferredCount: 0
    });
    const publishMeta = () => postToParent({ type: "sim:meta", ...getMeta() });
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(() => renderFrame(lastP, animClock)).observe(host);
    }
    if (typeof window !== "undefined") {
      window.__SIM_CTRL__ = {
        setTheme,
        resetCamera: () => renderFrame(lastP, animClock),
        setVariant,
        setParam: () => {
        },
        getMeta
      };
      window.addEventListener("message", (ev) => {
        const msg = ev.data;
        if (!msg || typeof msg !== "object") return;
        if (msg.type === "sim:setTheme" && (msg.theme === "light" || msg.theme === "dark" || msg.theme === "white" || msg.theme === "navy" || msg.theme === "cream")) {
          setTheme(msg.theme);
        } else if (msg.type === "sim:setVariant" && typeof msg.variant === "string") {
          setVariant(msg.variant);
        } else if (msg.type === "sim:requestMeta") {
          publishMeta();
        }
      });
    }
    if (!isHeadlessMp4 && typeof requestAnimationFrame !== "undefined") {
      const tick = (ts) => {
        const dt = lastTs ? Math.min(0.05, Math.max(8e-3, (ts - lastTs) / 1e3)) : 0.016;
        lastTs = ts;
        animClock += dt;
        renderFrame(lastP, animClock);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }
    applyProgress(0.05);
    publishMeta();
    return {
      setProgress: applyProgress,
      update: applyProgress,
      setTheme,
      setVariant,
      getMeta,
      destroy: () => {
        if (rafId !== null) cancelAnimationFrame(rafId);
      }
    };
  }

  // Users/nguyenletruong/.gemini/antigravity/brain/3de09570-ef25-4cd5-8e81-e093440a03f2/scratch/tactile_entry.ts
  function resolveContainer(target) {
    if (!target) return null;
    if (typeof target === "string") return document.querySelector(target);
    return target;
  }
  function detectDarkFromDom2() {
    try {
      for (const el2 of [document.body, document.documentElement]) {
        if (!el2) continue;
        const bg = window.getComputedStyle(el2).backgroundColor || "";
        const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
        if (m) {
          const a = m[4] !== void 0 ? Number(m[4]) : 1;
          if (a < 0.05) continue;
          const lum = 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]);
          return lum < 135;
        }
      }
    } catch {
    }
    return false;
  }
  function normalizeAccentName(raw) {
    const s = String(raw ?? "").trim().toLowerCase();
    if (s === "orange" || s === "cobalt" || s === "ember" || s === "teal" || s === "gold") return s;
    if (/^(?:blue|indigo|sky|navy|purple|violet|slate|gray|grey|steel|primary)$/.test(s)) return "cobalt";
    if (/^(?:teal|emerald|green|mint|cyan|lime|jade|success|ok)$/.test(s)) return "teal";
    if (/^(?:red|rose|crimson|pink|coral|maroon|danger|error|warn|alert)$/.test(s)) return "ember";
    if (/^(?:amber|yellow|ochre|brass|mustard|cream)$/.test(s)) return "gold";
    if (/^(?:tangerine|vermilion|rust|terracotta|peach|accent)$/.test(s)) return "orange";
    const hm = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
    if (hm) {
      const hex = hm[1].length === 3 ? hm[1][0] + hm[1][0] + hm[1][1] + hm[1][1] + hm[1][2] + hm[1][2] : hm[1];
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (b >= r && b >= g) return "cobalt";
      if (g >= r && g >= b) return "teal";
      if (r > 190 && g > 140 && b < 90) return "gold";
      if (r > 190 && g > 70 && b < 80) return "orange";
      return "ember";
    }
    return "cobalt";
  }
  function wrapPaletteSafely() {
    for (const mode of ["light", "dark"]) {
      const pal = THEME_PALETTES[mode];
      if (!pal) continue;
      const rawAccents = { ...pal.accents };
      const rawTints = { ...pal.accentTints };
      const rawCardFill = { ...pal.cardFill };
      pal.accents = new Proxy(rawAccents, {
        get(target, prop) {
          if (typeof prop !== "string") return Reflect.get(target, prop);
          if (prop in target) return target[prop];
          if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(prop.trim())) return prop.trim();
          return target[normalizeAccentName(prop)] ?? target.cobalt;
        }
      });
      pal.accentTints = new Proxy(rawTints, {
        get(target, prop) {
          if (typeof prop !== "string") return Reflect.get(target, prop);
          if (prop in target) return target[prop];
          return target[normalizeAccentName(prop)] ?? target.cobalt;
        }
      });
      pal.cardFill = new Proxy(rawCardFill, {
        get(target, prop) {
          if (typeof prop !== "string") return Reflect.get(target, prop);
          if (prop in target) return target[prop];
          return target.clayLight;
        }
      });
    }
  }
  wrapPaletteSafely();
  function resolveAccentCss(accent) {
    if (!accent) return "#E05A1E";
    const trimmed = String(accent).trim();
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(trimmed) || /^rgba?\(/i.test(trimmed)) return trimmed;
    const key = normalizeAccentName(trimmed);
    const map = {
      orange: "#E05A1E",
      cobalt: "#2563EB",
      ember: "#EF4444",
      teal: "#0D9488",
      gold: "#D69624"
    };
    return map[key] || "#2563EB";
  }
  function applySurfacePalette(surface) {
    if (surface === "dark") {
      THEME_PALETTES.dark.bg = "#111317";
      THEME_PALETTES.dark.bgInner = "#181C23";
      THEME_PALETTES.dark.bgOuter = "#0B0D10";
      return "dark";
    }
    if (surface === "navy") {
      THEME_PALETTES.dark.bg = "#0B1222";
      THEME_PALETTES.dark.bgInner = "#111C35";
      THEME_PALETTES.dark.bgOuter = "#070D19";
      return "dark";
    }
    if (surface === "cream") {
      THEME_PALETTES.light.bg = "#F6F5F0";
      THEME_PALETTES.light.bgInner = "#FAF9F5";
      THEME_PALETTES.light.bgOuter = "#ECEBE4";
      return "light";
    }
    THEME_PALETTES.light.bg = "#F8FAFC";
    THEME_PALETTES.light.bgInner = "#FFFFFF";
    THEME_PALETTES.light.bgOuter = "#EFF3F8";
    return "light";
  }
  function createStage(containerOrSel, opts = {}) {
    const container = resolveContainer(containerOrSel);
    if (!container) return null;
    const isCanvasTarget = container.tagName.toLowerCase() === "canvas";
    const host = isCanvasTarget ? container.parentElement || document.body : container;
    const cs = window.getComputedStyle(host);
    if (!cs || cs.position === "static") host.style.position = "relative";
    host.style.overflow = "hidden";
    if (!host.clientWidth || host.clientWidth < 180) host.style.width = "100%";
    const curMinH = parseFloat(cs && cs.minHeight || "0") || 0;
    if (curMinH < 220 && host.clientHeight < 220) {
      host.style.minHeight = "300px";
    }
    let canvas;
    if (isCanvasTarget) {
      canvas = container;
      canvas.setAttribute("data-tactileviz-el", "1");
    } else {
      Array.from(host.querySelectorAll('[data-tactileviz-el="1"], svg.ec-svg')).forEach((el2) => el2.remove());
      canvas = document.createElement("canvas");
      canvas.setAttribute("data-tactileviz-el", "1");
      canvas.setAttribute("data-tactileviz", "1");
      canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
      host.appendChild(canvas);
    }
    const isCinemaShell = Boolean(
      typeof window !== "undefined" && window.__CINEMA_SHELL__
    );
    let isDark = opts.theme === "dark" ? true : opts.theme === "light" ? false : detectDarkFromDom2();
    const initialMode = applySurfacePalette(isDark ? "dark" : "white");
    if (!isCinemaShell) {
      try {
        const domBg = typeof document !== "undefined" ? window.getComputedStyle(document.body).backgroundColor || "" : "";
        const m = domBg.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/);
        if (m && (m[4] === void 0 || Number(m[4]) >= 0.5)) {
          const hexStr = "#" + [Number(m[1]), Number(m[2]), Number(m[3])].map((n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, "0")).join("");
          THEME_PALETTES[initialMode].bg = hexStr;
          THEME_PALETTES[initialMode].bgInner = hexStr;
          THEME_PALETTES[initialMode].bgOuter = hexStr;
        }
      } catch {
      }
    }
    const rawStage = createEditorialStage(canvas, {
      width: opts.width ?? 1120,
      height: opts.height ?? 620,
      grid: opts.grid ?? 16,
      theme: initialMode,
      cameraPresets: opts.cameraPresets,
      initialCamera: opts.initialCamera ?? "overview"
    });
    rawStage.svg.setAttribute("data-threeviz-overlay", "1");
    rawStage.svg.setAttribute("data-tactileviz-el", "1");
    rawStage.svg.setAttribute("data-vendor-viz", "TactileViz");
    rawStage.svg.style.cssText = "position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;pointer-events:none;overflow:hidden;z-index:2;";
    const hasOuterTitle = Boolean(document.querySelector(".h5-title"));
    const hudBar = document.createElement("div");
    hudBar.setAttribute("data-tactileviz-el", "1");
    hudBar.setAttribute("data-threeviz-el", "1");
    hudBar.style.cssText = `position:absolute;top:0;left:0;right:0;padding:8px 12px;display:${isCinemaShell ? "none" : "flex"};flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:6px;pointer-events:none;z-index:4;box-sizing:border-box;`;
    host.appendChild(hudBar);
    const leftHud = document.createElement("div");
    leftHud.style.cssText = "display:flex;flex-direction:column;gap:2px;min-width:0;max-width:100%;";
    const rightHud = document.createElement("div");
    rightHud.style.cssText = "display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px;max-width:100%;margin-left:auto;";
    hudBar.appendChild(leftHud);
    hudBar.appendChild(rightHud);
    let titlePill = null;
    if (opts.title && !hasOuterTitle) {
      titlePill = document.createElement("div");
      titlePill.style.cssText = `font-size:11.5px;font-weight:800;letter-spacing:0.02em;padding:3px 10px;border-radius:999px;background:${isDark ? "rgba(17,19,23,0.78)" : "rgba(255,255,255,0.88)"};color:${isDark ? "#F1F5F9" : "#18181B"};border:1px solid ${isDark ? "rgba(255,255,255,0.14)" : "rgba(24,24,27,0.12)"};max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;width:fit-content;`;
      titlePill.textContent = opts.title;
      leftHud.appendChild(titlePill);
    }
    let codeEl = null;
    let codeRows = [];
    let codeNoteEl = null;
    let lastCodeLine = -1;
    let lastCodeNote;
    const applyCodeTheme = () => {
      if (!codeEl) return;
      codeEl.style.background = isDark ? "rgba(15, 23, 42, 0.88)" : "rgba(255, 255, 255, 0.92)";
      codeEl.style.borderColor = isDark ? "rgba(148, 163, 184, 0.24)" : "rgba(15, 23, 42, 0.14)";
      codeEl.style.color = isDark ? "#E2E8F0" : "#1E293B";
      if (lastCodeLine >= 0) setCodeLine(lastCodeLine, lastCodeNote);
    };
    const setCodeLines = (cfg) => {
      if (codeEl) {
        codeEl.remove();
        codeEl = null;
        codeRows = [];
        codeNoteEl = null;
      }
      if (!cfg || !Array.isArray(cfg.lines) || !cfg.lines.length) return;
      codeEl = document.createElement("div");
      codeEl.setAttribute("data-tactileviz-el", "1");
      codeEl.setAttribute("data-threeviz-el", "1");
      codeEl.setAttribute("data-tactile-code-hud", "1");
      codeEl.style.cssText = `position:absolute;left:12px;bottom:${isCinemaShell ? "14px" : "10px"};max-width:255px;padding:6px 9px;border-radius:11px;border:1px solid;backdrop-filter:blur(8px);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:9.8px;line-height:1.38;pointer-events:none;z-index:4;box-shadow:0 6px 20px rgba(0,0,0,0.10);`;
      if (cfg.title) {
        const hdr = document.createElement("div");
        hdr.style.cssText = "font-size:9px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;opacity:0.62;margin-bottom:3px;";
        hdr.textContent = cfg.title;
        codeEl.appendChild(hdr);
      }
      codeRows = cfg.lines.slice(0, 7).map((ln, idx) => {
        const row = document.createElement("div");
        row.style.cssText = "padding:1.5px 6px;border-radius:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background 0.15s;";
        row.textContent = `${idx + 1}. ${ln}`;
        codeEl.appendChild(row);
        return row;
      });
      codeNoteEl = document.createElement("div");
      codeNoteEl.style.cssText = "margin-top:4px;font-size:10px;font-weight:700;display:none;";
      codeEl.appendChild(codeNoteEl);
      applyCodeTheme();
      host.appendChild(codeEl);
    };
    const setCodeLine = (idx, note) => {
      lastCodeLine = idx;
      lastCodeNote = note;
      if (!codeEl) return;
      codeEl.style.display = (host.clientWidth || 640) < 580 ? "none" : "block";
      codeRows.forEach((row, i) => {
        const act = i === idx;
        row.style.background = act ? isDark ? "rgba(59,130,246,0.28)" : "rgba(37,99,235,0.12)" : "transparent";
        row.style.fontWeight = act ? "800" : "500";
        row.style.opacity = act ? "1" : "0.66";
      });
      if (codeNoteEl) {
        if (note) {
          codeNoteEl.textContent = `\u2192 ${note}`;
          codeNoteEl.style.display = "block";
          codeNoteEl.style.color = isDark ? "#60A5FA" : "#2563EB";
        } else {
          codeNoteEl.style.display = "none";
        }
      }
    };
    const packetLayer = document.createElementNS("http://www.w3.org/2000/svg", "g");
    packetLayer.setAttribute("class", "ec-packet-pills");
    (rawStage.svg.querySelector("g.ec-world") || rawStage.svg).appendChild(packetLayer);
    const labeledPipes = /* @__PURE__ */ new Map();
    const origFlowPipe = rawStage.flowPipe.bind(rawStage);
    const origRemoveMissing = rawStage.removeMissing.bind(rawStage);
    let packetClock = 0;
    const renderPacketPills = (dt = 0) => {
      packetClock += dt;
      while (packetLayer.firstChild) packetLayer.removeChild(packetLayer.firstChild);
      for (const lp of labeledPipes.values()) {
        if (!lp.active || !lp.packetLabel) continue;
        const u = 0.36 + ((packetClock * 0.24 * lp.speed + lp.phase) % 1 + 1) % 1 * 0.28;
        const dx = lp.to[0] - lp.from[0];
        const dy = lp.to[1] - lp.from[1];
        const len = Math.hypot(dx, dy) || 1;
        const isHoriz = Math.abs(dx) >= Math.abs(dy);
        const px = isHoriz ? lp.from[0] + dx * u : lp.from[0] + dx * u + lp.laneOffset;
        const py = isHoriz ? lp.from[1] + dy * u + lp.laneOffset : lp.from[1] + dy * u;
        const acc = resolveAccentCss(lp.accent);
        const pw = Math.max(54, Math.min(124, lp.packetLabel.length * 6.8 + 18));
        const ph = 20;
        const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
        const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        rect.setAttribute("x", (px - pw / 2).toFixed(1));
        rect.setAttribute("y", (py - ph / 2).toFixed(1));
        rect.setAttribute("width", pw.toFixed(1));
        rect.setAttribute("height", String(ph));
        rect.setAttribute("rx", "10");
        rect.setAttribute("fill", isDark ? "#0F172A" : "#FFFFFF");
        rect.setAttribute("stroke", acc);
        rect.setAttribute("stroke-width", "1.6");
        g.appendChild(rect);
        const txt = document.createElementNS("http://www.w3.org/2000/svg", "text");
        txt.setAttribute("x", px.toFixed(1));
        txt.setAttribute("y", (py + 3.5).toFixed(1));
        txt.setAttribute("text-anchor", "middle");
        txt.setAttribute("font-family", "ui-monospace, SFMono-Regular, Menlo, monospace");
        txt.setAttribute("font-size", "10");
        txt.setAttribute("font-weight", "800");
        txt.setAttribute("fill", isDark ? "#F8FAFC" : acc);
        txt.textContent = lp.packetLabel;
        g.appendChild(txt);
        packetLayer.appendChild(g);
      }
    };
    rawStage.flowPipe = (id, spec) => {
      origFlowPipe(id, spec);
      const lbl = typeof spec.packetLabel === "string" ? spec.packetLabel.trim() : "";
      if (lbl && Array.isArray(spec.from) && Array.isArray(spec.to)) {
        const prev = labeledPipes.get(id);
        labeledPipes.set(id, {
          id,
          from: [Number(spec.from[0]) || 0, Number(spec.from[1]) || 0],
          to: [Number(spec.to[0]) || 0, Number(spec.to[1]) || 0],
          laneOffset: Number(spec.laneOffset) || 0,
          packetLabel: lbl,
          accent: String(spec.accent || "cobalt"),
          active: spec.active !== false && spec.visible !== false,
          speed: Number(spec.rate) || 0.75,
          phase: typeof spec.packetPos === "number" ? spec.packetPos : prev ? prev.phase : labeledPipes.size * 0.31 % 1
        });
      } else {
        labeledPipes.delete(id);
      }
    };
    rawStage.removeMissing = (activeIds) => {
      origRemoveMissing(activeIds);
      const keep = activeIds instanceof Set ? activeIds : new Set(activeIds);
      for (const k of Array.from(labeledPipes.keys())) {
        if (!keep.has(k)) labeledPipes.delete(k);
      }
    };
    const calloutSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    calloutSvg.setAttribute("data-tactileviz-el", "1");
    calloutSvg.setAttribute("data-threeviz-el", "1");
    calloutSvg.setAttribute("data-threeviz-overlay", "1");
    calloutSvg.setAttribute("preserveAspectRatio", "none");
    calloutSvg.style.cssText = "position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;pointer-events:none;z-index:3;overflow:visible;";
    host.appendChild(calloutSvg);
    const pillLayer = document.createElement("div");
    pillLayer.setAttribute("data-tactileviz-el", "1");
    pillLayer.setAttribute("data-threeviz-el", "1");
    pillLayer.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:5;";
    host.appendChild(pillLayer);
    let activeCallouts = [];
    let lastTelemetryItems = [];
    const postToParent = (payload) => {
      try {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage(payload, "*");
        }
      } catch {
      }
    };
    const setTelemetry = (items) => {
      const clean = Array.isArray(items) ? items.slice(0, 4).map((it) => ({ label: String(it.label ?? ""), value: String(it.value ?? "") })) : [];
      lastTelemetryItems = clean;
      if (isCinemaShell) {
        postToParent({ type: "sim:telemetry", items: clean });
        return;
      }
      rightHud.innerHTML = "";
      if (clean.length === 0) return;
      const stripEl = document.createElement("div");
      const compact = (host.clientWidth || 640) < 560;
      stripEl.style.cssText = `display:inline-flex;flex-wrap:wrap;align-items:center;gap:${compact ? 5 : 8}px;padding:${compact ? "3px 8px" : "4px 10px"};border-radius:999px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:${compact ? 10 : 11}px;max-width:100%;box-sizing:border-box;background:${isDark ? "rgba(17,19,23,0.82)" : "rgba(255,255,255,0.88)"};color:${isDark ? "#E2E8F0" : "#18181B"};border:1px solid ${isDark ? "rgba(255,255,255,0.14)" : "rgba(24,24,27,0.12)"};box-shadow:0 2px 8px rgba(0,0,0,${isDark ? "0.28" : "0.06"});`;
      clean.forEach((it, idx) => {
        if (idx > 0) {
          const dot = document.createElement("span");
          dot.style.opacity = "0.35";
          dot.textContent = "\xB7";
          stripEl.appendChild(dot);
        }
        const sp = document.createElement("span");
        sp.innerHTML = `<span style="opacity:0.65;font-size:10px;text-transform:uppercase;margin-right:4px">${it.label}</span><strong>${it.value}</strong>`;
        stripEl.appendChild(sp);
      });
      rightHud.appendChild(stripEl);
    };
    const setCallouts = (list) => {
      activeCallouts = Array.isArray(list) ? list.slice(0, 2) : [];
    };
    const renderCallouts = () => {
      while (calloutSvg.firstChild) calloutSvg.removeChild(calloutSvg.firstChild);
      pillLayer.innerHTML = "";
      if (activeCallouts.length === 0) return;
      const w = Math.max(200, host.clientWidth || canvas.clientWidth || 640);
      const h = Math.max(160, host.clientHeight || canvas.clientHeight || 360);
      calloutSvg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      const isNarrow = w < 560;
      const topSafe = isCinemaShell ? isNarrow ? 112 : 86 : isNarrow ? 42 : 46;
      const bottomSafe = isCinemaShell ? isNarrow ? 172 : 148 : 14;
      const sideSafe = 12;
      const maxPillW = Math.max(96, Math.min(isNarrow ? 210 : 260, w - sideSafe * 2 - 4));
      for (const spec of activeCallouts) {
        const wantBottom = spec.place === "bottom";
        const wantTop = spec.place === "top";
        const rimId = wantBottom ? `${spec.targetId}_bottom` : wantTop ? `${spec.targetId}_top` : spec.targetId;
        const pt = rawStage.projectAnchor(rimId) || rawStage.projectAnchor(spec.targetId);
        if (!pt || !pt.visible) continue;
        if (pt.x < 8 || pt.x > w - 8 || pt.y < 8 || pt.y > h - 8) continue;
        const accentCss = resolveAccentCss(spec.accent);
        const pill = document.createElement("div");
        pill.style.cssText = `position:absolute;padding:${isNarrow ? "4px 9px" : "5px 11px"};border-radius:999px;font-size:${isNarrow ? "10.5px" : "11.5px"};font-weight:700;line-height:1.25;white-space:nowrap;max-width:${maxPillW}px;overflow:hidden;text-overflow:ellipsis;box-sizing:border-box;background:${isDark ? "rgba(17,19,23,0.92)" : "rgba(255,255,255,0.94)"};color:${isDark ? "#F8FAFC" : "#0F172A"};border:1px solid ${isDark ? "rgba(255,255,255,0.16)" : "rgba(15,23,42,0.12)"};box-shadow:0 6px 18px rgba(0,0,0,${isDark ? "0.34" : "0.09"});`;
        pill.textContent = spec.label;
        pillLayer.appendChild(pill);
        const pw = Math.min(maxPillW, Math.max(72, pill.offsetWidth || spec.label.length * 6.4 + 20));
        const ph = pill.offsetHeight || 24;
        const preferBottom = spec.place === "bottom" || !spec.place && pt.y > h * 0.56;
        let activePt = pt;
        let placeBelow = preferBottom;
        if (placeBelow && activePt.y + 14 + ph > h - bottomSafe) {
          const topAlt = rawStage.projectAnchor(`${spec.targetId}_top`);
          if (topAlt && topAlt.visible && topAlt.y - 22 - ph >= topSafe) {
            activePt = topAlt;
            placeBelow = false;
          }
        } else if (!placeBelow && activePt.y - 22 - ph < topSafe) {
          const botAlt = rawStage.projectAnchor(`${spec.targetId}_bottom`);
          if (botAlt && botAlt.visible && botAlt.y + 14 + ph <= h - bottomSafe) {
            activePt = botAlt;
            placeBelow = true;
          }
        }
        const rawY = placeBelow ? activePt.y + 18 : activePt.y - 24 - ph;
        const targetY = Math.max(topSafe, Math.min(h - bottomSafe - ph, rawY));
        const preferRight = activePt.x < w * 0.55;
        const rawX = preferRight ? activePt.x + 18 : activePt.x - pw - 18;
        const px = Math.max(sideSafe, Math.min(w - sideSafe - pw, rawX));
        pill.style.left = `${px.toFixed(1)}px`;
        pill.style.top = `${targetY.toFixed(1)}px`;
        const elbowY = targetY + ph * 0.5;
        const endX = px > activePt.x ? px : px + pw;
        const bendX = px > activePt.x ? Math.min(endX - 10, activePt.x + 8) : Math.max(endX + 10, activePt.x - 8);
        const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
        line.setAttribute("d", `M${activePt.x.toFixed(1)},${activePt.y.toFixed(1)} L${bendX.toFixed(1)},${elbowY.toFixed(1)} L${endX.toFixed(1)},${elbowY.toFixed(1)}`);
        line.setAttribute("fill", "none");
        line.setAttribute("stroke", isDark ? "rgba(226,232,240,0.45)" : "rgba(15,23,42,0.34)");
        line.setAttribute("stroke-width", "1.2");
        calloutSvg.appendChild(line);
        const halo = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        halo.setAttribute("cx", activePt.x.toFixed(1));
        halo.setAttribute("cy", activePt.y.toFixed(1));
        halo.setAttribute("r", "5.5");
        halo.setAttribute("fill", isDark ? "#111317" : "#FFFFFF");
        calloutSvg.appendChild(halo);
        const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        dot.setAttribute("cx", activePt.x.toFixed(1));
        dot.setAttribute("cy", activePt.y.toFixed(1));
        dot.setAttribute("r", "3.2");
        dot.setAttribute("fill", accentCss);
        calloutSvg.appendChild(dot);
      }
    };
    const setSurfaceTheme = (surface) => {
      const mode = applySurfacePalette(surface);
      isDark = mode === "dark";
      rawStage.setTheme(mode);
      const bgHex = isDark ? THEME_PALETTES.dark.bg : THEME_PALETTES.light.bg;
      host.style.background = bgHex;
      if (document.body) document.body.style.background = bgHex;
      if (titlePill) {
        titlePill.style.background = isDark ? "rgba(17,19,23,0.78)" : "rgba(255,255,255,0.88)";
        titlePill.style.color = isDark ? "#F1F5F9" : "#18181B";
        titlePill.style.borderColor = isDark ? "rgba(255,255,255,0.14)" : "rgba(24,24,27,0.12)";
      }
      setTelemetry(lastTelemetryItems);
      applyCodeTheme();
      rawStage.render(0.016);
      renderPacketPills(0);
      renderCallouts();
    };
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => {
        rawStage.resize();
        rawStage.render(0.016);
        renderPacketPills(0);
        renderCallouts();
      });
      ro.observe(host);
    }
    return Object.assign(rawStage, {
      host,
      canvas,
      isCinemaShell,
      get isDark() {
        return isDark;
      },
      postToParent,
      setTelemetry,
      setCallouts,
      renderCallouts,
      setCodeLines,
      setCodeLine,
      renderPacketPills,
      setSurfaceTheme
    });
  }
  function assemble(target, spec) {
    const safeSpec = spec || {};
    const cameras = safeSpec.cameras || {
      overview: { x: (safeSpec.width ?? 1120) * 0.5, y: (safeSpec.height ?? 620) * 0.5, zoom: 1 }
    };
    const stage = createStage(target, {
      title: safeSpec.title,
      theme: safeSpec.theme ?? "auto",
      width: safeSpec.width ?? 1120,
      height: safeSpec.height ?? 620,
      grid: safeSpec.grid ?? 16,
      cameraPresets: cameras,
      initialCamera: Object.keys(cameras)[0] || "overview"
    });
    if (!stage) return { setProgress: () => {
    }, stage: null };
    if (safeSpec.codeLines) stage.setCodeLines(safeSpec.codeLines);
    const normalizedVariants = Array.isArray(safeSpec.variants) ? safeSpec.variants.filter((v) => v && (v.name || v.label)).slice(0, 4).map((v, i) => ({
      name: String(v.name || `variant-${i + 1}`),
      label: String(v.label || v.name || `Ch\u1EBF \u0111\u1ED9 ${i + 1}`),
      defaults: v.defaults && typeof v.defaults === "object" ? { ...v.defaults } : {}
    })) : [];
    const normalizedControls = Array.isArray(safeSpec.controls) ? safeSpec.controls.filter((c) => c && (c.id || c.label)).slice(0, 4).map((c, i) => {
      const min = Number.isFinite(Number(c.min)) ? Number(c.min) : 0;
      const rawMax = Number.isFinite(Number(c.max)) ? Number(c.max) : min + 10;
      const max = rawMax > min ? rawMax : min + 1;
      const rawStep = Number(c.step);
      const step = Number.isFinite(rawStep) && rawStep > 0 ? rawStep : 1;
      const defVal = Number.isFinite(Number(c.defaultValue)) ? Math.max(min, Math.min(max, Number(c.defaultValue))) : min;
      return {
        id: String(c.id || `ctrl-${i + 1}`),
        label: String(c.label || c.id || `Th\xF4ng s\u1ED1 ${i + 1}`),
        min,
        max,
        step,
        unit: String(c.unit || ""),
        defaultValue: defVal
      };
    }) : [];
    let activeVariant = normalizedVariants[0]?.name || "default";
    const params = {};
    for (const c of normalizedControls) params[c.id] = c.defaultValue;
    if (normalizedVariants[0]?.defaults) Object.assign(params, normalizedVariants[0].defaults);
    const durationSec = Math.max(4, Number(safeSpec.durationSec) || 24);
    const rawPhases = (Array.isArray(safeSpec.phases) ? safeSpec.phases : []).map((ph, idx, arr) => ({
      ...ph,
      at: Number.isFinite(ph?.at) ? Number(ph.at) : idx / Math.max(1, arr.length),
      focus: typeof ph?.focus === "string" ? [ph.focus] : ph?.focus,
      callouts: Array.isArray(ph?.callouts) ? ph.callouts.map((c) => {
        const rec = c;
        return {
          targetId: String(rec.targetId || rec.partId || rec.id || ""),
          label: String(rec.label || rec.text || ""),
          sub: rec.sub ? String(rec.sub) : void 0,
          accent: rec.accent,
          place: rec.place === "top" || rec.place === "bottom" ? rec.place : void 0
        };
      }) : void 0
    })).sort((a, b) => a.at - b.at);
    const syncedStarts = typeof window !== "undefined" && Array.isArray(window.__SIM_PHASE_STARTS__) ? window.__SIM_PHASE_STARTS__ : null;
    const phases = rawPhases.map((ph, idx) => ({
      ...ph,
      at: syncedStarts && syncedStarts.length === rawPhases.length && Number.isFinite(syncedStarts[idx]) ? syncedStarts[idx] : ph.at
    }));
    const isHeadlessMp4Render = typeof window !== "undefined" && (Boolean(window.__STUDIO_MP4_CAPTURE__) || /\bHeadlessChrome\b/i.test(navigator.userAgent || ""));
    let lastAppliedP = -1;
    let lastStepIndex = -1;
    let lastW = 0;
    let lastH = 0;
    let rafId = null;
    let lastRafTs = 0;
    function applyProgress(p) {
      const curW = stage.host.clientWidth || 0;
      const curH = stage.host.clientHeight || 0;
      if (curW > 0 && curH > 0 && (curW !== lastW || curH !== lastH)) {
        lastW = curW;
        lastH = curH;
        stage.resize();
      }
      const t = Math.max(0, Math.min(1, Number(p) || 0));
      lastAppliedP = t;
      const timeSec = t * durationSec;
      let stepIndex = 0;
      let stepStart = 0;
      let stepEnd = 1;
      if (phases.length > 0) {
        for (let i = 0; i < phases.length; i++) {
          if (t >= phases[i].at) stepIndex = i;
        }
        stepStart = phases[stepIndex].at;
        stepEnd = stepIndex + 1 < phases.length ? phases[stepIndex + 1].at : 1;
      }
      const localProgress = Math.max(0, Math.min(1, (t - stepStart) / Math.max(1e-4, stepEnd - stepStart)));
      if (typeof safeSpec.sync === "function") {
        safeSpec.sync({
          stage,
          p: t,
          timeSec,
          stepIndex,
          localProgress,
          params: { ...params },
          variant: activeVariant
        });
      }
      if (phases.length > 0) {
        const cur = phases[stepIndex];
        const cleanAccents = {};
        if (cur.accents && typeof cur.accents === "object") {
          for (const [k, v] of Object.entries(cur.accents)) {
            if (v) cleanAccents[k] = normalizeAccentName(String(v));
          }
        }
        stage.setFocus(cur.focus ?? null, cleanAccents);
        if (cur.reveal !== void 0) stage.setReveal(cur.reveal);
        if (cur.camera) stage.setCamera(cur.camera);
        if (typeof safeSpec.getTelemetry === "function") {
          try {
            const dyn = safeSpec.getTelemetry({ ...params }, activeVariant, t, stepIndex);
            if (Array.isArray(dyn) && dyn.length > 0) stage.setTelemetry(dyn);
            else if (cur.telemetry) stage.setTelemetry(cur.telemetry);
          } catch {
            if (cur.telemetry) stage.setTelemetry(cur.telemetry);
          }
        } else if (cur.telemetry) {
          stage.setTelemetry(cur.telemetry);
        }
        const rawCallouts = Array.isArray(cur.callouts) ? cur.callouts : cur.callout ? [cur.callout] : null;
        if (cur.codeLine !== void 0) {
          stage.setCodeLine(cur.codeLine, cur.codeNote);
        }
        if (rawCallouts) {
          stage.setCallouts(
            rawCallouts.map((c) => ({
              ...c,
              targetId: c.targetId || c.target || ""
            })).filter((c) => Boolean(c.targetId && c.label))
          );
        }
      }
      const jumped = stepIndex !== lastStepIndex;
      lastStepIndex = stepIndex;
      const settleSteps = jumped ? isHeadlessMp4Render ? 22 : 14 : 2;
      for (let i = 0; i < settleSteps; i++) {
        stage.render(0.032);
      }
      stage.renderPacketPills(0.06);
      stage.renderCallouts();
    }
    function startAmbientLoop() {
      if (isHeadlessMp4Render || typeof requestAnimationFrame === "undefined" || rafId !== null) return;
      const tick = (ts) => {
        const dt = lastRafTs ? Math.min(0.05, Math.max(8e-3, (ts - lastRafTs) / 1e3)) : 0.016;
        lastRafTs = ts;
        stage.render(dt);
        stage.renderPacketPills(dt);
        stage.renderCallouts();
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }
    function setVariant(name) {
      const found = normalizedVariants.find((v) => v.name === name);
      if (!found) return;
      activeVariant = found.name;
      if (found.defaults) Object.assign(params, found.defaults);
      lastStepIndex = -1;
      applyProgress(lastAppliedP >= 0 ? lastAppliedP : 0.15);
      publishMeta();
    }
    function setParam(id, value) {
      params[id] = value;
      lastStepIndex = -1;
      applyProgress(lastAppliedP >= 0 ? lastAppliedP : 0.15);
    }
    function setTheme(theme) {
      stage.setSurfaceTheme(theme);
    }
    function resetCamera() {
      stage.resetCamera();
      stage.render(0.016);
      stage.renderCallouts();
    }
    function getMeta() {
      return {
        is3d: false,
        isTactile: true,
        title: safeSpec.title || "",
        theme: stage.isDark ? "dark" : "light",
        variants: normalizedVariants,
        activeVariant,
        controls: normalizedControls,
        params: { ...params },
        inferredCount: 0
      };
    }
    function publishMeta() {
      stage.postToParent({ type: "sim:meta", ...getMeta() });
    }
    if (typeof window !== "undefined") {
      window.__SIM_CTRL__ = {
        setTheme,
        resetCamera,
        setVariant,
        setParam,
        getMeta
      };
      window.addEventListener("message", (ev) => {
        const msg = ev.data;
        if (!msg || typeof msg !== "object") return;
        if (msg.type === "sim:setTheme" && (msg.theme === "light" || msg.theme === "dark" || msg.theme === "white" || msg.theme === "navy" || msg.theme === "cream")) {
          setTheme(msg.theme);
        } else if (msg.type === "sim:resetCamera") {
          resetCamera();
        } else if (msg.type === "sim:setVariant" && typeof msg.variant === "string") {
          setVariant(msg.variant);
        } else if (msg.type === "sim:setParam" && typeof msg.id === "string") {
          setParam(msg.id, msg.value);
        } else if (msg.type === "sim:requestMeta") {
          publishMeta();
        }
      });
    }
    applyProgress(0.05);
    publishMeta();
    startAmbientLoop();
    return {
      stage,
      setProgress: applyProgress,
      update: applyProgress,
      setTheme,
      resetCamera,
      setVariant,
      setParam,
      getMeta
    };
  }
  var TactileVizApi = {
    version: "1.2.0",
    MONOCHROME_TOKENS,
    ACCENT_TOKENS,
    THEME_PALETTES,
    snapToGrid,
    stepSpring,
    createStage,
    assemble,
    layerFlow: createLayerFlow
  };
  globalThis.TactileViz = TactileVizApi;
  var tactile_entry_default = TactileVizApi;
})();
