import type { SourceGroundingMode } from '@/core/source-grounding';
import { getVideoTheme, type AspectRatio, type VideoThemeId } from '@/core/video-dsl';

export interface DecisionTreeNodeSpec {
  id: string;
  kind: 'internal' | 'leaf';
  label: string;
  sub?: string;
  tone?: 'positive' | 'negative' | 'neutral';
}

export interface DecisionTreeEdgeSpec {
  from: string;
  to: string;
  label: string;
  branch?: 'left' | 'right' | 'center';
}

export interface DecisionTreeSpec {
  template: 'decision-tree';
  badge?: string;
  title: string;
  caption?: string;
  legendLeft?: string;
  legendRight?: string;
  nodes: DecisionTreeNodeSpec[];
  edges: DecisionTreeEdgeSpec[];
}

export interface EChartsCompareSeriesSpec {
  name: string;
  values: number[];
  color?: string;
}

export interface EChartsComparePanelSpec {
  title: string;
  verdict?: string;
  verdictTone?: 'good' | 'bad' | 'neutral';
  chartType?: 'bar' | 'line';
  categories: string[];
  series: EChartsCompareSeriesSpec[];
  unit?: string;
  footnote?: string;
}

export interface EChartsCompareSpec {
  template: 'echarts-compare';
  badge?: string;
  title: string;
  caption?: string;
  panels: EChartsComparePanelSpec[];
}

function escHtml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  const slice = cleaned.slice(start, end + 1);
  try {
    return JSON.parse(slice) as Record<string, unknown>;
  } catch {
    try {
      return JSON.parse(slice.replace(/,\s*([}\]])/g, '$1')) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}

export function buildDecisionTreeSystemPrompt(groundingMode?: SourceGroundingMode): string {
  return [
    'Bạn là Trình biên dịch Cây Quyết Định & Cây Phân Cấp (OpenMAIC Typed-IR Compiler). Xuất DUY NHẤT 1 JSON object hợp lệ (không markdown, không giải thích).',
    groundingMode === 'strict-source'
      ? 'KHÓA NGUYÊN BẢN: Chỉ dùng đúng tên nút, đặc trưng, nhãn nhánh (no/yes hoặc tương ứng) và nhãn lá CÓ THẬT trong tài liệu nguồn.'
      : 'Dùng ví dụ chuẩn xác, súc tích, rõ nút trong (câu hỏi) và nút lá (kết quả dự đoán).',
    'Schema bắt buộc:',
    '{',
    '  "template": "decision-tree",',
    '  "badge": "Nhãn ngắn trên đầu (VD: HÌNH 1.2 · CÂY QUYẾT ĐỊNH)",',
    '  "title": "Tiêu đề ngắn <= 52 ký tự",',
    '  "caption": "1 câu đúc kết <= 16 từ",',
    '  "nodes": [',
    '    { "id": "n1", "kind": "internal", "label": "isSystems?", "sub": "Câu hỏi đặc trưng" },',
    '    { "id": "n2", "kind": "leaf", "label": "like", "tone": "positive" },',
    '    { "id": "n3", "kind": "leaf", "label": "nah", "tone": "negative" }',
    '  ],',
    '  "edges": [',
    '    { "from": "n1", "to": "n2", "label": "no", "branch": "left" },',
    '    { "from": "n1", "to": "n3", "label": "yes", "branch": "right" }',
    '  ]',
    '}',
    'Giới hạn an toàn: 3–9 nút, mỗi nhãn nút <= 26 ký tự, tối đa 4 tầng để vừa đẹp cả 16:9 và 9:16.',
  ].join('\n');
}

