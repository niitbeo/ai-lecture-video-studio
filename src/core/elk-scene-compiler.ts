/**
 * Server-Side ELK Deterministic Diagram & Motion Scene Compiler (`elkjs`)
 *
 * Decouples semantic storytelling (LLM) from geometric layout (Eclipse Layout Kernel).
 * The LLM NEVER guesses pixel coordinates, SVG path strings, or arrow angles for
 * flowcharts, ERDs, state machines, architectures, or cause-effect graphs.
 *
 * Runs server-side in Node.js (~3–15ms) → emits lightweight, self-contained HTML5 + SVG + GSAP
 * with 0 KB ELK payload shipped to browsers or standalone LMS HTML exports!
 *
 * Features built in:
 * - Mathematically guaranteed 0-overlap node placement (Sugiyama / Brandes-Koepf)
 * - Rounded-corner orthogonal edge routing avoiding all boxes & labels
 * - Support for `card`, `table` (ERD/DB/schema), `decision`, and `pill` nodes + optional `groups`
 * - Open borderless editorial notes (respecting card-reduction design principle)
 * - HyperFrames-grade motion: kinetic word-blur headline, progressive step reveal,
 *   riding-tip arrows, glowing data packet flow, and cinematic camera focus zoom!
 */

import ELK from 'elkjs/lib/elk.bundled.js';
import { getVideoTheme, type AspectRatio, type VideoThemeId } from '@/core/video-dsl';
import type { AccentTone } from '@/core/scene-dsl-compiler';
import type { SourceGroundingMode } from '@/core/source-grounding';

export type ElkNodeKind = 'card' | 'table' | 'decision' | 'pill';

export interface ElkTableRow {
  badge?: string; // e.g. "PK", "FK", "CHK", "⚡"
  text: string;
  tone?: AccentTone;
}

export interface ElkDiagramNode {
  id: string;
  kind?: ElkNodeKind;
  title: string;
  subtitle?: string;
  badge?: string;
  rows?: ElkTableRow[];
  tone?: AccentTone;
  group?: string;
  /** Reveal order step (1-based). Defaults to topological/array order. */
  step?: number;
}

export interface ElkDiagramEdge {
  from: string;
  to: string;
  label?: string;
  tone?: AccentTone;
  dashed?: boolean;
  /** Optional glowing packet pulse traveling along this edge after it finishes drawing */
  packet?: boolean;
  step?: number;
}

export interface ElkDiagramGroup {
  id: string;
  label: string;
  tone?: AccentTone;
}

export interface ElkEditorialNote {
  title: string;
  body: string;
  tone?: AccentTone;
  step?: number;
}

export interface ElkDiagramSpec {
  template: 'elk-diagram';
  kicker?: string;
  title: string;
  diagramLabel?: string;
  direction?: 'RIGHT' | 'DOWN';
  /** Optional node ID to spotlight with a cinematic camera push-in mid-scene */
  focusNodeId?: string;
  groups?: ElkDiagramGroup[];
  nodes: ElkDiagramNode[];
  edges: ElkDiagramEdge[];
  /** Open borderless editorial notes alongside the diagram (max 3-4 concise items) */
  notes?: ElkEditorialNote[];
  /** Optional plain borderless takeaway line at bottom */
  footnote?: string;
}

export interface CompileElkOptions {
  themeId?: VideoThemeId;
  aspectRatio?: AspectRatio;
}

interface TonePalette {
  stroke: string;
  softBg: string;
  badgeBg: string;
  text: string;
  glow: string;
}

function getTonePalette(tone: AccentTone | undefined, isDark: boolean): TonePalette {
  const t = tone ?? 'blue';
  if (isDark) {
    switch (t) {
      case 'green':
        return {
          stroke: '#34D399',
          softBg: 'rgba(16, 185, 129, 0.12)',
          badgeBg: 'rgba(16, 185, 129, 0.22)',
          text: '#6EE7B7',
          glow: 'rgba(52, 211, 153, 0.35)',
        };
      case 'amber':
        return {
          stroke: '#FBBF24',
          softBg: 'rgba(245, 158, 11, 0.12)',
          badgeBg: 'rgba(245, 158, 11, 0.22)',
          text: '#FDE68A',
          glow: 'rgba(251, 191, 36, 0.35)',
        };
      case 'red':
        return {
          stroke: '#F87171',
          softBg: 'rgba(239, 68, 68, 0.13)',
          badgeBg: 'rgba(239, 68, 68, 0.24)',
          text: '#FCA5A5',
          glow: 'rgba(248, 113, 113, 0.38)',
        };
      case 'purple':
        return {
          stroke: '#A78BFA',
          softBg: 'rgba(139, 92, 246, 0.13)',
          badgeBg: 'rgba(139, 92, 246, 0.24)',
          text: '#DDD6FE',
          glow: 'rgba(167, 139, 250, 0.35)',
        };
      case 'cyan':
        return {
          stroke: '#22D3EE',
          softBg: 'rgba(6, 182, 212, 0.13)',
          badgeBg: 'rgba(6, 182, 212, 0.22)',
          text: '#67E8F9',
          glow: 'rgba(34, 211, 238, 0.35)',
        };
      default:
        return {
          stroke: '#38BDF8',
          softBg: 'rgba(56, 189, 248, 0.12)',
          badgeBg: 'rgba(56, 189, 248, 0.22)',
          text: '#7DD3FC',
          glow: 'rgba(56, 189, 248, 0.35)',
        };
    }
  }
  // High-contrast light editorial palette
  switch (t) {
    case 'green':
      return {
        stroke: '#059669',
        softBg: 'rgba(5, 150, 105, 0.08)',
        badgeBg: 'rgba(5, 150, 105, 0.14)',
        text: '#047857',
        glow: 'rgba(5, 150, 105, 0.22)',
      };
    case 'amber':
      return {
        stroke: '#D97706',
        softBg: 'rgba(217, 119, 6, 0.09)',
        badgeBg: 'rgba(217, 119, 6, 0.16)',
        text: '#B45309',
        glow: 'rgba(217, 119, 6, 0.22)',
      };
    case 'red':
      return {
        stroke: '#DC2626',
        softBg: 'rgba(220, 38, 38, 0.08)',
        badgeBg: 'rgba(220, 38, 38, 0.15)',
        text: '#B91C1C',
        glow: 'rgba(220, 38, 38, 0.22)',
      };
    case 'purple':
      return {
        stroke: '#7C3AED',
        softBg: 'rgba(124, 58, 237, 0.08)',
        badgeBg: 'rgba(124, 58, 237, 0.15)',
        text: '#6D28D9',
        glow: 'rgba(124, 58, 237, 0.22)',
      };
    case 'cyan':
      return {
        stroke: '#0891B2',
        softBg: 'rgba(8, 145, 178, 0.08)',
        badgeBg: 'rgba(8, 145, 178, 0.15)',
        text: '#0E7490',
        glow: 'rgba(8, 145, 178, 0.22)',
      };
    default:
      return {
        stroke: '#2563EB',
        softBg: 'rgba(37, 99, 235, 0.08)',
        badgeBg: 'rgba(37, 99, 235, 0.15)',
        text: '#1D4ED8',
        glow: 'rgba(37, 99, 235, 0.22)',
      };
  }
}

function escapeXml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function approxTextPx(text: string, fontSize: number, bold = false): number {
  const s = String(text ?? '');
  let units = 0;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === ' ' || ch === 'i' || ch === 'l' || ch === 'I' || ch === '.' || ch === ',' || ch === ':') {
      units += 0.38;
    } else if (/[A-ZĐÁÀẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÉÈẺẼẸÊẾỀỂỄỆÓÒỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÚÙỦŨỤƯỨỪỬỮỰÝỲỶỸỴMW]/.test(ch)) {
      units += 0.72;
    } else {
      units += 0.57;
    }
  }
  return Math.ceil(units * fontSize * (bold ? 1.08 : 1.0));
}

function wrapWordsToWidth(text: string, maxPx: number, fontSize: number, maxLines: number, bold = false): string[] {
  const clean = String(text ?? '').trim().replace(/\s+/g, ' ');
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (approxTextPx(candidate, fontSize, bold) <= maxPx || !cur) {
      cur = candidate;
    } else {
      lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  // If truncated and words remain, trim last line cleanly on word boundary
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length + 2) {
    const last = lines[maxLines - 1];
    if (approxTextPx(`${last}…`, fontSize, bold) <= maxPx) {
      lines[maxLines - 1] = `${last}…`;
    }
  }
  return lines;
}

