/**
 * Offline Slide Blueprint Compiler (TypeScript — < 2ms, 0 token, 0% broken layout).
 *
 * Instead of forcing small 3B-8B local models (Qwen3-4B / Qwen2.5-3B-7B) to hand-code
 * 250 lines of fragile HTML+SVG+GSAP per scene (~2,500 tokens/scene -> slow & error-prone),
 * the local LLM emits a compact structured JSON `SlideBlueprint` (~180-240 tokens/scene)
 * and this deterministic compiler renders 12 magazine-grade, theme-aware, responsive
 * (16:9 & 9:16), 60fps scrubbable H5 scenes with `window.__seek(progress)` built in.
 */

import type { VideoBeat } from '@/core/video-dsl';

export interface SlideBeatLike {
  title: string;
  narration: string;
  bullets?: string[];
  onScreenBullets?: string[];
  visualPrompt?: string;
}

export const SLIDE_BLUEPRINT_LAYOUT_IDS = [
  'compare-2col',
  'step-flow',
  'bar-chart',
  'metric-cards',
  'formula-derivation',
  'timeline',
  'data-table',
  'concept-hub',
  'math-visual-grid',
  'code-walkthrough',
  'pros-cons',
  'summary-takeaways',
] as const;

export type SlideBlueprintLayoutId = (typeof SLIDE_BLUEPRINT_LAYOUT_IDS)[number];

export interface SlideBlueprintItem {
  label: string;
  detail?: string;
  value?: number;
  unit?: string;
  badge?: string;
  side?: 'left' | 'right';
}

export interface SlideBlueprint {
  layoutId: SlideBlueprintLayoutId;
  eyebrow: string;
  title: string;
  subtitle?: string;
  leftTitle?: string;
  rightTitle?: string;
  items: SlideBlueprintItem[];
  columns?: string[];
  rows?: string[][];
  codeLines?: Array<{ code: string; note?: string }>;
  highlightNote?: string;
  accentHex?: string;
  /** Optional unit grid count for `math-visual-grid` (e.g. 24, 30, 100) */
  gridTotal?: number;
  gridGroupSize?: number;
}