export function parseAndValidateDecisionTreeSpec(
  rawText: string,
): { ok: true; spec: DecisionTreeSpec } | { ok: false; error: string } {
  const obj = extractJsonObject(rawText);
  if (!obj) return { ok: false, error: 'Không tìm thấy JSON hợp lệ cho decision-tree.' };
  const title = typeof obj.title === 'string' ? obj.title.trim() : '';
  const rawNodes = Array.isArray(obj.nodes) ? obj.nodes : [];
  const rawEdges = Array.isArray(obj.edges) ? obj.edges : [];
  if (!title || rawNodes.length < 2 || rawNodes.length > 11 || rawEdges.length < 1) {
    return { ok: false, error: 'Cây quyết định cần tiêu đề và 2–11 nút kèm cạnh nối.' };
  }
  const nodes: DecisionTreeNodeSpec[] = [];
  const nodeIds = new Set<string>();
  for (const item of rawNodes) {
    if (!item || typeof item !== 'object') continue;
    const n = item as Record<string, unknown>;
    const id = typeof n.id === 'string' ? n.id.trim() : '';
    const label = typeof n.label === 'string' ? n.label.trim() : '';
    if (!id || !label || nodeIds.has(id)) continue;
    nodeIds.add(id);
    nodes.push({
      id,
      kind: n.kind === 'leaf' ? 'leaf' : 'internal',
      label: label.slice(0, 34),
      sub: typeof n.sub === 'string' && n.sub.trim() ? n.sub.trim().slice(0, 34) : undefined,
      tone: n.tone === 'positive' || n.tone === 'negative' ? n.tone : 'neutral',
    });
  }
  const edges: DecisionTreeEdgeSpec[] = [];
  for (const item of rawEdges) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Record<string, unknown>;
    const from = typeof e.from === 'string' ? e.from.trim() : '';
    const to = typeof e.to === 'string' ? e.to.trim() : '';
    if (!nodeIds.has(from) || !nodeIds.has(to) || from === to) continue;
    edges.push({
      from,
      to,
      label: typeof e.label === 'string' ? e.label.trim().slice(0, 18) : '',
      branch: e.branch === 'left' || e.branch === 'right' ? e.branch : 'center',
    });
  }
  if (nodes.length < 2 || edges.length < 1) {
    return { ok: false, error: 'Dữ liệu nút/cạnh của decision-tree chưa hợp lệ.' };
  }
  return {
    ok: true,
    spec: {
      template: 'decision-tree',
      badge: typeof obj.badge === 'string' ? obj.badge.trim().slice(0, 44) : 'CÂY QUYẾT ĐỊNH',
      title: title.slice(0, 72),
      caption: typeof obj.caption === 'string' ? obj.caption.trim().slice(0, 140) : undefined,
      nodes,
      edges,
    },
  };
}

/**
 * Deterministic 0-overlap SVG Decision Tree compiler (works identically on 16:9 and 9:16 + Light/Dark themes).
 */