interface MeasuredNode {
  node: ElkDiagramNode;
  kind: ElkNodeKind;
  width: number;
  height: number;
  titleLines: string[];
  subLines: string[];
  rows: ElkTableRow[];
}

function measureNodeBox(node: ElkDiagramNode): MeasuredNode {
  const kind: ElkNodeKind = node.kind ?? (node.rows && node.rows.length > 0 ? 'table' : 'card');
  if (kind === 'table') {
    const rows = (node.rows ?? []).slice(0, 5);
    const titleW = approxTextPx(node.title, 13, true) + 28;
    let maxRowW = titleW;
    for (const r of rows) {
      const badgeW = r.badge ? approxTextPx(r.badge, 9.5, true) + 20 : 0;
      // Table rows render in monospace font ('Fira Code', Consolas) which is wider than proportional text
      const rw = badgeW + approxTextPx(r.text, 12.6, true) + 34;
      if (rw > maxRowW) maxRowW = rw;
    }
    const width = Math.max(180, Math.min(312, maxRowW));
    const height = 34 + Math.max(1, rows.length) * 24 + 10;
    return {
      node,
      kind,
      width,
      height,
      titleLines: wrapWordsToWidth(node.title, width - 24, 13, 1, true),
      subLines: [],
      rows,
    };
  }

  if (kind === 'pill') {
    const titleW = approxTextPx(node.title, 13, true) + 34;
    const width = Math.max(122, Math.min(230, titleW));
    const titleLines = wrapWordsToWidth(node.title, width - 24, 13, 2, true);
    const height = titleLines.length > 1 ? 52 : 40;
    return { node, kind, width, height, titleLines, subLines: [], rows: [] };
  }

  if (kind === 'decision') {
    const maxInnerW = 160;
    const titleLines = wrapWordsToWidth(node.title, maxInnerW, 12.5, 2, true);
    const maxLineW = Math.max(...titleLines.map((l) => approxTextPx(l, 12.5, true)), 92);
    const width = Math.max(150, Math.min(220, maxLineW + 44));
    const height = titleLines.length > 1 ? 74 : 60;
    return { node, kind, width, height, titleLines, subLines: [], rows: [] };
  }

  // Default: 'card'
  const hasBadge = Boolean(node.badge);
  const titleNatural = approxTextPx(node.title, 13.5, true);
  const subNatural = node.subtitle ? approxTextPx(node.subtitle, 11.5, false) : 0;
  const targetW = Math.max(166, Math.min(240, Math.max(titleNatural + 30, Math.min(236, subNatural * 0.62 + 30))));
  const titleLines = wrapWordsToWidth(node.title, targetW - 26, 13.5, 2, true);
  const subLines = node.subtitle ? wrapWordsToWidth(node.subtitle, targetW - 26, 11.5, 2, false) : [];
  const height =
    18 +
    (hasBadge ? 18 : 0) +
    titleLines.length * 18 +
    (subLines.length > 0 ? 5 + subLines.length * 15 : 0) +
    12;
  return {
    node,
    kind,
    width: targetW,
    height: Math.max(58, height),
    titleLines,
    subLines,
    rows: [],
  };
}

interface Point2D {
  x: number;
  y: number;
}

/**
 * Converts an orthogonal ELK polyline into a sleek rounded-corner SVG path (`Q` quadratic corners)
 * so arrows look like Stripe / ByteByteGo / Apple Keynote engineering diagrams.
 */