function escHtml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clampText(s: string | undefined, maxLen: number): string {
  const clean = String(s ?? '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1)).trim()}…`;
}

function normalizeLayoutId(raw: unknown, fallback: SlideBlueprintLayoutId): SlideBlueprintLayoutId {
  const s = String(raw ?? '').trim().toLowerCase();
  if ((SLIDE_BLUEPRINT_LAYOUT_IDS as readonly string[]).includes(s)) {
    return s as SlideBlueprintLayoutId;
  }
  if (/so sánh|compare|đối chiếu|khác biệt/.test(s)) return 'compare-2col';
  if (/quy trình|step|bước|luồng|flow/.test(s)) return 'step-flow';
  if (/biểu đồ|chart|số liệu|tỷ lệ|phần trăm/.test(s)) return 'bar-chart';
  if (/chỉ số|metric|kpi|thông số/.test(s)) return 'metric-cards';
  if (/công thức|formula|phương trình|định lý|tính/.test(s)) return 'formula-derivation';
  if (/thời gian|timeline|lịch sử|giai đoạn/.test(s)) return 'timeline';
  if (/bảng|table|ma trận/.test(s)) return 'data-table';
  if (/tư duy|hub|nhánh|khái niệm|cấu tạo/.test(s)) return 'concept-hub';
  if (/khối|đếm|chục|đơn vị|lưới|phân số/.test(s)) return 'math-visual-grid';
  if (/code|lập trình|hàm|thuật toán|python|rust|sql|c\+\+/.test(s)) return 'code-walkthrough';
  if (/ưu.*nhược|nên.*tránh|đúng.*sai|pros/.test(s)) return 'pros-cons';
  if (/tổng kết|ghi nhớ|kết luận|summary/.test(s)) return 'summary-takeaways';
  return fallback;
}

export function inferBestBlueprintLayout(
  beat: SlideBeatLike | VideoBeat,
  beatIndex: number,
  totalBeats: number,
): SlideBlueprintLayoutId {
  const bLike = beat as SlideBeatLike;
  const bulletList = bLike.onScreenBullets ?? bLike.bullets ?? [];
  const hay = `${beat.title} ${beat.narration} ${bLike.visualPrompt ?? ''} ${bulletList.join(' ')}`.toLowerCase();
  if (beatIndex === totalBeats - 1 && totalBeats >= 3) return 'summary-takeaways';
  if (/so sánh|khác nhau|đối chiếu|ngược lại|vs\b|bên trái.*bên phải/.test(hay)) return 'compare-2col';
  if (/ưu điểm|nhược điểm|hạn chế|lưu ý nên|tránh/.test(hay)) return 'pros-cons';
  if (/công thức|=|\+|−|×|÷|đạo hàm|tích phân|phương trình|định lý|sin|cos|π/.test(hay)) return 'formula-derivation';
  if (/khối lập phương|nhóm 10|hàng chục|đếm nhanh|phân số|hình vuông|ô vuông/.test(hay)) return 'math-visual-grid';
  if (/python|rust|c\+\+|javascript|sql|select |function |def |fn |biến|vòng lặp|con trỏ/.test(hay)) return 'code-walkthrough';
  if (/biểu đồ|tăng trưởng|phần trăm|%|\d+\s*(tỷ|triệu|nghìn|mét|độ|kg)/.test(hay)) return 'bar-chart';
  if (/bước 1|quy trình|trình tự|giai đoạn|cơ chế|chu trình/.test(hay)) return 'step-flow';
  if (/lịch sử|thế kỷ|năm \d{3,4}|mốc thời gian|phát triển qua/.test(hay)) return 'timeline';
  if (/bảng|phân loại|danh sách|cột|hàng/.test(hay)) return 'data-table';
  if (/cấu tạo|thành phần|yếu tố|trung tâm|hệ thống/.test(hay)) return 'concept-hub';
  const cycle: SlideBlueprintLayoutId[] = ['metric-cards', 'step-flow', 'concept-hub', 'compare-2col'];
  return cycle[beatIndex % cycle.length];
}

export function buildFallbackSlideBlueprint(
  beat: SlideBeatLike | VideoBeat,
  domain: string,
  beatIndex = 0,
  totalBeats = 6,
): SlideBlueprint {
  const layoutId = inferBestBlueprintLayout(beat, beatIndex, totalBeats);
  const bLike = beat as SlideBeatLike;
  const bullets = (bLike.onScreenBullets ?? bLike.bullets ?? []).filter((x) => x.trim().length > 0);
  const sentences = beat.narration
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const sourceItems =
    bullets.length >= 2
      ? bullets.slice(0, 5)
      : sentences.slice(0, 4).map((s) => clampText(s, 72));

  const items: SlideBlueprintItem[] = (sourceItems.length > 0 ? sourceItems : [beat.title]).map(
    (txt, idx) => {
      const colonIdx = txt.indexOf(':');
      const hasSplit = colonIdx > 2 && colonIdx < 36;
      const label = hasSplit ? clampText(txt.slice(0, colonIdx), 36) : clampText(txt, 46);
      const detail = hasSplit ? clampText(txt.slice(colonIdx + 1), 82) : undefined;
      const numMatch = txt.match(/(\d+(?:[.,]\d+)?)/);
      return {
        label,
        detail,
        value: numMatch ? Number(numMatch[1].replace(',', '.')) : (idx + 1) * 25,
        badge: `0${idx + 1}`,
        side: idx % 2 === 0 ? 'left' : 'right',
      };
    },
  );

  return {
    layoutId,
    eyebrow: clampText(domain || 'BÀI GIẢNG TRỰC QUAN', 36),
    title: clampText(beat.title || 'Nội dung trọng tâm', 68),
    subtitle: sentences[0] ? clampText(sentences[0], 96) : undefined,
    leftTitle: layoutId === 'pros-cons' ? 'Điểm mạnh / Nên làm' : 'Cách tiếp cận 1',
    rightTitle: layoutId === 'pros-cons' ? 'Lưu ý / Cần tránh' : 'Cách tiếp cận 2',
    items,
    highlightNote: sentences[sentences.length - 1]
      ? clampText(sentences[sentences.length - 1], 92)
      : undefined,
  };
}

/**
 * Tolerant JSON parser for small 3B-8B local models (strips <think> blocks, markdown fences,
 * trailing commas, and repairs missing fields via deterministic fallback).
 */
export function parseSlideBlueprintFromLlm(
  rawText: string,
  beat: SlideBeatLike | VideoBeat,
  domain: string,
  beatIndex = 0,
  totalBeats = 6,
): SlideBlueprint {
  const fallback = buildFallbackSlideBlueprint(beat, domain, beatIndex, totalBeats);
  const cleaned = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    return fallback;
  }

  let jsonSlice = cleaned.slice(start, end + 1);
  // Repair common small-LLM trailing commas before } or ]
  jsonSlice = jsonSlice.replace(/,\s*([}\]])/g, '$1');

  try {
    const raw = JSON.parse(jsonSlice) as Record<string, unknown>;
    const layoutId = normalizeLayoutId(raw.layoutId ?? raw.layout, fallback.layoutId);
    const rawItems = Array.isArray(raw.items) ? raw.items : [];
    const items: SlideBlueprintItem[] = rawItems
      .slice(0, 6)
      .map((entry, idx) => {
        if (typeof entry === 'string') {
          return {
            label: clampText(entry, 56),
            badge: `0${idx + 1}`,
            side: idx % 2 === 0 ? ('left' as const) : ('right' as const),
          };
        }
        if (entry && typeof entry === 'object') {
          const obj = entry as Record<string, unknown>;
          const label = clampText(String(obj.label ?? obj.title ?? obj.name ?? ''), 56);
          if (!label) return null;
          const numVal =
            typeof obj.value === 'number' && Number.isFinite(obj.value)
              ? obj.value
              : typeof obj.value === 'string' && !Number.isNaN(Number(obj.value))
                ? Number(obj.value)
                : undefined;
          return {
            label,
            detail: obj.detail ? clampText(String(obj.detail), 96) : undefined,
            value: numVal,
            unit: obj.unit ? clampText(String(obj.unit), 16) : undefined,
            badge: obj.badge ? clampText(String(obj.badge), 18) : `0${idx + 1}`,
            side: obj.side === 'right' ? ('right' as const) : ('left' as const),
          };
        }
        return null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const columns = Array.isArray(raw.columns)
      ? raw.columns.map((c) => clampText(String(c), 28)).filter(Boolean).slice(0, 4)
      : undefined;
    const rows = Array.isArray(raw.rows)
      ? raw.rows
          .filter((r) => Array.isArray(r))
          .slice(0, 5)
          .map((r) => (r as unknown[]).map((c) => clampText(String(c), 42)).slice(0, 4))
      : undefined;
    const codeLines = Array.isArray(raw.codeLines)
      ? raw.codeLines
          .slice(0, 8)
          .map((l) => {
            if (typeof l === 'string') return { code: clampText(l, 72) };
            if (l && typeof l === 'object') {
              const o = l as Record<string, unknown>;
              return {
                code: clampText(String(o.code ?? ''), 72),
                note: o.note ? clampText(String(o.note), 56) : undefined,
              };
            }
            return null;
          })
          .filter((x): x is NonNullable<typeof x> => x !== null && x.code.length > 0)
      : undefined;

    return {
      layoutId,
      eyebrow: clampText(String(raw.eyebrow ?? fallback.eyebrow), 36) || fallback.eyebrow,
      title: clampText(String(raw.title ?? fallback.title), 68) || fallback.title,
      subtitle: raw.subtitle ? clampText(String(raw.subtitle), 96) : fallback.subtitle,
      leftTitle: raw.leftTitle ? clampText(String(raw.leftTitle), 36) : fallback.leftTitle,
      rightTitle: raw.rightTitle ? clampText(String(raw.rightTitle), 36) : fallback.rightTitle,
      items: items.length > 0 ? items : fallback.items,
      columns,
      rows,
      codeLines,
      highlightNote: raw.highlightNote
        ? clampText(String(raw.highlightNote), 96)
        : fallback.highlightNote,
      accentHex:
        typeof raw.accentHex === 'string' && /^#[0-9a-f]{6}$/i.test(raw.accentHex.trim())
          ? raw.accentHex.trim()
          : undefined,
      gridTotal:
        typeof raw.gridTotal === 'number' && raw.gridTotal >= 4 && raw.gridTotal <= 100
          ? Math.round(raw.gridTotal)
          : undefined,
      gridGroupSize:
        typeof raw.gridGroupSize === 'number' && raw.gridGroupSize >= 2 && raw.gridGroupSize <= 20
          ? Math.round(raw.gridGroupSize)
          : undefined,
    };
  } catch {
    return fallback;
  }
}

export function buildOfflineBlueprintPrompt(params: {
  beat: SlideBeatLike | VideoBeat;
  domain: string;
  projectTitle: string;
  beatIndex: number;
  totalBeats: number;
}): { systemPrompt: string; userPrompt: string } {
  const suggested = inferBestBlueprintLayout(params.beat, params.beatIndex, params.totalBeats);
  const bLike = params.beat as SlideBeatLike;
  const bulletList = bLike.onScreenBullets ?? bLike.bullets ?? [];
  const systemPrompt = [
    'Bạn là chuyên gia thiết kế Slide bài giảng tương tác. CHỈ TRẢ VỀ ĐÚNG 1 OBJECT JSON HỢP LỆ (không markdown, không giải thích).',
    `Chọn "layoutId" phù hợp nhất trong 12 mẫu: ${SLIDE_BLUEPRINT_LAYOUT_IDS.join(', ')}.`,
    'Schema JSON:',
    '{"layoutId":"step-flow","eyebrow":"CHỦ ĐỀ NGẮN","title":"Tiêu đề slide <= 55 ký tự","subtitle":"Câu dẫn ngắn <= 85 ký tự","leftTitle":"Cột trái (nếu compare-2col/pros-cons)","rightTitle":"Cột phải","items":[{"label":"Ý ngắn <= 42 ký tự","detail":"Giải thích gọn <= 78 ký tự","value":45,"unit":"%","badge":"01","side":"left"}],"columns":["Cột 1","Cột 2","Cột 3"],"rows":[["Ô 1","Ô 2","Ô 3"]],"codeLines":[{"code":"x = 10","note":"Gán biến"}],"highlightNote":"Kết luận đọng lại <= 85 ký tự"}',
    'Quy tắc: Toàn bộ chữ bằng tiếng Việt có dấu chuẩn, cực ngắn gọn (không chép nguyên đoạn dài), 3-5 items, không bịa số liệu vô lý.',
  ].join('\n');

  const userPrompt = [
    `Môn/Lĩnh vực: ${params.domain}`,
    `Bài giảng: ${params.projectTitle} (Cảnh ${params.beatIndex + 1}/${params.totalBeats})`,
    `Gợi ý bố cục phù hợp: ${suggested}`,
    `Tiêu đề cảnh: ${params.beat.title}`,
    `Lời giảng: ${params.beat.narration}`,
    bulletList.length
      ? `Ý chính: ${bulletList.join(' | ')}`
      : '',
    'Xuất đúng 1 JSON SlideBlueprint:',
  ]
    .filter(Boolean)
    .join('\n');

  return { systemPrompt, userPrompt };
}

function renderBodyForBlueprint(bp: SlideBlueprint): string {
  const items = bp.items.length > 0 ? bp.items : [{ label: bp.title }];

  switch (bp.layoutId) {
    case 'compare-2col':
    case 'pros-cons': {
      const isPros = bp.layoutId === 'pros-cons';
      const leftItems = items.filter((i, idx) => (i.side ? i.side === 'left' : idx % 2 === 0));
      const rightItems = items.filter((i, idx) => (i.side ? i.side === 'right' : idx % 2 === 1));
      const finalLeft = leftItems.length ? leftItems : items.slice(0, Math.ceil(items.length / 2));
      const finalRight = rightItems.length ? rightItems : items.slice(Math.ceil(items.length / 2));
      const renderList = (arr: SlideBlueprintItem[], offset: number) =>
        arr
          .map(
            (it, idx) => `
          <div class="bp-row reveal" data-step="${offset + idx}">
            <div class="bp-dot"></div>
            <div>
              <div class="bp-item-title">${escHtml(it.label)}</div>
              ${it.detail ? `<div class="bp-item-desc">${escHtml(it.detail)}</div>` : ''}
            </div>
          </div>`,
          )
          .join('');
      return `
        <div class="bp-grid-2">
          <div class="bp-card bp-card-left reveal" data-step="0">
            <div class="bp-card-badge ${isPros ? 'badge-ok' : 'badge-a'}">${escHtml(bp.leftTitle || (isPros ? 'Ưu điểm • Nên làm' : 'Nhóm A'))}</div>
            <div class="bp-stack">${renderList(finalLeft, 1)}</div>
          </div>
          <div class="bp-card bp-card-right reveal" data-step="1">
            <div class="bp-card-badge ${isPros ? 'badge-warn' : 'badge-b'}">${escHtml(bp.rightTitle || (isPros ? 'Lưu ý • Cần tránh' : 'Nhóm B'))}</div>
            <div class="bp-stack">${renderList(finalRight, 1 + finalLeft.length)}</div>
          </div>
        </div>`;
    }

    case 'step-flow': {
      const steps = items.slice(0, 5);
      return `
        <div class="bp-steps" style="--n:${steps.length}">
          ${steps
            .map(
              (it, idx) => `
            <div class="bp-step-card reveal" data-step="${idx}">
              <div class="bp-step-num">${escHtml(it.badge || String(idx + 1).padStart(2, '0'))}</div>
              <div class="bp-item-title">${escHtml(it.label)}</div>
              ${it.detail ? `<div class="bp-item-desc">${escHtml(it.detail)}</div>` : ''}
            </div>`,
            )
            .join('')}
        </div>`;
    }

    case 'bar-chart': {
      const bars = items.slice(0, 5);
      const maxVal = Math.max(1, ...bars.map((b, i) => (typeof b.value === 'number' && b.value > 0 ? b.value : (i + 1) * 20)));
      return `
        <div class="bp-card bp-chart-wrap reveal" data-step="0">
          <div class="bp-bars">
            ${bars
              .map((b, idx) => {
                const v = typeof b.value === 'number' && b.value > 0 ? b.value : (idx + 1) * 20;
                const pct = Math.max(14, Math.min(100, Math.round((v / maxVal) * 100)));
                return `
              <div class="bp-bar-col reveal" data-step="${idx}" data-bar-pct="${pct}">
                <div class="bp-bar-val">${escHtml(String(v))}${escHtml(b.unit || '')}</div>
                <div class="bp-bar-track">
                  <div class="bp-bar-fill" style="--target-h:${pct}%"></div>
                </div>
                <div class="bp-bar-lbl">${escHtml(b.label)}</div>
              </div>`;
              })
              .join('')}
          </div>
        </div>`;
    }

    case 'metric-cards': {
      const cards = items.slice(0, 4);
      return `
        <div class="bp-metrics" style="--cols:${Math.min(4, Math.max(2, cards.length))}">
          ${cards
            .map(
              (it, idx) => `
            <div class="bp-metric-card reveal" data-step="${idx}">
              <div class="bp-metric-val">${escHtml(it.value !== undefined ? `${it.value}${it.unit || ''}` : it.badge || `0${idx + 1}`)}</div>
              <div class="bp-item-title">${escHtml(it.label)}</div>
              ${it.detail ? `<div class="bp-item-desc">${escHtml(it.detail)}</div>` : ''}
            </div>`,
            )
            .join('')}
        </div>`;
    }

    case 'formula-derivation': {
      const lines = items.slice(0, 4);
      return `
        <div class="bp-formula-list">
          ${lines
            .map(
              (it, idx) => `
            <div class="bp-formula-row reveal" data-step="${idx}">
              <span class="bp-step-num">${escHtml(it.badge || `B${idx + 1}`)}</span>
              <div class="bp-formula-expr">${escHtml(it.label)}</div>
              ${it.detail ? `<div class="bp-formula-note">${escHtml(it.detail)}</div>` : ''}
            </div>`,
            )
            .join('')}
        </div>`;
    }

    case 'timeline': {
      const nodes = items.slice(0, 5);
      return `
        <div class="bp-timeline">
          <div class="bp-tl-line"><div class="bp-tl-fill" id="bp-tl-fill"></div></div>
          <div class="bp-tl-grid" style="--n:${nodes.length}">
            ${nodes
              .map(
                (it, idx) => `
              <div class="bp-tl-node reveal" data-step="${idx}">
                <div class="bp-tl-badge">${escHtml(it.badge || `Mốc ${idx + 1}`)}</div>
                <div class="bp-item-title">${escHtml(it.label)}</div>
                ${it.detail ? `<div class="bp-item-desc">${escHtml(it.detail)}</div>` : ''}
              </div>`,
              )
              .join('')}
          </div>
        </div>`;
    }

    case 'data-table': {
      const cols = bp.columns && bp.columns.length >= 2 ? bp.columns : ['Hạng mục', 'Nội dung chính', 'Ghi chú'];
      const rows =
        bp.rows && bp.rows.length > 0
          ? bp.rows
          : items.slice(0, 5).map((it, idx) => [
              it.badge || `0${idx + 1}`,
              it.label,
              it.detail || (it.value !== undefined ? `${it.value}${it.unit || ''}` : '—'),
            ]);
      return `
        <div class="bp-card bp-table-wrap reveal" data-step="0">
          <table class="bp-table">
            <thead><tr>${cols.map((c) => `<th>${escHtml(c)}</th>`).join('')}</tr></thead>
            <tbody>
              ${rows
                .map(
                  (r, idx) =>
                    `<tr class="reveal" data-step="${idx}">${cols
                      .map((_, ci) => `<td>${escHtml(r[ci] ?? '—')}</td>`)
                      .join('')}</tr>`,
                )
                .join('')}
            </tbody>
          </table>
        </div>`;
    }

    case 'concept-hub': {
      const spokes = items.slice(0, 6);
      const cx = 480;
      const cy = 220;
      const rx = 310;
      const ry = 148;
      const svgLines = spokes
        .map((_, idx) => {
          const angle = (-Math.PI / 2) + (idx * 2 * Math.PI) / spokes.length;
          const x2 = Math.round(cx + Math.cos(angle) * rx);
          const y2 = Math.round(cy + Math.sin(angle) * ry);
          return `<line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" class="bp-hub-edge reveal" data-step="${idx}" />`;
        })
        .join('');
      const svgNodes = spokes
        .map((it, idx) => {
          const angle = (-Math.PI / 2) + (idx * 2 * Math.PI) / spokes.length;
          const x = Math.round(cx + Math.cos(angle) * rx);
          const y = Math.round(cy + Math.sin(angle) * ry);
          return `
            <g class="reveal" data-step="${idx}" transform="translate(${x - 115}, ${y - 34})">
              <rect width="230" height="68" rx="14" class="bp-hub-box" />
              <text x="115" y="30" text-anchor="middle" class="bp-hub-txt">${escHtml(clampText(it.label, 24))}</text>
              <text x="115" y="51" text-anchor="middle" class="bp-hub-sub">${escHtml(clampText(it.detail || it.badge || '', 28))}</text>
            </g>`;
        })
        .join('');
      return `
        <div class="bp-hub-wrap">
          <svg viewBox="0 0 960 440" class="bp-hub-svg" preserveAspectRatio="xMidYMid meet">
            ${svgLines}
            <g transform="translate(${cx - 125}, ${cy - 44})">
              <rect width="250" height="88" rx="22" class="bp-hub-core" />
              <text x="125" y="40" text-anchor="middle" class="bp-hub-core-txt">${escHtml(clampText(bp.title, 22))}</text>
              <text x="125" y="64" text-anchor="middle" class="bp-hub-core-sub">${escHtml(clampText(bp.eyebrow, 24))}</text>
            </g>
            ${svgNodes}
          </svg>
        </div>`;
    }

    case 'math-visual-grid': {
      const total = Math.max(10, Math.min(60, bp.gridTotal ?? 30));
      const groupSize = Math.max(2, Math.min(10, bp.gridGroupSize ?? 10));
      const groups = Math.ceil(total / groupSize);
      const groupHtml = Array.from({ length: groups })
        .map((_, gi) => {
          const count = Math.min(groupSize, total - gi * groupSize);
          const cells = Array.from({ length: count })
            .map(() => `<span class="bp-cube"></span>`)
            .join('');
          return `
            <div class="bp-group reveal" data-step="${gi}">
              <div class="bp-group-cells">${cells}</div>
              <div class="bp-group-lbl">${(gi + 1) * groupSize <= total ? (gi + 1) * groupSize : total}</div>
            </div>`;
        })
        .join('');
      return `
        <div class="bp-card bp-math-wrap">
          <div class="bp-groups">${groupHtml}</div>
          <div class="bp-math-pills">
            ${items
              .slice(0, 3)
              .map(
                (it, idx) =>
                  `<div class="bp-pill-box reveal" data-step="${groups + idx}"><strong>${escHtml(it.label)}</strong>${it.detail ? `<span>${escHtml(it.detail)}</span>` : ''}</div>`,
              )
              .join('')}
          </div>
        </div>`;
    }

    case 'code-walkthrough': {
      const lines =
        bp.codeLines && bp.codeLines.length > 0
          ? bp.codeLines
          : items.slice(0, 6).map((it) => ({ code: it.label, note: it.detail }));
      return `
        <div class="bp-code-card">
          <div class="bp-code-bar"><span></span><span></span><span></span><em>${escHtml(bp.eyebrow)}</em></div>
          <div class="bp-code-body">
            ${lines
              .map(
                (l, idx) => `
              <div class="bp-code-line reveal" data-step="${idx}">
                <span class="bp-ln">${idx + 1}</span>
                <code>${escHtml(l.code)}</code>
                ${l.note ? `<span class="bp-cn">// ${escHtml(l.note)}</span>` : ''}
              </div>`,
              )
              .join('')}
          </div>
        </div>`;
    }

    case 'summary-takeaways':
    default: {
      const points = items.slice(0, 4);
      return `
        <div class="bp-summary-grid">
          ${points
            .map(
              (it, idx) => `
            <div class="bp-summary-card reveal" data-step="${idx}">
              <div class="bp-check">✓</div>
              <div>
                <div class="bp-item-title">${escHtml(it.label)}</div>
                ${it.detail ? `<div class="bp-item-desc">${escHtml(it.detail)}</div>` : ''}
              </div>
            </div>`,
            )
            .join('')}
        </div>`;
    }
  }
}

/**
 * Compiles a structured `SlideBlueprint` into a complete standalone offline H5 HTML document
 * with deterministic 60fps `window.__seek(progress)` animation (0 external CDNs, 16:9 & 9:16 safe).
 */
export function compileSlideBlueprintToH5(bp: SlideBlueprint): string {
  const accent = bp.accentHex || '#38BDF8';
  const bodyContent = renderBodyForBlueprint(bp);

  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escHtml(bp.title)}</title>
<style>
  :root {
    --bp-bg-1: #0B1220;
    --bp-bg-2: #111B2E;
    --bp-surface: rgba(20, 30, 50, 0.86);
    --bp-border: rgba(148, 163, 184, 0.22);
    --bp-text: #F8FAFC;
    --bp-muted: #94A3B8;
    --bp-accent: ${accent};
    --bp-teal: #34D399;
    --bp-amber: #FBBF24;
    --bp-rose: #FB7185;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", Roboto, sans-serif;
    background: radial-gradient(circle at 20% 15%, var(--bp-bg-2), var(--bp-bg-1) 70%);
    color: var(--bp-text);
  }
  .stage {
    width: 100%; height: 100%;
    padding: 3.4vh 4.2vw 12.5vh 4.2vw;
    display: flex; flex-direction: column; justify-content: space-between; gap: 1.8vh;
    background-image: linear-gradient(rgba(148,163,184,0.06) 1px, transparent 1px),
                      linear-gradient(90deg, rgba(148,163,184,0.06) 1px, transparent 1px);
    background-size: 40px 40px;
  }
  .hdr { text-align: center; flex-shrink: 0; display: flex; flex-direction: column; align-items: center; gap: 0.7vh; }
  .eyebrow {
    display: inline-block; padding: 0.45vh 1.2vw; border-radius: 999px;
    font-size: clamp(10px, 1.55vmin, 14px); font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase;
    background: rgba(56, 189, 248, 0.16); color: var(--bp-accent); border: 1px solid rgba(56, 189, 248, 0.35);
  }
  .title { font-size: clamp(19px, 3.8vmin, 38px); font-weight: 800; line-height: 1.18; letter-spacing: -0.02em; max-width: 90%; }
  .subtitle { font-size: clamp(12px, 1.85vmin, 17px); color: var(--bp-muted); max-width: 78%; line-height: 1.35; }
  .main { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; width: 100%; }
  .foot-note {
    flex-shrink: 0; align-self: center; max-width: 86%;
    padding: 0.9vh 1.8vw; border-radius: 12px;
    background: rgba(56, 189, 248, 0.12); border: 1px solid rgba(56, 189, 248, 0.3);
    font-size: clamp(12px, 1.75vmin, 16px); font-weight: 600; text-align: center; color: #E0F2FE;
  }
  .reveal { opacity: 0; transform: translateY(16px) scale(0.97); transition: none; }
  .bp-card {
    background: var(--bp-surface); border: 1px solid var(--bp-border);
    border-radius: 18px; padding: 2.2vh 2vw; box-shadow: 0 18px 40px rgba(0,0,0,0.28);
  }
  .bp-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 2vw; width: 100%; max-width: 1080px; }
  .bp-card-badge {
    display: inline-block; padding: 0.5vh 1vw; border-radius: 999px; margin-bottom: 1.6vh;
    font-size: clamp(11px, 1.65vmin, 15px); font-weight: 800;
  }
  .badge-a { background: rgba(56,189,248,0.18); color: #38BDF8; }
  .badge-b { background: rgba(52,211,153,0.18); color: #34D399; }
  .badge-ok { background: rgba(52,211,153,0.2); color: #34D399; }
  .badge-warn { background: rgba(251,113,133,0.2); color: #FB7185; }
  .bp-stack { display: flex; flex-direction: column; gap: 1.4vh; }
  .bp-row { display: flex; align-items: flex-start; gap: 12px; padding: 1vh 1vw; border-radius: 12px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); }
  .bp-dot { width: 9px; height: 9px; border-radius: 999px; margin-top: 7px; flex-shrink: 0; background: var(--bp-accent); }
  .bp-item-title { font-size: clamp(13px, 2.05vmin, 19px); font-weight: 700; line-height: 1.28; }
  .bp-item-desc { font-size: clamp(11px, 1.65vmin, 15px); color: var(--bp-muted); margin-top: 4px; line-height: 1.35; }
  .bp-steps { display: grid; grid-template-columns: repeat(var(--n, 4), minmax(0, 1fr)); gap: 1.4vw; width: 100%; max-width: 1120px; }
  .bp-step-card { background: var(--bp-surface); border: 1px solid var(--bp-border); border-radius: 16px; padding: 2vh 1.4vw; display: flex; flex-direction: column; gap: 0.9vh; }
  .bp-step-num {
    display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; border-radius: 10px;
    background: rgba(56,189,248,0.18); color: var(--bp-accent); font-weight: 800; font-size: 14px; flex-shrink: 0;
  }
  .bp-chart-wrap { width: 100%; max-width: 980px; height: 100%; max-height: 46vh; display: flex; align-items: stretch; }
  .bp-bars { display: flex; align-items: flex-end; justify-content: space-around; gap: 2vw; width: 100%; height: 100%; padding-top: 2vh; }
  .bp-bar-col { flex: 1; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 0.8vh; }
  .bp-bar-val { font-size: clamp(13px, 2.1vmin, 20px); font-weight: 800; color: var(--bp-amber); }
  .bp-bar-track { width: 62%; max-width: 84px; flex: 1; background: rgba(255,255,255,0.06); border-radius: 12px 12px 6px 6px; display: flex; align-items: flex-end; overflow: hidden; }
  .bp-bar-fill { width: 100%; height: 0%; border-radius: 10px 10px 4px 4px; background: linear-gradient(180deg, #38BDF8, #2563EB); }
  .bp-bar-lbl { font-size: clamp(11px, 1.65vmin, 15px); font-weight: 700; text-align: center; }
  .bp-metrics { display: grid; grid-template-columns: repeat(var(--cols, 3), minmax(0, 1fr)); gap: 1.6vw; width: 100%; max-width: 1080px; }
  .bp-metric-card { background: var(--bp-surface); border: 1px solid var(--bp-border); border-radius: 18px; padding: 2.6vh 1.8vw; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 1vh; }
  .bp-metric-val { font-size: clamp(24px, 4.6vmin, 46px); font-weight: 900; color: var(--bp-accent); line-height: 1.05; }
  .bp-formula-list { display: flex; flex-direction: column; gap: 1.4vh; width: 100%; max-width: 960px; }
  .bp-formula-row { display: flex; align-items: center; gap: 1.4vw; background: var(--bp-surface); border: 1px solid var(--bp-border); border-radius: 14px; padding: 1.6vh 1.8vw; }
  .bp-formula-expr { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: clamp(15px, 2.4vmin, 24px); font-weight: 800; color: #FDE68A; flex: 1; }
  .bp-formula-note { font-size: clamp(11px, 1.6vmin, 15px); color: var(--bp-muted); max-width: 40%; text-align: right; }
  .bp-timeline { position: relative; width: 100%; max-width: 1100px; display: flex; flex-direction: column; gap: 2.2vh; }
  .bp-tl-line { height: 5px; border-radius: 99px; background: rgba(255,255,255,0.12); overflow: hidden; }
  .bp-tl-fill { height: 100%; width: 0%; background: linear-gradient(90deg, var(--bp-accent), var(--bp-teal)); }
  .bp-tl-grid { display: grid; grid-template-columns: repeat(var(--n, 4), minmax(0, 1fr)); gap: 1.4vw; }
  .bp-tl-node { background: var(--bp-surface); border: 1px solid var(--bp-border); border-radius: 14px; padding: 1.6vh 1.3vw; }
  .bp-tl-badge { display: inline-block; padding: 3px 10px; border-radius: 999px; background: rgba(52,211,153,0.18); color: var(--bp-teal); font-size: 12px; font-weight: 800; margin-bottom: 8px; }
  .bp-table-wrap { width: 100%; max-width: 1020px; padding: 1.4vh 1.4vw; }
  .bp-table { width: 100%; border-collapse: collapse; font-size: clamp(12px, 1.8vmin, 16px); }
  .bp-table th { text-align: left; padding: 1.2vh 1.2vw; color: var(--bp-accent); border-bottom: 1px solid var(--bp-border); font-weight: 800; }
  .bp-table td { padding: 1.2vh 1.2vw; border-bottom: 1px solid rgba(255,255,255,0.06); }
  .bp-hub-wrap { width: 100%; height: 100%; max-width: 1040px; max-height: 52vh; display: flex; align-items: center; justify-content: center; }
  .bp-hub-svg { width: 100%; height: 100%; }
  .bp-hub-edge { stroke: rgba(56,189,248,0.55); stroke-width: 2.5; stroke-dasharray: 6 5; }
  .bp-hub-core { fill: #1D4ED8; stroke: #60A5FA; stroke-width: 2.5; }
  .bp-hub-core-txt { fill: #FFFFFF; font-size: 17px; font-weight: 800; }
  .bp-hub-core-sub { fill: #BFDBFE; font-size: 12px; font-weight: 700; }
  .bp-hub-box { fill: rgba(15,23,42,0.92); stroke: rgba(148,163,184,0.35); stroke-width: 1.8; }
  .bp-hub-txt { fill: #F8FAFC; font-size: 14px; font-weight: 700; }
  .bp-hub-sub { fill: #94A3B8; font-size: 11px; }
  .bp-math-wrap { width: 100%; max-width: 1020px; display: flex; flex-direction: column; gap: 2vh; align-items: center; }
  .bp-groups { display: flex; flex-wrap: wrap; gap: 1.4vw; justify-content: center; }
  .bp-group { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px; border-radius: 12px; background: rgba(255,255,255,0.04); border: 1px solid var(--bp-border); }
  .bp-group-cells { display: grid; grid-template-columns: repeat(5, 16px); gap: 5px; }
  .bp-cube { width: 16px; height: 16px; border-radius: 4px; background: linear-gradient(135deg, #38BDF8, #2563EB); box-shadow: inset 0 1px 1px rgba(255,255,255,0.4); }
  .bp-group-lbl { font-size: 13px; font-weight: 800; color: var(--bp-amber); }
  .bp-math-pills { display: flex; flex-wrap: wrap; gap: 1vw; justify-content: center; }
  .bp-pill-box { padding: 0.9vh 1.3vw; border-radius: 12px; background: rgba(52,211,153,0.14); border: 1px solid rgba(52,211,153,0.35); display: flex; gap: 8px; align-items: baseline; font-size: clamp(12px, 1.7vmin, 15px); }
  .bp-pill-box span { color: var(--bp-muted); font-size: 0.9em; }
  .bp-code-card { width: 100%; max-width: 980px; border-radius: 16px; overflow: hidden; background: #0D1117; border: 1px solid rgba(148,163,184,0.28); }
  .bp-code-bar { display: flex; align-items: center; gap: 7px; padding: 10px 16px; background: rgba(255,255,255,0.05); border-bottom: 1px solid rgba(255,255,255,0.08); }
  .bp-code-bar span { width: 10px; height: 10px; border-radius: 99px; background: #475569; }
  .bp-code-bar em { margin-left: 8px; font-style: normal; font-size: 12px; font-weight: 700; color: var(--bp-muted); }
  .bp-code-body { padding: 1.6vh 1.6vw; display: flex; flex-direction: column; gap: 0.8vh; font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: clamp(12px, 1.8vmin, 16px); }
  .bp-code-line { display: flex; align-items: baseline; gap: 14px; padding: 5px 10px; border-radius: 8px; }
  .bp-code-line.active-line { background: rgba(56,189,248,0.14); }
  .bp-ln { color: #64748B; min-width: 22px; text-align: right; user-select: none; }
  .bp-code-line code { color: #E2E8F0; font-weight: 600; }
  .bp-cn { color: #34D399; font-size: 0.88em; margin-left: auto; }
  .bp-summary-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.6vw; width: 100%; max-width: 1020px; }
  .bp-summary-card { display: flex; align-items: flex-start; gap: 14px; background: var(--bp-surface); border: 1px solid var(--bp-border); border-radius: 16px; padding: 2vh 1.6vw; }
  .bp-check { width: 32px; height: 32px; border-radius: 10px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; background: rgba(52,211,153,0.2); color: #34D399; font-weight: 900; font-size: 17px; }
  @media (max-aspect-ratio: 1/1) {
    .bp-grid-2, .bp-steps, .bp-metrics, .bp-tl-grid, .bp-summary-grid { grid-template-columns: 1fr; }
    .bp-formula-row { flex-direction: column; align-items: flex-start; }
    .bp-formula-note { max-width: 100%; text-align: left; }
  }
</style>
</head>
<body>
<div class="stage">
  <header class="hdr">
    <span class="eyebrow">${escHtml(bp.eyebrow)}</span>
    <h1 class="title">${escHtml(bp.title)}</h1>
    ${bp.subtitle ? `<p class="subtitle">${escHtml(bp.subtitle)}</p>` : ''}
  </header>
  <main class="main">${bodyContent}</main>
  ${bp.highlightNote ? `<footer class="foot-note reveal" data-step="99">${escHtml(bp.highlightNote)}</footer>` : ''}
</div>
<script>
(function(){
  var reveals = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  var steps = reveals.map(function(el, i) {
    var s = parseInt(el.getAttribute('data-step') || String(i), 10);
    return { el: el, step: isNaN(s) ? i : s };
  });
  var maxStep = 1;
  steps.forEach(function(item) {
    if (item.step < 90 && item.step > maxStep) maxStep = item.step;
  });
  var tlFill = document.getElementById('bp-tl-fill');

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function easeOut(t) { return 1 - Math.pow(1 - clamp01(t), 3); }

  window.__seek = function(progress) {
    var p = clamp01(Number(progress) || 0);
    var eff = Math.max(0.18, p);
    var activeIdx = Math.floor(eff * (maxStep + 1));

    steps.forEach(function(item) {
      var start = item.step >= 90 ? 0.52 : (item.step / (maxStep + 1.4)) * 0.48;
      var local = easeOut((eff - start) / 0.20);
      // Keep upcoming steps subtly visible (0.24) so the composition always feels balanced, then pop to 1.0!
      var alpha = item.step >= 90 ? local : (0.24 + 0.76 * local);
      item.el.style.opacity = alpha.toFixed(3);
      var dy = (1 - local) * 12;
      var sc = 0.98 + local * 0.02;
      if (item.el.namespaceURI !== 'http://www.w3.org/2000/svg') {
        item.el.style.transform = 'translateY(' + dy.toFixed(1) + 'px) scale(' + sc.toFixed(3) + ')';
      }

      var barPct = item.el.getAttribute('data-bar-pct');
      if (barPct) {
        var fill = item.el.querySelector('.bp-bar-fill');
        if (fill) fill.style.height = (Number(barPct) * Math.max(0.18, local)).toFixed(1) + '%';
      }
      if (item.el.classList.contains('bp-code-line')) {
        item.el.classList.toggle('active-line', item.step === Math.min(maxStep, activeIdx));
      }
    });

    if (tlFill) {
      tlFill.style.width = (easeOut(eff / 0.72) * 100).toFixed(1) + '%';
    }
  };

  window.addEventListener('message', function(ev) {
    if (ev && ev.data && ev.data.type === 'seek') {
      window.__seek(ev.data.progress);
    }
  });
  window.__seek(0.25);
})();
</script>
</body>
</html>`;
}