export function compileDecisionTreeToH5(
  spec: DecisionTreeSpec,
  opts?: { themeId?: VideoThemeId; aspectRatio?: AspectRatio },
): string {
  const theme = getVideoTheme(opts?.themeId);
  const isDark = theme.isDark;

  // Build parent/children adjacency and assign deterministic BFS depths
  const childrenMap = new Map<string, DecisionTreeEdgeSpec[]>();
  const incomingCount = new Map<string, number>();
  for (const n of spec.nodes) {
    childrenMap.set(n.id, []);
    incomingCount.set(n.id, 0);
  }
  for (const e of spec.edges) {
    childrenMap.get(e.from)?.push(e);
    incomingCount.set(e.to, (incomingCount.get(e.to) ?? 0) + 1);
  }
  for (const [k, list] of childrenMap.entries()) {
    list.sort((a, b) => {
      const rank = (br?: string) => (br === 'left' ? 0 : br === 'center' ? 1 : 2);
      return rank(a.branch) - rank(b.branch);
    });
    childrenMap.set(k, list);
  }

  const rootId =
    spec.nodes.find((n) => (incomingCount.get(n.id) ?? 0) === 0)?.id ?? spec.nodes[0].id;
  const depthMap = new Map<string, number>();
  const orderByDepth = new Map<number, string[]>();
  const visited = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = [{ id: rootId, depth: 0 }];
  visited.add(rootId);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    depthMap.set(cur.id, cur.depth);
    const row = orderByDepth.get(cur.depth) ?? [];
    row.push(cur.id);
    orderByDepth.set(cur.depth, row);
    for (const edge of childrenMap.get(cur.id) ?? []) {
      if (!visited.has(edge.to)) {
        visited.add(edge.to);
        queue.push({ id: edge.to, depth: cur.depth + 1 });
      }
    }
  }
  for (const n of spec.nodes) {
    if (!visited.has(n.id)) {
      const d = Math.max(1, orderByDepth.size - 1);
      depthMap.set(n.id, d);
      const row = orderByDepth.get(d) ?? [];
      row.push(n.id);
      orderByDepth.set(d, row);
    }
  }

  const maxDepth = Math.max(1, ...Array.from(depthMap.values()));
  const maxCols = Math.max(1, ...Array.from(orderByDepth.values()).map((r) => r.length));
  const vbW = Math.max(760, maxCols * 195);
  const rowGap = maxDepth >= 3 ? 96 : 112;
  const topPad = 40;
  const vbH = topPad + maxDepth * rowGap + 56;

  const nodeById = new Map(spec.nodes.map((n) => [n.id, n]));
  const pos = new Map<string, { x: number; y: number; w: number; h: number }>();

  for (let d = 0; d <= maxDepth; d += 1) {
    const row = orderByDepth.get(d) ?? [];
    const y = topPad + d * rowGap;
    const stepX = vbW / (row.length + 1);
    row.forEach((id, idx) => {
      const node = nodeById.get(id)!;
      const textLen = Math.max(node.label.length, (node.sub ?? '').length * 0.85);
      const w =
        node.kind === 'leaf'
          ? Math.max(96, Math.min(168, Math.round(textLen * 9 + 34)))
          : Math.max(134, Math.min(182, Math.round(textLen * 8.6 + 32)));
      const h = node.sub && node.kind === 'internal' ? 50 : 40;
      pos.set(id, { x: Math.round(stepX * (idx + 1)), y, w, h });
    });
  }

  // Palette tuned cleanly for light & dark themes (WCAG >= 4.5:1)
  const internalFill = isDark ? '#1E3A5F' : '#EFF6FF';
  const internalStroke = isDark ? '#60A5FA' : '#2563EB';
  const internalInk = isDark ? '#F8FAFC' : '#0F172A';
  const leafPosFill = isDark ? '#064E3B' : '#ECFDF5';
  const leafPosStroke = isDark ? '#34D399' : '#059669';
  const leafPosInk = isDark ? '#D1FAE5' : '#065F46';
  const leafNegFill = isDark ? '#7F1D1D' : '#FEF2F2';
  const leafNegStroke = isDark ? '#F87171' : '#DC2626';
  const leafNegInk = isDark ? '#FEE2E2' : '#991B1B';
  const leafNeuFill = isDark ? '#1E293B' : '#F8FAFC';
  const leafNeuStroke = isDark ? '#94A3B8' : '#64748B';
  const edgeStroke = isDark ? '#94A3B8' : '#475569';
  const leftTone = isDark ? '#F87171' : '#DC2626';
  const rightTone = isDark ? '#34D399' : '#059669';
  const pillBg = isDark ? '#0F172A' : '#FFFFFF';

  const edgeSvgs = spec.edges
    .map((e, idx) => {
      const p1 = pos.get(e.from);
      const p2 = pos.get(e.to);
      if (!p1 || !p2) return '';
      const x1 = p1.x;
      const y1 = p1.y + p1.h / 2;
      const x2 = p2.x;
      const y2 = p2.y - p2.h / 2 - 1;
      const dyTotal = Math.max(24, y2 - y1);
      const leadIn = Math.min(16, Math.max(10, Math.round(dyTotal * 0.24)));
      const yEntry = y2 - leadIn;
      const dyCurve = Math.max(8, yEntry - y1);
      const c1y = y1 + dyCurve * 0.58;
      const c2y = yEntry - dyCurve * 0.42;
      const isStraight = Math.abs(x2 - x1) < 2;
      const dPath = isStraight
        ? `M ${x1} ${y1} L ${x2} ${y2}`
        : `M ${x1} ${y1} C ${x1} ${c1y}, ${x2} ${c2y}, ${x2} ${yEntry} L ${x2} ${y2}`;
      // Compute exact point on cubic Bezier at t = 0.50 so the branch pill sits dead-on the stem
      const tMid = 0.5;
      const mt = 1 - tMid;
      const mx = isStraight
        ? x1
        : Math.round(
            mt * mt * mt * x1 +
              3 * mt * mt * tMid * x1 +
              3 * mt * tMid * tMid * x2 +
              tMid * tMid * tMid * x2,
          );
      const my = isStraight
        ? Math.round((y1 + y2) / 2)
        : Math.round(
            mt * mt * mt * y1 +
              3 * mt * mt * tMid * c1y +
              3 * mt * tMid * tMid * c2y +
              tMid * tMid * tMid * yEntry,
          );
      const isLeft = e.branch === 'left' || /^no$|^không$|^sai$|^false$/i.test(e.label);
      const isRight = e.branch === 'right' || /^yes$|^có$|^đúng$|^true$/i.test(e.label);
      const lblColor = isLeft ? leftTone : isRight ? rightTone : edgeStroke;
      const pillW = Math.max(38, e.label.length * 8 + 16);
      const depth = depthMap.get(e.to) ?? 1;
      return `<g class="dt-edge" data-depth="${depth}" data-idx="${idx}">
        <path class="dt-path flow-path" d="${dPath}" fill="none" stroke="${edgeStroke}" stroke-width="2.2" marker-end="url(#dt-arrow)" />
        ${
          e.label
            ? `<rect x="${mx - pillW / 2}" y="${my - 11}" width="${pillW}" height="22" rx="11" fill="${pillBg}" stroke="${lblColor}" stroke-width="1.4" />
               <text x="${mx}" y="${my}" text-anchor="middle" dominant-baseline="central" font-size="12.5" font-weight="700" fill="${lblColor}">${escHtml(e.label)}</text>`
            : ''
        }
      </g>`;
    })
    .join('\n');

  const nodeSvgs = spec.nodes
    .map((n) => {
      const p = pos.get(n.id);
      if (!p) return '';
      const depth = depthMap.get(n.id) ?? 0;
      if (n.kind === 'leaf') {
        const isPos = n.tone === 'positive' || /^like$|^yes$|^có$|^đúng$/i.test(n.label);
        const isNeg = n.tone === 'negative' || /^nah$|^no$|^không$|^sai$/i.test(n.label);
        const fill = isPos ? leafPosFill : isNeg ? leafNegFill : leafNeuFill;
        const stroke = isPos ? leafPosStroke : isNeg ? leafNegStroke : leafNeuStroke;
        const ink = isPos ? leafPosInk : isNeg ? leafNegInk : internalInk;
        return `<g class="dt-node" data-depth="${depth}">
          <rect x="${p.x - p.w / 2}" y="${p.y - p.h / 2}" width="${p.w}" height="${p.h}" rx="${Math.round(p.h / 2)}" fill="${fill}" stroke="${stroke}" stroke-width="2.2" />
          <text x="${p.x}" y="${p.y}" text-anchor="middle" dominant-baseline="central" font-size="14.5" font-weight="800" fill="${ink}">${escHtml(n.label)}</text>
        </g>`;
      }
      return `<g class="dt-node" data-depth="${depth}">
        <rect x="${p.x - p.w / 2}" y="${p.y - p.h / 2}" width="${p.w}" height="${p.h}" rx="10" fill="${internalFill}" stroke="${internalStroke}" stroke-width="2.2" />
        <text x="${p.x}" y="${n.sub ? p.y - 8 : p.y}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="800" fill="${internalInk}">${escHtml(n.label)}</text>
        ${n.sub ? `<text x="${p.x}" y="${p.y + 11}" text-anchor="middle" dominant-baseline="central" font-size="11.5" font-weight="600" fill="${edgeStroke}">${escHtml(n.sub)}</text>` : ''}
      </g>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<style>
  .dt-wrap { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 10px; }
  .dt-svg { width: 100%; max-width: 860px; height: auto; display: block; overflow: visible; }
  .dt-legend { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; font: 600 12.5px/1.3 system-ui, sans-serif; color: var(--st-muted, #475569); }
  .dt-pill { display: inline-flex; align-items: center; gap: 6px; }
  .dt-box-ic { width: 14px; height: 10px; border-radius: 3px; border: 2px solid ${internalStroke}; background: ${internalFill}; display: inline-block; }
  .dt-leaf-ic { width: 14px; height: 10px; border-radius: 99px; border: 2px solid ${leafPosStroke}; background: ${leafPosFill}; display: inline-block; }
</style>
</head>
<body data-dsl-skin="decision-tree" data-stage-mode="fixed">
<div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
  <div class="h5-hdr">
    <span class="h5-badge">${escHtml(spec.badge || 'CÂY QUYẾT ĐỊNH')}</span>
    <h1 class="h5-title" id="title">${escHtml(spec.title)}</h1>
  </div>
  <div class="h5-body">
    <div class="dt-wrap" id="sim">
      <svg id="dt-svg" class="dt-svg" viewBox="0 0 ${vbW} ${vbH}" data-autofit="1">
        <defs>
          <marker id="dt-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 Z" fill="${edgeStroke}" />
          </marker>
        </defs>
        ${edgeSvgs}
        ${nodeSvgs}
      </svg>
      <div class="dt-legend">
        <span class="dt-pill"><span class="dt-box-ic"></span>Nút trong: Câu hỏi đặc trưng</span>
        <span class="dt-pill"><span class="dt-leaf-ic"></span>Nút lá: Dự đoán đầu ra</span>
      </div>
    </div>
    ${spec.caption ? `<div class="st-caption">${escHtml(spec.caption)}</div>` : ''}
  </div>
</div>
<script>
(function(){
  var tl = gsap.timeline({ paused: true });
  var maxD = ${maxDepth};
  var nodes = Array.from(document.querySelectorAll('.dt-node'));
  var edges = Array.from(document.querySelectorAll('.dt-edge'));
  nodes.forEach(function(el){ gsap.set(el, { opacity: 0, y: 10 }); });
  edges.forEach(function(el){
    gsap.set(el, { opacity: 0 });
    var p = el.querySelector('.dt-path');
    if (p && p.getTotalLength) {
      var len = p.getTotalLength();
      gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
    }
  });
  for (var d = 0; d <= maxD; d++) {
    var tEdge = d === 0 ? 0 : 0.12 + (d - 1) * 0.22;
    var dEdges = edges.filter(function(el){ return Number(el.dataset.depth) === d; });
    if (dEdges.length) {
      tl.to(dEdges, { opacity: 1, duration: 0.08, stagger: 0.02 }, tEdge);
      dEdges.forEach(function(el, idx){
        var p = el.querySelector('.dt-path');
        if (p) tl.to(p, { strokeDashoffset: 0, duration: 0.16, ease: 'power2.out' }, tEdge + idx * 0.02);
      });
    }
    var tNode = d === 0 ? 0.02 : tEdge + 0.12;
    var dNodes = nodes.filter(function(el){ return Number(el.dataset.depth) === d; });
    if (dNodes.length) {
      tl.to(dNodes, { opacity: 1, y: 0, duration: 0.14, stagger: 0.03, ease: 'power2.out' }, tNode);
    }
  }
  if (window.MotionKit && typeof window.MotionKit.packetFlow === 'function') {
    try { window.MotionKit.packetFlow('#dt-svg', '.flow-path', { tone: 'cyan' }); } catch(_) {}
  }
  window.__seek = function(p) {
    var clamped = Math.max(0, Math.min(1, Number(p) || 0));
    tl.progress(Math.min(1, clamped * 1.5));
    if (window.MotionKit && typeof window.MotionKit.sync === 'function') {
      try { window.MotionKit.sync(clamped); } catch(_) {}
    }
  };
  window.__seek(0.85);
})();
</script>
</body>
</html>`;
}

export function buildEChartsCompareSystemPrompt(groundingMode?: SourceGroundingMode): string {
  return [
    'Bạn là Trình biên dịch Biểu Đồ So Sánh Số Liệu (OpenMAIC Typed-IR Compiler). Xuất DUY NHẤT 1 JSON object hợp lệ (không markdown, không giải thích).',
    groundingMode === 'strict-source'
      ? 'KHÓA NGUYÊN BẢN: CHỈ dùng số liệu, %, đơn vị và nhãn trục CÓ THẬT trong tài liệu nguồn — tuyệt đối không bịa số!'
      : 'Dùng số liệu học thuật minh họa chính xác, ngắn gọn, có đơn vị rõ ràng.',
    'Schema bắt buộc:',
    '{',
    '  "template": "echarts-compare",',
    '  "badge": "Nhãn ngắn trên đầu (VD: HÌNH 1.3 · BIỂU ĐỒ TẦN SUẤT)",',
    '  "title": "Tiêu đề ngắn <= 56 ký tự",',
    '  "caption": "1 câu đúc kết <= 18 từ",',
    '  "panels": [',
    '    {',
    '      "title": "Tên biểu đồ 1",',
    '      "verdict": "Nhãn chốt <= 18 ký tự",',
    '      "verdictTone": "bad" | "good" | "neutral",',
    '      "chartType": "bar" | "line",',
    '      "categories": ["no", "yes"],',
    '      "unit": "%",',
    '      "series": [',
    '        { "name": "like", "values": [60, 60] },',
    '        { "name": "nah", "values": [40, 40] }',
    '      ],',
    '      "footnote": "Ghi chú ngắn <= 56 ký tự"',
    '    }',
    '  ]',
    '}',
    'Số panel: 1 hoặc 2 panel. Mỗi panel có 2–6 categories và 1–3 series.',
  ].join('\n');
}

export function parseAndValidateEChartsCompareSpec(
  rawText: string,
): { ok: true; spec: EChartsCompareSpec } | { ok: false; error: string } {
  const obj = extractJsonObject(rawText);
  if (!obj) return { ok: false, error: 'Không tìm thấy JSON hợp lệ cho echarts-compare.' };
  const title = typeof obj.title === 'string' ? obj.title.trim() : '';
  const rawPanels = Array.isArray(obj.panels) ? obj.panels : [];
  if (!title || rawPanels.length < 1 || rawPanels.length > 2) {
    return { ok: false, error: 'echarts-compare cần tiêu đề và 1–2 biểu đồ.' };
  }
  const panels: EChartsComparePanelSpec[] = [];
  for (const item of rawPanels) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    const pTitle = typeof p.title === 'string' ? p.title.trim() : '';
    const categories = Array.isArray(p.categories)
      ? p.categories.map((c) => String(c ?? '').trim().slice(0, 22)).filter(Boolean).slice(0, 7)
      : [];
    const rawSeries = Array.isArray(p.series) ? p.series : [];
    const series: EChartsCompareSeriesSpec[] = [];
    for (const sItem of rawSeries.slice(0, 3)) {
      if (!sItem || typeof sItem !== 'object') continue;
      const s = sItem as Record<string, unknown>;
      const name = typeof s.name === 'string' ? s.name.trim().slice(0, 24) : '';
      const values = Array.isArray(s.values)
        ? s.values.map((v) => Number(v)).filter((v) => Number.isFinite(v))
        : [];
      if (!name || values.length !== categories.length) continue;
      series.push({
        name,
        values,
        color: typeof s.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(s.color.trim()) ? s.color.trim() : undefined,
      });
    }
    if (!pTitle || categories.length < 2 || series.length < 1) continue;
    panels.push({
      title: pTitle.slice(0, 48),
      verdict: typeof p.verdict === 'string' ? p.verdict.trim().slice(0, 24) : undefined,
      verdictTone: p.verdictTone === 'good' || p.verdictTone === 'bad' ? p.verdictTone : 'neutral',
      chartType: p.chartType === 'line' ? 'line' : 'bar',
      categories,
      series,
      unit: typeof p.unit === 'string' ? p.unit.trim().slice(0, 12) : '',
      footnote: typeof p.footnote === 'string' ? p.footnote.trim().slice(0, 72) : undefined,
    });
  }
  if (panels.length === 0) {
    return { ok: false, error: 'Chưa có panel số liệu hợp lệ cho echarts-compare.' };
  }
  return {
    ok: true,
    spec: {
      template: 'echarts-compare',
      badge: typeof obj.badge === 'string' ? obj.badge.trim().slice(0, 44) : 'BIỂU ĐỒ SỐ LIỆU',
      title: title.slice(0, 72),
      caption: typeof obj.caption === 'string' ? obj.caption.trim().slice(0, 140) : undefined,
      panels,
    },
  };
}