function buildRoundedOrthoPath(points: Point2D[], cornerRadius = 10): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  // Deduplicate consecutive identical points
  const clean: Point2D[] = [points[0]];
  for (let i = 1; i < points.length; i += 1) {
    const prev = clean[clean.length - 1];
    if (Math.hypot(points[i].x - prev.x, points[i].y - prev.y) > 0.8) {
      clean.push(points[i]);
    }
  }
  if (clean.length === 2) {
    return `M ${clean[0].x.toFixed(1)} ${clean[0].y.toFixed(1)} L ${clean[1].x.toFixed(1)} ${clean[1].y.toFixed(1)}`;
  }
  let d = `M ${clean[0].x.toFixed(1)} ${clean[0].y.toFixed(1)}`;
  for (let i = 1; i < clean.length - 1; i += 1) {
    const p0 = clean[i - 1];
    const p1 = clean[i];
    const p2 = clean[i + 1];
    const d1 = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const d2 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const r = Math.min(cornerRadius, d1 * 0.45, d2 * 0.45);
    if (r < 1.5) {
      d += ` L ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
      continue;
    }
    const ax = p1.x - ((p1.x - p0.x) / d1) * r;
    const ay = p1.y - ((p1.y - p0.y) / d1) * r;
    const bx = p1.x + ((p2.x - p1.x) / d2) * r;
    const by = p1.y + ((p2.y - p1.y) / d2) * r;
    d += ` L ${ax.toFixed(1)} ${ay.toFixed(1)} Q ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`;
  }
  const last = clean[clean.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export function parseAndValidateElkSpec(
  rawText: string,
): { ok: true; spec: ElkDiagramSpec } | { ok: false; error: string } {
  try {
    const cleaned = String(rawText ?? '')
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```\s*$/i, '')
      .trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start === -1 || end <= start) {
      return { ok: false, error: 'Không tìm thấy đối tượng JSON hợp lệ cho ELK Diagram.' };
    }
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as Partial<ElkDiagramSpec>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'JSON ELK không hợp lệ.' };
    }
    if (!parsed.title || typeof parsed.title !== 'string') {
      return { ok: false, error: 'Thiếu trường title.' };
    }
    if (!Array.isArray(parsed.nodes) || parsed.nodes.length < 2) {
      return { ok: false, error: 'Sơ đồ ELK cần ít nhất 2 node.' };
    }
    if (parsed.nodes.length > 9 || (parsed.edges?.length ?? 0) > 14 ||
      (parsed.groups?.length ?? 0) > 4 || (parsed.notes?.length ?? 0) > 4 ||
      parsed.nodes.some(n => (n?.rows?.length ?? 0) > 5 || (n?.rows ?? []).some(r => (r?.badge?.length ?? 0) > 8)) ||
      (parsed.edges ?? []).some(e => (e?.label?.length ?? 0) > 32)) {
      return { ok: false, error: 'Sơ đồ ELK vượt sức chứa; cần chia cảnh, không tự cắt node, cạnh hoặc dữ liệu.' };
    }
    const validIds = new Set<string>();
    const nodes: ElkDiagramNode[] = [];
    for (const rawNode of parsed.nodes.slice(0, 9)) {
      if (!rawNode || typeof rawNode !== 'object') continue;
      const id = String(rawNode.id ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
      const title = String(rawNode.title ?? '').trim();
      if (!id || !title || validIds.has(id)) continue;
      validIds.add(id);
      const kind: ElkNodeKind =
        rawNode.kind === 'table' || rawNode.kind === 'decision' || rawNode.kind === 'pill' || rawNode.kind === 'card'
          ? rawNode.kind
          : Array.isArray(rawNode.rows) && rawNode.rows.length > 0
            ? 'table'
            : 'card';
      nodes.push({
        id,
        kind,
        title,
        subtitle: typeof rawNode.subtitle === 'string' ? rawNode.subtitle.trim() : undefined,
        badge: typeof rawNode.badge === 'string' ? rawNode.badge.trim() : undefined,
        rows: Array.isArray(rawNode.rows)
          ? rawNode.rows
              .slice(0, 5)
              .map((r) => ({
                badge: typeof r?.badge === 'string' ? r.badge.trim().slice(0, 8) : undefined,
                text: String(r?.text ?? '').trim(),
                tone: r?.tone,
              }))
              .filter((r) => r.text.length > 0)
          : undefined,
        tone: rawNode.tone,
        group: typeof rawNode.group === 'string' ? rawNode.group.trim() : undefined,
        step: typeof rawNode.step === 'number' && Number.isFinite(rawNode.step) ? Math.max(1, Math.round(rawNode.step)) : undefined,
      });
    }
    if (nodes.length < 2 || nodes.length !== parsed.nodes.length) {
      return { ok: false, error: 'Node thiếu nội dung hoặc trùng id; không tự bỏ node.' };
    }
    const rawEdges = Array.isArray(parsed.edges) ? parsed.edges : [];
    const edges: ElkDiagramEdge[] = [];
    for (const e of rawEdges.slice(0, 14)) {
      if (!e || typeof e !== 'object') continue;
      const from = String(e.from ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
      const to = String(e.to ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
      if (!from || !to || from === to || !validIds.has(from) || !validIds.has(to)) continue;
      edges.push({
        from,
        to,
        label: typeof e.label === 'string' ? e.label.trim().slice(0, 32) : undefined,
        tone: e.tone,
        dashed: Boolean(e.dashed),
        packet: e.packet !== false,
        step: typeof e.step === 'number' && Number.isFinite(e.step) ? Math.max(1, Math.round(e.step)) : undefined,
      });
    }
    if (edges.length === 0 || edges.length !== rawEdges.length) {
      return { ok: false, error: 'Sơ đồ ELK có cạnh thiếu/sai node hoặc không có cạnh hợp lệ; không tự bỏ cạnh.' };
    }

    const groups: ElkDiagramGroup[] | undefined = Array.isArray(parsed.groups)
      ? parsed.groups
          .slice(0, 4)
          .map((g) => ({
            id: String(g?.id ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '_'),
            label: String(g?.label ?? '').trim(),
            tone: g?.tone,
          }))
          .filter((g) => g.id && g.label)
      : undefined;

    const notes: ElkEditorialNote[] | undefined = Array.isArray(parsed.notes)
      ? parsed.notes
          .slice(0, 4)
          .map((n) => ({
            title: String(n?.title ?? '').trim(),
            body: String(n?.body ?? '').trim(),
            tone: n?.tone,
            step: typeof n?.step === 'number' && Number.isFinite(n.step) ? Math.max(1, Math.round(n.step)) : undefined,
          }))
          .filter((n) => n.title && n.body)
      : undefined;

    const focusNodeId =
      typeof parsed.focusNodeId === 'string' && validIds.has(parsed.focusNodeId.trim())
        ? parsed.focusNodeId.trim()
        : undefined;

    return {
      ok: true,
      spec: {
        template: 'elk-diagram',
        kicker: typeof parsed.kicker === 'string' ? parsed.kicker.trim() : undefined,
        title: parsed.title.trim(),
        diagramLabel: typeof parsed.diagramLabel === 'string' ? parsed.diagramLabel.trim() : undefined,
        direction: parsed.direction === 'DOWN' ? 'DOWN' : 'RIGHT',
        focusNodeId,
        groups: groups && groups.length > 0 ? groups : undefined,
        nodes,
        edges,
        notes: notes && notes.length > 0 ? notes : undefined,
        footnote: typeof parsed.footnote === 'string' ? parsed.footnote.trim() : undefined,
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function buildElkDiagramSystemPrompt(groundingMode?: SourceGroundingMode): string {
  const groundingLine =
    groundingMode === 'strict-source'
      ? 'KHÓA NGUYÊN BẢN (strict-source): Chỉ dùng tên bảng, cột, bước, điều kiện và con số CÓ THẬT trong tài liệu gốc; giữ nguyên từ phủ định ("không", "chưa", "cấm", "tránh", dấu < / > / >=).'
      : 'Bám sát nội dung bài giảng, dùng ví dụ cụ thể ngắn gọn dễ hiểu trong 3 giây.';

  return [
    'Bạn là Kiến trúc sư Sơ đồ Động (ELK Graph Director). Nhiệm vụ: xuất DUY NHẤT 1 JSON hợp lệ theo schema `elk-diagram` để thuật toán toán học ELK tự tính tọa độ 0-overlap, định tuyến mũi tên mượt và tạo chuyển động Camera Focus + Data Packet.',
    '',
    'QUY TẮC THIẾT KẾ CÔ ĐỌNG (ĐỌC TRONG 3 GIÂY):',
    '- Tối đa 3–7 node cốt lõi; nhãn mỗi node <= 5 từ, subtitle <= 9 từ, nhãn cạnh <= 4 từ.',
    '- Chọn đúng `kind`: `"table"` cho bảng CSDL/ERD/dữ liệu (có mảng `rows`), `"decision"` cho điều kiện rẽ nhánh (`IF ...?`), `"pill"` cho biến cố/trạng thái (`INSERT`, `ROLLBACK`, `COMMIT`), `"card"` cho thành phần/bước hệ thống.',
    '- Chỉ thêm `notes` (2–3 ghi chú mở ngắn gọn <= 12 từ/ý) khi thực sự giúp giải thích cơ chế; nếu sơ đồ nhiều nút (>= 5 node) thì để `notes: []` để sơ đồ rộng toàn khung 16:9!',
    '- Gán `step` (1, 2, 3...) theo đúng trình tự nhân quả để từng nhánh và gói tin hiện dần theo lời giảng.',
    '- Chọn 1 `focusNodeId` là nút nút thắt/quyết định quan trọng nhất để tô sáng điểm nhấn giữa cảnh (KHÔNG zoom phồng cả sơ đồ!).',
    `- ${groundingLine}`,
    '',
    'SCHEMA JSON BẮT BUỘC:',
    '{',
    '  "template": "elk-diagram",',
    '  "kicker": "CHƯƠNG / CHỦ ĐỀ NGẮN",',
    '  "title": "Tiêu đề <= 9 từ",',
    '  "diagramLabel": "NHÃN SƠ ĐỒ NGẮN",',
    '  "direction": "RIGHT" | "DOWN",',
    '  "focusNodeId": "id_nut_quan_trong",',
    '  "groups": [{ "id": "g1", "label": "Tên vùng", "tone": "blue" }],',
    '  "nodes": [',
    '    { "id": "n1", "kind": "pill"|"card"|"decision"|"table", "title": "...", "subtitle": "...", "badge": "...", "rows": [{ "badge": "PK", "text": "MaDat", "tone": "cyan" }], "tone": "blue"|"green"|"amber"|"red"|"purple"|"cyan", "group": "g1", "step": 1 }',
    '  ],',
    '  "edges": [',
    '    { "from": "n1", "to": "n2", "label": "nhãn ngắn", "tone": "green", "dashed": false, "packet": true, "step": 2 }',
    '  ],',
    '  "notes": [{ "title": "Ý cốt lõi", "body": "Giải thích <= 12 từ", "tone": "cyan", "step": 2 }],',
    '  "footnote": "Một câu chốt ngắn <= 14 từ (tùy chọn)"',
    '}',
  ].join('\n');
}

const elkInstance = new ELK();

export async function compileElkDiagramToH5(
  spec: ElkDiagramSpec,
  opts?: CompileElkOptions,
): Promise<string> {
  const theme = getVideoTheme(opts?.themeId);
  const isDark = theme.isDark;
  const isPortrait = opts?.aspectRatio === '9:16';
  const hasNotes = Boolean(spec.notes && spec.notes.length > 0);
  const direction: 'RIGHT' | 'DOWN' = isPortrait ? 'DOWN' : spec.direction ?? (spec.nodes.length >= 5 && !hasNotes ? 'RIGHT' : 'RIGHT');

  const measuredMap = new Map<string, MeasuredNode>();
  for (const n of spec.nodes) {
    measuredMap.set(n.id, measureNodeBox(n));
  }

  // Group lookup for compound/clustered graphs
  const validGroups = new Map<string, ElkDiagramGroup>();
  for (const g of spec.groups ?? []) {
    const members = spec.nodes.filter((n) => n.group === g.id);
    if (members.length >= 1) validGroups.set(g.id, g);
  }

  const elkChildren: Array<Record<string, unknown>> = [];
  const groupedNodeIds = new Set<string>();

  for (const [gid, g] of validGroups.entries()) {
    const members = spec.nodes.filter((n) => n.group === gid);
    const groupChildren = members.map((m) => {
      groupedNodeIds.add(m.id);
      const meas = measuredMap.get(m.id)!;
      return { id: m.id, width: meas.width, height: meas.height };
    });
    elkChildren.push({
      id: `grp_${gid}`,
      labels: [{ text: g.label, width: approxTextPx(g.label, 11, true) + 16, height: 18 }],
      layoutOptions: {
        'elk.padding': '[top=38,left=18,bottom=18,right=18]',
        'elk.spacing.nodeNode': '24',
        'elk.layered.spacing.nodeNodeBetweenLayers': '42',
      },
      children: groupChildren,
    });
  }

  for (const n of spec.nodes) {
    if (groupedNodeIds.has(n.id)) continue;
    const meas = measuredMap.get(n.id)!;
    elkChildren.push({ id: n.id, width: meas.width, height: meas.height });
  }

  const elkEdges = spec.edges.map((e, idx) => {
    const edgeObj: Record<string, unknown> = {
      id: `edge_${idx}`,
      sources: [e.from],
      targets: [e.to],
    };
    if (e.label) {
      edgeObj.labels = [
        {
          id: `elbl_${idx}`,
          text: e.label,
          width: approxTextPx(e.label, 11, true) + 18,
          height: 22,
          layoutOptions: {
            'elk.edgeLabels.placement': 'CENTER',
          },
        },
      ];
    }
    return edgeObj;
  });

  interface ElkLayoutEdgeSection {
    id: string;
    startPoint: { x: number; y: number };
    endPoint: { x: number; y: number };
    bendPoints?: Array<{ x: number; y: number }>;
  }
  interface ElkLayoutEdge {
    id: string;
    sources: string[];
    targets: string[];
    container?: string;
    sections?: ElkLayoutEdgeSection[];
    labels?: Array<{ text?: string; x?: number; y?: number; width?: number; height?: number }>;
  }
  interface ElkLayoutNode {
    id: string;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    children?: ElkLayoutNode[];
    edges?: ElkLayoutEdge[];
  }

  // Theme colors
  const surfaceBg = isDark ? '#111827' : '#FFFFFF';
  const surfaceHeaderBg = isDark ? '#1E293B' : '#F1F5F9';
  const borderBase = isDark ? '#334155' : '#CBD5E1';
  const inkPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const inkMuted = isDark ? '#94A3B8' : '#475569';
  const canvasCardBg = isDark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.88)';
  const labelPillBg = isDark ? '#0B1120' : '#FFFFFF';

  const tonesUsed: AccentTone[] = ['blue', 'green', 'amber', 'red', 'purple', 'cyan'];

  const runElkOrientationPass = async (passDir: 'RIGHT' | 'DOWN', idPrefix: string) => {
    const isPortPass = Boolean(idPrefix && passDir === 'DOWN');
    const passMeasuredMap = new Map<string, MeasuredNode>();
    for (const n of spec.nodes) {
      const baseMeas = measuredMap.get(n.id)!;
      if (!isPortPass || baseMeas.kind === 'table') {
        passMeasuredMap.set(n.id, baseMeas);
      } else {
        // Wide mobile-first portrait card sizing (fills ~88% of 9:16 screen width with large 15.5px titles!)
        const portW = 332;
        const hasBdg = Boolean(n.badge);
        const tLines = wrapWordsToWidth(n.title, portW - 32, 15.5, 2, true);
        const sLines = n.subtitle ? wrapWordsToWidth(n.subtitle, portW - 32, 13.2, 2, false) : [];
        const portH = Math.max(
          64,
          18 + (hasBdg ? 20 : 0) + tLines.length * 20 + (sLines.length > 0 ? 5 + sLines.length * 17 : 0) + 12,
        );
        passMeasuredMap.set(n.id, {
          ...baseMeas,
          kind: 'card',
          width: portW,
          height: portH,
          titleLines: tLines,
          subLines: sLines,
        });
      }
    }

    const passChildren: Array<Record<string, unknown>> = [];
    const passGrouped = new Set<string>();
    for (const [gid] of validGroups.entries()) {
      const members = spec.nodes.filter((n) => n.group === gid);
      const groupChildren = members.map((m) => {
        passGrouped.add(m.id);
        const meas = passMeasuredMap.get(m.id)!;
        return { id: m.id, width: meas.width, height: meas.height };
      });
      passChildren.push({
        id: `grp_${gid}`,
        layoutOptions: {
          'elk.padding': isPortPass ? '[top=30,left=16,bottom=14,right=16]' : '[top=34,left=18,bottom=16,right=18]',
          'elk.direction': passDir,
          'elk.spacing.nodeNode': isPortPass ? '16' : '24',
          'elk.layered.spacing.nodeNodeBetweenLayers': isPortPass ? '26' : '50',
        },
        children: groupChildren,
      });
    }
    for (const n of spec.nodes) {
      if (passGrouped.has(n.id)) continue;
      const meas = passMeasuredMap.get(n.id)!;
      passChildren.push({ id: n.id, width: meas.width, height: meas.height });
    }

    const clonedGraph = structuredClone({
      children: passChildren as unknown as ElkLayoutNode[],
      edges: elkEdges as unknown as ElkLayoutEdge[],
    });
    const laidOut = (await elkInstance.layout({
      id: 'root',
      layoutOptions: {
        'elk.algorithm': 'layered',
        'elk.direction': passDir,
        'elk.edgeRouting': 'ORTHOGONAL',
        'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
        'elk.spacing.nodeNode': isPortPass ? '18' : '28',
        'elk.spacing.edgeNode': isPortPass ? '18' : '24',
        'elk.spacing.edgeEdge': '14',
        'elk.layered.spacing.nodeNodeBetweenLayers': isPortPass ? '28' : hasNotes ? '56' : '68',
        'elk.layered.spacing.edgeNodeBetweenLayers': isPortPass ? '18' : '24',
        'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
        'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
        'elk.padding': isPortPass ? '[top=12,left=12,bottom=12,right=12]' : '[top=18,left=18,bottom=18,right=18]',
      },
      children: clonedGraph.children,
      edges: clonedGraph.edges,
    })) as ElkLayoutNode;

    interface AbsBox {
      x: number;
      y: number;
      width: number;
      height: number;
    }
    const absNodes = new Map<string, AbsBox>();
    const absGroups = new Map<string, AbsBox & { group: ElkDiagramGroup }>();

    const walkChildren = (list: ElkLayoutNode[] | undefined, ox: number, oy: number) => {
      if (!list) return;
      for (const ch of list) {
        const ax = ox + (ch.x ?? 0);
        const ay = oy + (ch.y ?? 0);
        const w = ch.width ?? 140;
        const h = ch.height ?? 64;
        if (ch.id.startsWith('grp_')) {
          const gid = ch.id.slice(4);
          const g = validGroups.get(gid);
          if (g) absGroups.set(gid, { x: ax, y: ay, width: w, height: h, group: g });
          walkChildren(ch.children, ax, ay);
        } else {
          absNodes.set(ch.id, { x: ax, y: ay, width: w, height: h });
        }
      }
    };
    walkChildren(laidOut.children, 0, 0);

    interface ResolvedEdge {
      idx: number;
      edge: ElkDiagramEdge;
      points: Point2D[];
      labelBox?: { x: number; y: number; width: number; height: number; text: string };
    }
    const resolvedEdges: ResolvedEdge[] = [];
    const walkEdges = (container: ElkLayoutNode, ox: number, oy: number) => {
      for (const le of container.edges ?? []) {
        const m = le.id.match(/^edge_(\d+)$/);
        if (!m) continue;
        const idx = Number(m[1]);
        const specEdge = spec.edges[idx];
        if (!specEdge) continue;
        const sec = le.sections?.[0];
        if (!sec) continue;
        let eOx = ox;
        let eOy = oy;
        if (le.container && le.container !== 'root' && le.container.startsWith('grp_')) {
          const cg = absGroups.get(le.container.slice(4));
          if (cg) {
            eOx = cg.x;
            eOy = cg.y;
          }
        } else if (ox === 0 && oy === 0 && !le.container) {
          const srcNode = spec.nodes.find((n) => n.id === specEdge.from);
          const dstNode = spec.nodes.find((n) => n.id === specEdge.to);
          if (srcNode?.group && srcNode.group === dstNode?.group) {
            const cg = absGroups.get(srcNode.group);
            if (cg) {
              eOx = cg.x;
              eOy = cg.y;
            }
          }
        }
        const pts: Point2D[] = [
          { x: eOx + sec.startPoint.x, y: eOy + sec.startPoint.y },
          ...(sec.bendPoints ?? []).map((bp) => ({ x: eOx + bp.x, y: eOy + bp.y })),
          { x: eOx + sec.endPoint.x, y: eOy + sec.endPoint.y },
        ];
        let labelBox: ResolvedEdge['labelBox'];
        const l0 = le.labels?.[0];
        if (l0 && l0.text) {
          labelBox = {
            x: eOx + (l0.x ?? 0),
            y: eOy + (l0.y ?? 0),
            width: l0.width ?? 64,
            height: l0.height ?? 20,
            text: l0.text,
          };
        }
        resolvedEdges.push({ idx, edge: specEdge, points: pts, labelBox });
      }
      for (const ch of container.children ?? []) {
        if (ch.id.startsWith('grp_')) {
          walkEdges(ch, ox + (ch.x ?? 0), oy + (ch.y ?? 0));
        }
      }
    };
    walkEdges(laidOut, 0, 0);

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const expandBounds = (x: number, y: number, w: number, h: number) => {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x + w > maxX) maxX = x + w;
      if (y + h > maxY) maxY = y + h;
    };
    for (const b of absGroups.values()) expandBounds(b.x, b.y, b.width, b.height);
    for (const b of absNodes.values()) expandBounds(b.x, b.y, b.width, b.height);
    for (const re of resolvedEdges) {
      for (const pt of re.points) expandBounds(pt.x - 6, pt.y - 6, 12, 12);
      if (re.labelBox) expandBounds(re.labelBox.x, re.labelBox.y, re.labelBox.width, re.labelBox.height);
    }
    if (!Number.isFinite(minX)) {
      minX = 0;
      minY = 0;
      maxX = 640;
      maxY = 320;
    }
    const pad = 20;
    const vbX = Math.floor(minX - pad);
    const vbY = Math.floor(minY - pad);
    const vbW = Math.max(260, Math.ceil(maxX - minX + pad * 2));
    const vbH = Math.max(200, Math.ceil(maxY - minY + pad * 2));

    const shadowId = `${idPrefix}elk-shadow`;
    const markerDefs = tonesUsed
      .map((t) => {
        const pal = getTonePalette(t, isDark);
        return `<marker id="${idPrefix}elk-arr-${t}" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill="${pal.stroke}"/></marker>`;
      })
      .join('\n');

    const groupsSvg = Array.from(absGroups.entries())
      .map(([gid, g]) => {
        const pal = getTonePalette(g.group.tone, isDark);
        return `<g class="elk-group" id="${idPrefix}elk-grp-${escapeXml(gid)}">
          <rect x="${g.x.toFixed(1)}" y="${g.y.toFixed(1)}" width="${g.width.toFixed(1)}" height="${g.height.toFixed(1)}" rx="12" fill="${pal.softBg}" stroke="${pal.stroke}" stroke-opacity="0.45" stroke-width="1.25" stroke-dasharray="5 4"/>
        </g>`;
      })
      .join('\n');

    const groupHeadersSvg = Array.from(absGroups.entries())
      .map(([gid, g]) => {
        const pal = getTonePalette(g.group.tone, isDark);
        const upper = g.group.label.toUpperCase();
        const pillW = Math.min(Math.max(58, approxTextPx(upper, 11, true) + 20), Math.max(64, g.width - 16));
        const pillY = g.y + 6;
        // Fit the group heading between actual edge crossings, including
        // incoming vertical connectors on the portrait ELK layout.
        const crossings: number[] = [];
        for (const {points} of resolvedEdges) {
          for (let i=1; i<points.length; i++) {
            const a=points[i-1], b=points[i];
            if (Math.max(a.y,b.y)<pillY-3 || Math.min(a.y,b.y)>pillY+24) continue;
            if (Math.abs(a.x-b.x)<1 && a.x>g.x && a.x<g.x+g.width) crossings.push(a.x);
          }
        }
        const gaps = [g.x, ...crossings.sort((a,b)=>a-b), g.x+g.width];
        let left=g.x, room=0;
        for(let i=1;i<gaps.length;i++){
          const size=gaps[i]-gaps[i-1];
          if(size>room){left=gaps[i-1];room=size;}
          if(size>=pillW+20) break;
        }
        const labelWidth=Math.min(pillW,Math.max(1,room-14));
        const pillX=left+Math.min(10,(room-labelWidth)/2);
        return `<g class="elk-group-hdr" id="${idPrefix}elk-grp-${escapeXml(gid)}-hdr">
          <rect x="${pillX.toFixed(1)}" y="${pillY.toFixed(1)}" width="${labelWidth.toFixed(1)}" height="21" rx="6" fill="${labelPillBg}" stroke="${pal.stroke}" stroke-opacity="0.55" stroke-width="1"/>
          <text x="${(pillX + labelWidth / 2).toFixed(1)}" y="${(pillY + 14.5).toFixed(1)}" text-anchor="middle" fill="${pal.text}" font-size="10.8" font-weight="800" letter-spacing="0.05em"${labelWidth < pillW ? ' textLength="' + Math.max(1,labelWidth-10) + '" lengthAdjust="spacingAndGlyphs"' : ''}>${escapeXml(upper)}</text>
        </g>`;
      })
      .join('\n');

    const edgeMetaForScript: Array<{ id: string; step: number; hasPacket: boolean; hasLabel: boolean }> = [];
    const edgesSvg = resolvedEdges
      .map((re) => {
        const tone: AccentTone = re.edge.tone ?? 'blue';
        const pal = getTonePalette(tone, isDark);
        const pathD = buildRoundedOrthoPath(re.points, 11);
        const edgeId = `${idPrefix}elk-edge-${re.idx}`;
        const step = re.edge.step ?? Math.max(1, re.idx + 1);
        const dashAttr = re.edge.dashed ? ' stroke-dasharray="6 5"' : '';
        const hasPacket = re.edge.packet !== false && !re.edge.dashed;
        edgeMetaForScript.push({ id: edgeId, step, hasPacket, hasLabel: Boolean(re.labelBox) });

        let lblSvg = '';
        if (re.labelBox) {
          const lx = re.labelBox.x;
          const ly = re.labelBox.y;
          const lw = re.labelBox.width;
          const lh = re.labelBox.height;
          lblSvg = `<g class="elk-edge-lbl" id="${edgeId}-lbl">
            <rect x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" width="${lw.toFixed(1)}" height="${lh.toFixed(1)}" rx="6" fill="${labelPillBg}" stroke="${pal.stroke}" stroke-opacity="0.65" stroke-width="1"/>
            <text x="${(lx + lw / 2).toFixed(1)}" y="${(ly + lh / 2 + 3.8).toFixed(1)}" text-anchor="middle" fill="${pal.text}" font-size="10.5" font-weight="700">${escapeXml(re.labelBox.text)}</text>
          </g>`;
        }

        const pktSvg = hasPacket
          ? `<circle class="elk-pkt" id="${edgeId}-pkt" r="3.4" fill="${pal.stroke}" stroke="${isDark ? '#0B1120' : '#FFFFFF'}" stroke-width="1.2" opacity="0"/>`
          : '';

        return `<g class="elk-edge-wrap">
          <path class="elk-edge-path" id="${edgeId}" d="${pathD}" fill="none" stroke="${pal.stroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"${dashAttr} marker-end="url(#${idPrefix}elk-arr-${tone})"/>
          ${pktSvg}
          ${lblSvg}
        </g>`;
      })
      .join('\n');

    const nodeMetaForScript: Array<{ id: string; domId: string; step: number; cx: number; cy: number }> = [];
    const nodesSvg = spec.nodes
      .map((node, idx) => {
        const box = absNodes.get(node.id);
        const meas = passMeasuredMap.get(node.id);
        if (!box || !meas) return '';
        const pal = getTonePalette(node.tone, isDark);
        const domId = `${idPrefix}elk-node-${node.id}`;
        const step = node.step ?? Math.max(1, idx + 1);
        nodeMetaForScript.push({
          id: node.id,
          domId,
          step,
          cx: box.x + box.width / 2,
          cy: box.y + box.height / 2,
        });

        if (meas.kind === 'table') {
          const hdrH = 32;
          const rowsHtml = meas.rows
            .map((r, rIdx) => {
              const ry = box.y + hdrH + 17 + rIdx * 24;
              const rPal = getTonePalette(r.tone ?? node.tone, isDark);
              let rx = box.x + 12;
              let badgeSvg = '';
              if (r.badge) {
                const bw = Math.max(24, approxTextPx(r.badge, 9.5, true) + 10);
                badgeSvg = `<rect x="${rx.toFixed(1)}" y="${(ry - 11.5).toFixed(1)}" width="${bw.toFixed(1)}" height="16" rx="4" fill="${rPal.badgeBg}"/>
                  <text x="${(rx + bw / 2).toFixed(1)}" y="${(ry - 0.5).toFixed(1)}" text-anchor="middle" fill="${rPal.text}" font-size="9.2" font-weight="800">${escapeXml(r.badge)}</text>`;
                rx += bw + 7;
              }
              const sep =
                rIdx > 0
                  ? `<line x1="${(box.x + 8).toFixed(1)}" y1="${(ry - 16).toFixed(1)}" x2="${(box.x + box.width - 8).toFixed(1)}" y2="${(ry - 16).toFixed(1)}" stroke="${borderBase}" stroke-opacity="0.45" stroke-width="0.8"/>`
                  : '';
              return `${sep}${badgeSvg}<text x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" fill="${r.tone ? rPal.text : inkPrimary}" font-size="11.2" font-weight="${r.tone ? '700' : '500'}" font-family="'Fira Code', Consolas, monospace">${escapeXml(r.text)}</text>`;
            })
            .join('\n');

          return `<g class="elk-node" id="${domId}" filter="url(#${shadowId})">
            <rect x="${box.x.toFixed(1)}" y="${box.y.toFixed(1)}" width="${box.width.toFixed(1)}" height="${box.height.toFixed(1)}" rx="10" fill="${surfaceBg}" stroke="${pal.stroke}" stroke-opacity="0.72" stroke-width="1.5"/>
            <path d="M ${(box.x + 10).toFixed(1)} ${box.y.toFixed(1)} H ${(box.x + box.width - 10).toFixed(1)} Q ${(box.x + box.width).toFixed(1)} ${box.y.toFixed(1)} ${(box.x + box.width).toFixed(1)} ${(box.y + 10).toFixed(1)} V ${(box.y + hdrH).toFixed(1)} H ${box.x.toFixed(1)} V ${(box.y + 10).toFixed(1)} Q ${box.x.toFixed(1)} ${box.y.toFixed(1)} ${(box.x + 10).toFixed(1)} ${box.y.toFixed(1)} Z" fill="${surfaceHeaderBg}"/>
            <line x1="${box.x.toFixed(1)}" y1="${(box.y + hdrH).toFixed(1)}" x2="${(box.x + box.width).toFixed(1)}" y2="${(box.y + hdrH).toFixed(1)}" stroke="${pal.stroke}" stroke-opacity="0.45" stroke-width="1"/>
            <text x="${(box.x + 12).toFixed(1)}" y="${(box.y + 21).toFixed(1)}" fill="${pal.text}" font-size="12.5" font-weight="800">${escapeXml(meas.titleLines[0] ?? node.title)}</text>
            ${rowsHtml}
          </g>`;
        }

        if (meas.kind === 'pill') {
          const lineStep = 16;
          const startY = box.y + box.height / 2 - ((meas.titleLines.length - 1) * lineStep) / 2 + 4.5;
          const tSvg = meas.titleLines
            .map(
              (l, li) =>
                `<text x="${(box.x + box.width / 2).toFixed(1)}" y="${(startY + li * lineStep).toFixed(1)}" text-anchor="middle" fill="${pal.text}" font-size="12.5" font-weight="800">${escapeXml(l)}</text>`,
            )
            .join('');
          return `<g class="elk-node" id="${domId}" filter="url(#${shadowId})">
            <rect x="${box.x.toFixed(1)}" y="${box.y.toFixed(1)}" width="${box.width.toFixed(1)}" height="${box.height.toFixed(1)}" rx="${(box.height / 2).toFixed(1)}" fill="${pal.softBg}" stroke="${pal.stroke}" stroke-width="1.8"/>
            ${tSvg}
          </g>`;
        }

        if (meas.kind === 'decision') {
          const cx = box.x + box.width / 2;
          const cy = box.y + box.height / 2;
          const inset = 16;
          const poly = `${(box.x + inset).toFixed(1)},${box.y.toFixed(1)} ${(box.x + box.width - inset).toFixed(1)},${box.y.toFixed(1)} ${(box.x + box.width).toFixed(1)},${cy.toFixed(1)} ${(box.x + box.width - inset).toFixed(1)},${(box.y + box.height).toFixed(1)} ${(box.x + inset).toFixed(1)},${(box.y + box.height).toFixed(1)} ${box.x.toFixed(1)},${cy.toFixed(1)}`;
          const lineStep = 16;
          const startY = cy - ((meas.titleLines.length - 1) * lineStep) / 2 + 4;
          const tSvg = meas.titleLines
            .map(
              (l, li) =>
                `<text x="${cx.toFixed(1)}" y="${(startY + li * lineStep).toFixed(1)}" text-anchor="middle" fill="${pal.text}" font-size="12.2" font-weight="800">${escapeXml(l)}</text>`,
            )
            .join('');
          return `<g class="elk-node" id="${domId}" filter="url(#${shadowId})">
            <polygon points="${poly}" fill="${pal.softBg}" stroke="${pal.stroke}" stroke-width="1.8" stroke-linejoin="round"/>
            ${tSvg}
          </g>`;
        }

        let curY = box.y + 18;
        let badgeSvg = '';
        if (node.badge) {
          const bw = Math.max(40, approxTextPx(node.badge, 9.5, true) + 14);
          badgeSvg = `<rect x="${(box.x + 14).toFixed(1)}" y="${(curY - 10).toFixed(1)}" width="${bw.toFixed(1)}" height="16" rx="4" fill="${pal.badgeBg}"/>
            <text x="${(box.x + 14 + bw / 2).toFixed(1)}" y="${(curY + 1).toFixed(1)}" text-anchor="middle" fill="${pal.text}" font-size="9.2" font-weight="800">${escapeXml(node.badge.toUpperCase())}</text>`;
          curY += 19;
        }
        const tFont = isPortPass ? '15.2' : '13.2';
        const tStep = isPortPass ? 19.5 : 17.5;
        const sFont = isPortPass ? '12.8' : '11.2';
        const sStep = isPortPass ? 16.5 : 15;
        const titleSvg = meas.titleLines
          .map((l, li) => {
            const ty = curY + li * tStep;
            return `<text x="${(box.x + 14).toFixed(1)}" y="${ty.toFixed(1)}" fill="${inkPrimary}" font-size="${tFont}" font-weight="800">${escapeXml(l)}</text>`;
          })
          .join('');
        curY += meas.titleLines.length * tStep + 3;
        const subSvg = meas.subLines
          .map((l, li) => {
            const sy = curY + li * sStep;
            return `<text x="${(box.x + 14).toFixed(1)}" y="${sy.toFixed(1)}" fill="${inkMuted}" font-size="${sFont}" font-weight="500">${escapeXml(l)}</text>`;
          })
          .join('');

        return `<g class="elk-node" id="${domId}" filter="url(#${shadowId})">
          <rect x="${box.x.toFixed(1)}" y="${box.y.toFixed(1)}" width="${box.width.toFixed(1)}" height="${box.height.toFixed(1)}" rx="10" fill="${surfaceBg}" stroke="${borderBase}" stroke-width="1.3"/>
          <rect x="${box.x.toFixed(1)}" y="${(box.y + 6).toFixed(1)}" width="3.8" height="${Math.max(12, box.height - 12).toFixed(1)}" rx="2" fill="${pal.stroke}"/>
          ${badgeSvg}
          ${titleSvg}
          ${subSvg}
        </g>`;
      })
      .join('\n');

    const groupSteps: Array<{ domId: string; step: number }> = [];
    for (const [gid] of absGroups.entries()) {
      const memberSteps = spec.nodes
        .filter((n) => n.group === gid)
        .map((n, i) => n.step ?? i + 1);
      groupSteps.push({
        domId: `${idPrefix}elk-grp-${gid}`,
        step: memberSteps.length > 0 ? Math.min(...memberSteps) : 1,
      });
    }

    const svgHtml = `<svg id="${idPrefix}elk-svg" class="${idPrefix ? 'elk-svg-portrait' : 'elk-svg-landscape'}" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" preserveAspectRatio="xMidYMid meet">
            <defs>
              <filter id="${shadowId}" x="-12%" y="-12%" width="124%" height="128%">
                <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#000000" flood-opacity="${isDark ? '0.32' : '0.10'}"/>
              </filter>
              ${markerDefs}
            </defs>
            <g id="${idPrefix}elk-camera">
              ${groupsSvg}
              ${groupHeadersSvg}
              ${nodesSvg}
              ${edgesSvg}
            </g>
          </svg>`;

    return { vbX, vbY, vbW, vbH, svgHtml, nodeMetaForScript, edgeMetaForScript, groupSteps };
  };

  const landPass = await runElkOrientationPass(direction, '');
  // Auto-compile a second DOWN portrait layout whenever a horizontal RIGHT diagram would shrink below readable size on 9:16 mobile!
  const portPass =
    direction !== 'DOWN' && landPass.vbW > landPass.vbH * 1.32
      ? await runElkOrientationPass('DOWN', 'p-')
      : null;

  const nodeMetaForScript = portPass
    ? [...landPass.nodeMetaForScript, ...portPass.nodeMetaForScript]
    : landPass.nodeMetaForScript;
  const edgeMetaForScript = portPass
    ? [...landPass.edgeMetaForScript, ...portPass.edgeMetaForScript]
    : landPass.edgeMetaForScript;
  const groupSteps = portPass
    ? [...landPass.groupSteps, ...portPass.groupSteps]
    : landPass.groupSteps;

  // Choose hero camera focus node (explicit focusNodeId or first decision node or middle node)
  const focusNode =
    landPass.nodeMetaForScript.find((n) => n.id === spec.focusNodeId) ??
    landPass.nodeMetaForScript.find((n) => spec.nodes.find((sn) => sn.id === n.id)?.kind === 'decision') ??
    landPass.nodeMetaForScript[Math.floor(landPass.nodeMetaForScript.length / 2)];

  // Open borderless editorial notes (zero heavy bordered boxes!)
  const notesHtml = hasNotes
    ? `<div class="elk-notes">
        ${(spec.notes ?? [])
          .map((n, ni) => {
            const pal = getTonePalette(n.tone, isDark);
            return `<div class="elk-note" id="elk-note-${ni}" style="border-left-color:${pal.stroke};">
              <div class="elk-note-t" style="color:${pal.text};">${escapeXml(n.title)}</div>
              <div class="elk-note-b">${escapeXml(n.body)}</div>
            </div>`;
          })
          .join('\n')}
      </div>`
    : '';

  const footnoteHtml = spec.footnote
    ? `<div class="elk-footnote" id="elk-footnote"><span class="elk-fn-dot" style="background:${theme.accent};"></span><span>${escapeXml(spec.footnote)}</span></div>`
    : '';

  const isWideStacked = hasNotes && landPass.vbW / Math.max(1, landPass.vbH) > 1.95;
  const noteCols = Math.max(1, Math.min(3, (spec.notes ?? []).length || 1));
  const titleWordsHtml = spec.title
    .trim()
    .split(/\s+/)
    .map((w) => `<span class="kw-word">${escapeXml(w)}</span>`)
    .join(' ');

  const scriptConfigJson = JSON.stringify({
    nodes: nodeMetaForScript,
    edges: edgeMetaForScript,
    groups: groupSteps,
    noteSteps: (spec.notes ?? []).map((n, i) => ({ id: `elk-note-${i}`, step: n.step ?? i + 1 })),
    hasFootnote: Boolean(spec.footnote),
    vb: { x: landPass.vbX, y: landPass.vbY, w: landPass.vbW, h: landPass.vbH },
    focus: focusNode ? { id: focusNode.id, domId: focusNode.domId, cx: focusNode.cx, cy: focusNode.cy } : null,
  });

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%; height: 100%; overflow: hidden;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: radial-gradient(circle at 38% 42%, ${isDark ? 'rgba(56,189,248,0.09)' : 'rgba(37,99,235,0.06)'} 0%, transparent 62%), linear-gradient(155deg, ${theme.bgTop}, ${theme.bgBottom});
      color: ${inkPrimary};
    }
    .h5-stage {
      width: 100%; height: 100%;
      display: flex; flex-direction: column; align-items: stretch;
      padding: 18px 26px 48px;
      gap: 10px;
    }
    .h5-hdr {
      width: 100%;
      display: flex; flex-direction: column; align-items: flex-start; text-align: left; gap: 5px;
      flex: 0 0 auto;
    }
    .h5-badge {
      display: inline-flex; align-self: flex-start;
      padding: 3px 10px; border-radius: 999px;
      font-size: 10.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase;
      color: ${theme.accent};
      background: ${isDark ? 'rgba(56,189,248,0.12)' : 'rgba(37,99,235,0.1)'};
      border: 1px solid ${isDark ? 'rgba(56,189,248,0.32)' : 'rgba(37,99,235,0.25)'};
    }
    .h5-title {
      font-size: 23px; font-weight: 800; line-height: 1.2; letter-spacing: -0.02em;
      color: ${inkPrimary}; text-align: left !important; width: 100%;
    }
    .kw-word { display: inline-block; will-change: opacity, filter; }
    .elk-main {
      width: 100%; align-self: stretch;
      flex: 1; min-height: 0;
      display: grid;
      grid-template-columns: ${isWideStacked ? 'minmax(0, 1fr)' : hasNotes ? 'minmax(0, 1.72fr) minmax(225px, 0.86fr)' : 'minmax(0, 1fr)'};
      ${isWideStacked ? 'grid-template-rows: minmax(0, 1fr) auto; gap: 14px;' : 'gap: 18px;'}
      align-items: stretch;
    }
    .elk-canvas-wrap {
      width: 100%; height: 100%; min-height: 0; align-self: stretch;
      background: ${canvasCardBg};
      border: 1px solid ${isDark ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.10)'};
      border-radius: 14px;
      padding: 12px 14px;
      display: flex; flex-direction: column; gap: 6px;
      overflow: hidden;
    }
    .elk-canvas-kicker {
      font-size: 10.5px; font-weight: 800; letter-spacing: 0.09em; text-transform: uppercase;
      color: ${inkMuted};
      flex: 0 0 auto;
    }
    .elk-svg-host {
      position: relative;
      flex: 1; min-height: 0; width: 100%;
      display: flex; align-items: center; justify-content: center;
      overflow: hidden;
    }
    .elk-svg-host svg {
      width: 100%; height: 100%; max-height: 100%;
      display: block; overflow: visible;
    }
    .elk-svg-portrait {
      position: absolute !important;
      width: 1px !important; height: 1px !important;
      visibility: hidden !important; opacity: 0 !important; pointer-events: none !important;
    }
    .elk-notes {
      ${isWideStacked
        ? `display: grid; grid-template-columns: repeat(${noteCols}, minmax(0, 1fr)); gap: 16px; align-items: start; padding: 2px 2px;`
        : 'display: flex; flex-direction: column; justify-content: center; gap: 16px; padding: 4px 2px;'}
    }
    .elk-note {
      border-left: 3px solid ${theme.accent};
      padding: 2px 0 2px 14px;
      background: transparent;
    }
    .elk-note-t {
      font-size: 14px; font-weight: 800; line-height: 1.3; margin-bottom: 4px;
    }
    .elk-note-b {
      font-size: 12.5px; line-height: 1.48; color: ${inkMuted};
    }
    .elk-footnote {
      width: 100%; align-self: stretch;
      flex: 0 0 auto;
      display: flex; align-items: center; gap: 9px;
      padding-top: 8px;
      border-top: 1px solid ${isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.1)'};
      font-size: 12.5px; font-weight: 600; color: ${inkMuted};
    }
    .elk-fn-dot {
      width: 7px; height: 7px; border-radius: 50%; flex: 0 0 auto;
    }
    @media (max-aspect-ratio: 1 / 1) {
      .h5-stage { padding: 20px 16px 88px; }
      .h5-title { font-size: 25px; }
      .elk-main { grid-template-columns: 1fr; grid-template-rows: auto auto; gap: 14px; }
      .elk-notes { display: flex !important; flex-direction: column !important; gap: 12px !important; }
      .elk-canvas-wrap { min-height: 360px; height: auto !important; }
      .elk-svg-host { min-height: 340px; }
      ${portPass ? `.elk-svg-landscape {
        position: absolute !important;
        width: 1px !important; height: 1px !important;
        visibility: hidden !important; opacity: 0 !important; pointer-events: none !important;
      }
      .elk-svg-portrait {
        position: relative !important;
        width: 100% !important; height: auto !important; min-height: 340px !important; max-height: 620px !important;
        visibility: visible !important; opacity: 1 !important; pointer-events: auto !important;
      }` : ''}
    }
  </style>
</head>
<body data-dsl-skin="elk-diagram" data-stage-mode="fixed">
  <div class="h5-stage">
    <div class="h5-hdr">
      ${spec.kicker ? `<span class="h5-badge">${escapeXml(spec.kicker)}</span>` : ''}
      <h1 class="h5-title">${titleWordsHtml}</h1>
    </div>
    <div class="elk-main">
      <div class="elk-canvas-wrap">
        ${spec.diagramLabel ? `<div class="elk-canvas-kicker">${escapeXml(spec.diagramLabel)}</div>` : ''}
        <div class="elk-svg-host">
          ${landPass.svgHtml}
          ${portPass ? portPass.svgHtml : ''}
        </div>
      </div>
      ${notesHtml}
    </div>
    ${footnoteHtml}
  </div>
  <script>
    (function () {
      const cfg = ${scriptConfigJson};
      const tl = gsap.timeline({ paused: true });

      // 1. Snappy kinetic word-blur title entrance (completes cleanly by t = 0.15s BEFORE diagram nodes start at t = 0.16s!)
      gsap.set('.kw-word', { opacity: 0.15, filter: 'blur(3px)' });
      gsap.set('.elk-group, .elk-group-hdr', { opacity: 0 });
      gsap.set('.elk-node', { opacity: 0, scale: 0.92, transformOrigin: '50% 50%' });
      gsap.set('.elk-edge-lbl', { opacity: 0, scale: 0.88, transformOrigin: '50% 50%' });
      gsap.set('.elk-note', { opacity: 0, x: 14 });
      if (cfg.hasFootnote) gsap.set('#elk-footnote', { opacity: 0, y: 6 });

      // Initialize every solid ELK edge with its exact geometric dash length (triggers riding-tip arrowheads!)
      const packetPaths = [];
      cfg.edges.forEach((e) => {
        const pEl = document.getElementById(e.id);
        if (!pEl || typeof pEl.getTotalLength !== 'function') return;
        const rawDa = (pEl.getAttribute('stroke-dasharray') || '').trim();
        const isDashed = /[\\s,]/.test(rawDa);
        if (isDashed) {
          gsap.set(pEl, { opacity: 0 });
        } else {
          const len = Math.ceil(pEl.getTotalLength()) + 1;
          gsap.set(pEl, { strokeDasharray: len, strokeDashoffset: len });
          if (e.hasPacket) {
            const pktEl = document.getElementById(e.id + '-pkt');
            if (pktEl) packetPaths.push({ path: pEl, pkt: pktEl, len, step: e.step });
          }
        }
      });

      tl.to('.kw-word', { opacity: 1, filter: 'blur(0px)', duration: 0.095, stagger: { amount: 0.055 }, ease: 'power3.out' }, 0);

      // Group timeline beats by semantic step (cause-and-effect progressive reveal!)
      const allSteps = Array.from(new Set([
        ...cfg.nodes.map((n) => n.step),
        ...cfg.edges.map((e) => e.step),
        ...cfg.noteSteps.map((ns) => ns.step),
      ])).sort((a, b) => a - b);
      const stepSpan = Math.min(0.42, 1.55 / Math.max(1, allSteps.length));

      allSteps.forEach((stepNum, sIdx) => {
        const tAt = 0.16 + sIdx * stepSpan;
        const stepGroups = (cfg.groups || [])
          .filter((g) => g.step === stepNum)
          .flatMap((g) => ['#' + g.domId, '#' + g.domId + '-hdr']);
        const stepNodes = cfg.nodes.filter((n) => n.step === stepNum).map((n) => '#' + n.domId);
        const stepEdges = cfg.edges.filter((e) => e.step === stepNum);
        const stepNotes = cfg.noteSteps.filter((ns) => ns.step === stepNum).map((ns) => '#' + ns.id);

        if (stepGroups.length) {
          tl.to(stepGroups, { opacity: 1, duration: 0.28, ease: 'power2.out' }, Math.max(0, tAt - 0.04));
        }
        if (stepNodes.length) {
          tl.to(stepNodes, { opacity: 1, scale: 1, duration: 0.36, stagger: 0.06, ease: 'expo.out' }, tAt);
        }
        stepEdges.forEach((e, ei) => {
          const pEl = document.getElementById(e.id);
          if (!pEl) return;
          const isDashed = /[\\s,]/.test((pEl.getAttribute('stroke-dasharray') || '').trim());
          const eAt = tAt + 0.12 + ei * 0.06;
          if (isDashed) {
            tl.to(pEl, { opacity: 1, duration: 0.32, ease: 'power2.out' }, eAt);
          } else {
            tl.to(pEl, { strokeDashoffset: 0, duration: 0.42, ease: 'power2.inOut' }, eAt);
          }
          if (e.hasLabel) {
            tl.to('#' + e.id + '-lbl', { opacity: 1, scale: 1, duration: 0.24, ease: 'back.out(1.4)' }, eAt + 0.2);
          }
        });
        if (stepNotes.length) {
          tl.to(stepNotes, { opacity: 1, x: 0, duration: 0.38, stagger: 0.07, ease: 'expo.out' }, tAt + 0.1);
        }
      });

      const revealEnd = 0.14 + allSteps.length * stepSpan + 0.38;
      if (cfg.hasFootnote) {
        tl.to('#elk-footnote', { opacity: 1, y: 0, duration: 0.3, ease: 'power3.out' }, Math.max(0.55, revealEnd - 0.18));
      }

      // Steady Spotlight Highlight on the Hero / Decision Node (NO dizzying whole-diagram zoom — let arrows & packets shine!)
      const camEl = document.getElementById('elk-camera');
      if (camEl && cfg.focus && cfg.nodes.length >= 3) {
        const otherNodes = cfg.nodes.filter((n) => n.id !== cfg.focus.id).map((n) => '#' + n.domId);
        const focusStart = revealEnd + 0.06;
        if (otherNodes.length) {
          tl.to(otherNodes, { opacity: 0.62, duration: 0.28, ease: 'power2.out' }, focusStart);
          tl.to(otherNodes, { opacity: 1, duration: 0.3, ease: 'power2.out' }, focusStart + 0.52);
        }
      }

      // Deterministic 60fps glowing data packet motion along long solid ELK edges (waits for draw finish & stops 15px before arrowhead!)
      function syncPackets(progress) {
        for (let i = 0; i < packetPaths.length; i += 1) {
          const item = packetPaths[i];
          const startP = 0.38 + (i % 3) * 0.06;
          if (progress < startP || progress > 0.98 || item.len < 56) {
            item.pkt.setAttribute('opacity', '0');
            continue;
          }
          try {
            const curOff = Math.abs(parseFloat(window.getComputedStyle(item.path).strokeDashoffset || '0') || 0);
            if (curOff > 2) {
              item.pkt.setAttribute('opacity', '0');
              continue;
            }
            const minD = 5;
            const maxD = Math.max(minD + 4, item.len - 15);
            const frac = ((progress - startP) * 1.8) % 1;
            const pt = item.path.getPointAtLength(minD + frac * (maxD - minD));
            item.pkt.setAttribute('cx', pt.x.toFixed(1));
            item.pkt.setAttribute('cy', pt.y.toFixed(1));
            const fadeEdge = Math.min(1, frac * 6, (1 - frac) * 6);
            item.pkt.setAttribute('opacity', (fadeEdge * 0.92).toFixed(2));
          } catch (_) {}
        }
      }

      window.__seek = function (p) {
        const t = Math.max(0, Math.min(1, Number(p) || 0));
        // Timeline finishes cleanly by p = 0.74 so final hold (0.74..1.0) reads like a crisp full poster while packets stream
        tl.progress(Math.min(1, t / 0.74));
        syncPackets(t);
      };
      window.addEventListener('message', (e) => {
        if (e.data && e.data.type === 'seek') window.__seek(e.data.progress);
      });
      window.__seek(0.92);
    })();
  </script>
</body>
</html>`;
}