/**
 * Deterministic 1- or 2-panel EChartsViz compiler (auto-responsive 16:9 2-col & 9:16 stacked 1-col).
 */
export function compileEChartsCompareToH5(
  spec: EChartsCompareSpec,
  opts?: { themeId?: VideoThemeId; aspectRatio?: AspectRatio },
): string {
  const theme = getVideoTheme(opts?.themeId);
  const isDark = theme.isDark;
  const cardBg = isDark ? 'rgba(15,23,42,0.88)' : '#FFFFFF';
  const cardBorder = isDark ? '#334155' : '#CBD5E1';
  const ink = isDark ? '#F8FAFC' : '#0F172A';
  const muted = isDark ? '#94A3B8' : '#475569';
  const isTwo = spec.panels.length === 2;

  const panelHtml = spec.panels
    .map((p, idx) => {
      const badgeBg =
        p.verdictTone === 'good'
          ? isDark
            ? '#065F46'
            : '#059669'
          : p.verdictTone === 'bad'
            ? isDark
              ? '#991B1B'
              : '#DC2626'
            : isDark
              ? '#1E40AF'
              : '#2563EB';
      return `<div class="ec-card" id="ec-card-${idx}">
        <div class="ec-card-hdr">
          <div class="ec-card-title">${escHtml(p.title)}</div>
          ${p.verdict ? `<span class="ec-verdict" style="background:${badgeBg}">${escHtml(p.verdict)}</span>` : ''}
        </div>
        <div class="ec-chart-box" id="ec-chart-${idx}"></div>
        ${p.footnote ? `<div class="ec-foot">${escHtml(p.footnote)}</div>` : ''}
      </div>`;
    })
    .join('\n');

  const panelsJson = JSON.stringify(spec.panels);

  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<style>
  .ec-grid { width: 100%; display: grid; grid-template-columns: ${isTwo ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)'}; gap: 14px; align-items: stretch; }
  .ec-card { background: ${cardBg}; border: 1.5px solid ${cardBorder}; border-radius: 12px; padding: 12px 14px; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .ec-card-hdr { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .ec-card-title { font: 800 14.5px/1.25 system-ui, sans-serif; color: ${ink}; }
  .ec-verdict { color: #FFFFFF; font: 700 11.5px/1 system-ui, sans-serif; padding: 5px 10px; border-radius: 999px; white-space: nowrap; }
  .ec-chart-box { width: 100%; height: ${isTwo ? '248px' : '278px'}; min-height: 210px; }
  .ec-foot { font: 600 12px/1.35 system-ui, sans-serif; color: ${muted}; text-align: center; }
  @media (max-width: 640px) {
    .ec-grid { grid-template-columns: 1fr; gap: 12px; }
    .ec-chart-box { height: ${isTwo ? '215px' : '270px'}; }
  }
</style>
</head>
<body data-dsl-skin="echarts-compare" data-stage-mode="fixed">
<div class="h5-stage" data-archetype="frameless-canvas" data-shell="frameless-canvas">
  <div class="h5-hdr">
    <span class="h5-badge">${escHtml(spec.badge || 'BIỂU ĐỒ SỐ LIỆU')}</span>
    <h1 class="h5-title" id="title">${escHtml(spec.title)}</h1>
  </div>
  <div class="h5-body">
    <div class="ec-grid" id="sim">${panelHtml}</div>
    ${spec.caption ? `<div class="st-caption">${escHtml(spec.caption)}</div>` : ''}
  </div>
</div>
<script>
(function(){
  var panels = ${panelsJson};
  var palette = ['#059669', '#DC2626', '#2563EB', '#D97706'];
  var handles = [];
  panels.forEach(function(p, idx){
    var el = document.getElementById('ec-chart-' + idx);
    if (!el || !window.EChartsViz) return;
    var fn = p.chartType === 'line' && typeof window.EChartsViz.line === 'function'
      ? window.EChartsViz.line
      : window.EChartsViz.bar;
    if (typeof fn !== 'function') return;
    try {
      var h = fn(el, {
        categories: p.categories,
        unit: p.unit || '',
        series: p.series.map(function(s, sIdx){
          return { name: s.name, data: s.values, values: s.values, color: s.color || palette[sIdx % palette.length] };
        }),
        showValues: true,
        legend: p.series.length > 1,
      });
      if (h) handles.push(h);
    } catch(_) {}
  });
  var tl = gsap.timeline({ paused: true });
  var cards = document.querySelectorAll('.ec-card');
  gsap.set(cards, { opacity: 0, y: 12 });
  tl.to(cards, { opacity: 1, y: 0, duration: 0.22, stagger: 0.14, ease: 'power2.out' }, 0.04);
  window.__seek = function(p) {
    var clamped = Math.max(0, Math.min(1, Number(p) || 0));
    tl.progress(clamped);
    handles.forEach(function(h){
      if (h && typeof h.setProgress === 'function') {
        try { h.setProgress(Math.min(1, clamped * 1.15)); } catch(_) {}
      }
    });
  };
  window.__seek(0.86);
})();
</script>
</body>
</html>`;
}
