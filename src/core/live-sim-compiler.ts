/**
 * Deterministic Live Code & Table Simulation Compiler (backed by `MotionKit`)
 *
 * Instead of forcing an LLM to hand-code 180 lines of fragile HTML/CSS/GSAP (25–50s, 20k tokens)
 * for SQL/Python/JS code walkthroughs and live database table simulations, the LLM outputs a compact
 * ~25-line JSON spec (~4s, ~2.4k tokens) and this compiler emits a zero-defect, 16:9 & 9:16 native
 * `MotionKit` scene featuring:
 *  - HyperFrames `word-blur` kinetic display headline
 *  - Live syntax-highlighted code stepper (`MotionKit.codeWalkthrough`) with dimmed inactive lines,
 *    glowing active spotlight band, and live variable watch values
 *  - Optional live database/data table row simulator (`MotionKit.tableSim`) physically animating
 *    `INSERT -> COMMIT / ROLLBACK`
 *  - Open borderless editorial callout notes (zero heavy card clutter)
 */

import { getVideoTheme, type AspectRatio, type VideoThemeId } from '@/core/video-dsl';
import type { AccentTone } from '@/core/scene-dsl-compiler';
import type { SourceGroundingMode } from '@/core/source-grounding';

export interface LiveCodeStepSpec {
  lines: number[];
  label: string;
  tone?: AccentTone;
  vars?: Record<string, string>;
}

export interface LiveTableOpSpec {
  type: 'insert' | 'commit' | 'rollback';
  values?: string[];
  badge?: string;
  tone?: AccentTone;
  message?: string;
  /** 1-based step index to synchronize this table mutation with a code step */
  step?: number;
}

export interface LiveTableSpec {
  title: string;
  subtitle?: string;
  tone?: AccentTone;
  columns: string[];
  rows: string[][];
  initialStatus?: string;
  ops: LiveTableOpSpec[];
}

export interface LiveCodeSimSpec {
  template: 'live-code-sim';
  kicker?: string;
  title: string;
  filename: string;
  lang: string;
  lines: string[];
  steps: LiveCodeStepSpec[];
  table?: LiveTableSpec;
  notes?: Array<{ title: string; body: string; tone?: AccentTone }>;
  footnote?: string;
}

function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toneHex(tone: AccentTone | undefined, isDark: boolean): { bar: string; title: string } {
  switch (tone) {
    case 'green':
      return isDark ? { bar: '#34D399', title: '#6EE7B7' } : { bar: '#059669', title: '#047857' };
    case 'amber':
      return isDark ? { bar: '#FBBF24', title: '#FDE68A' } : { bar: '#D97706', title: '#B45309' };
    case 'red':
      return isDark ? { bar: '#F87171', title: '#FCA5A5' } : { bar: '#DC2626', title: '#B91C1C' };
    case 'purple':
      return isDark ? { bar: '#A78BFA', title: '#DDD6FE' } : { bar: '#7C3AED', title: '#6D28D9' };
    case 'cyan':
      return isDark ? { bar: '#22D3EE', title: '#67E8F9' } : { bar: '#0891B2', title: '#0E7490' };
    default:
      return isDark ? { bar: '#38BDF8', title: '#7DD3FC' } : { bar: '#2563EB', title: '#1D4ED8' };
  }
}

export function parseAndValidateLiveCodeSimSpec(
  rawText: string,
): { ok: true; spec: LiveCodeSimSpec } | { ok: false; error: string } {
  try {
    const cleaned = String(rawText ?? '')
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```\s*$/i, '')
      .trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start === -1 || end <= start) {
      return { ok: false, error: 'Không tìm thấy JSON hợp lệ cho live-code-sim.' };
    }
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as Partial<LiveCodeSimSpec>;
    if (!parsed || typeof parsed !== 'object' || !parsed.title || !Array.isArray(parsed.lines)) {
      return { ok: false, error: 'Thiếu trường title hoặc lines.' };
    }
    // Reject oversized teaching data instead of silently removing code, rows,
    // variables or transaction operations to fit one scene.
    const tooMany = (value: unknown, max: number) => Array.isArray(value) && value.length > max;
    if (tooMany(parsed.lines, 14) || tooMany(parsed.steps, 4) ||
      tooMany(parsed.table?.columns, 4) || tooMany(parsed.table?.rows, 3) || tooMany(parsed.table?.ops, 3) ||
      tooMany(parsed.notes, parsed.table ? 2 : 3)) {
      return { ok: false, error: 'Dữ liệu vượt sức chứa một cảnh live-code-sim; cần chia cảnh, không tự cắt nội dung.' };
    }
    for (const step of parsed.steps ?? []) {
      if ((step.label?.length ?? 0) > 56 || Object.keys(step.vars ?? {}).length > 3 ||
        Object.entries(step.vars ?? {}).some(([key, value]) => key.length > 18 || String(value).length > 22) ||
        (step.lines ?? []).some(n => !Number.isInteger(n) || n < 1 || n > parsed.lines!.length)) {
        return { ok: false, error: 'Bước thực thi quá dài hoặc tham chiếu dòng không hợp lệ; cần sửa/chia cảnh.' };
      }
    }
    if (parsed.table) {
      const cols = parsed.table.columns?.length ?? 0;
      if (cols < 2 || parsed.table.columns.some(c => !String(c ?? '').trim()) ||
        (parsed.table.rows ?? []).some(row => !Array.isArray(row) || row.length !== cols) ||
        (parsed.table.ops ?? []).some(op => !op || !['insert','commit','rollback'].includes(op.type) ||
          (op.type === 'insert' && (!Array.isArray(op.values) || op.values.length !== cols)) ||
          (op.badge?.length ?? 0) > 12 || (op.message?.length ?? 0) > 68)) {
        return { ok: false, error: 'Bảng hoặc thao tác không hợp lệ; không tự bỏ hàng/cột hoặc phép biến đổi.' };
      }
    }
    const lines = parsed.lines.map((l) => String(l ?? '')).slice(0, 14);
    if (lines.length < 2) {
      return { ok: false, error: 'Cần ít nhất 2 dòng code.' };
    }
    const rawSteps = Array.isArray(parsed.steps) ? parsed.steps : [];
    const steps: LiveCodeStepSpec[] = rawSteps
      .slice(0, 4)
      .map((s) => {
        const nums = Array.isArray(s?.lines)
          ? s.lines.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= lines.length)
          : [];
        const vars: Record<string, string> | undefined =
          s?.vars && typeof s.vars === 'object'
            ? Object.fromEntries(
                Object.entries(s.vars)
                  .slice(0, 3)
                  .map(([k, v]) => [String(k).slice(0, 18), String(v).slice(0, 22)]),
              )
            : undefined;
        return {
          lines: nums.length > 0 ? nums : [1],
          label: String(s?.label ?? '').trim().slice(0, 56),
          tone: s?.tone,
          vars: vars && Object.keys(vars).length > 0 ? vars : undefined,
        };
      })
      .filter((s) => s.label.length > 0);
    if (steps.length === 0) {
      steps.push({ lines: [1, Math.min(2, lines.length)], label: 'Thực thi khối lệnh chính', tone: 'cyan' });
    }

    let table: LiveTableSpec | undefined;
    if (parsed.table && typeof parsed.table === 'object' && Array.isArray(parsed.table.columns)) {
      const columns = parsed.table.columns.map((c) => String(c ?? '').trim()).filter(Boolean).slice(0, 4);
      const rows = Array.isArray(parsed.table.rows)
        ? parsed.table.rows
            .slice(0, 3)
            .map((r) => (Array.isArray(r) ? r.slice(0, columns.length).map((v) => String(v ?? '').trim()) : []))
            .filter((r) => r.length === columns.length)
        : [];
      const ops: LiveTableOpSpec[] = Array.isArray(parsed.table.ops)
        ? parsed.table.ops
            .slice(0, 3)
            .filter((o) => o && (o.type === 'insert' || o.type === 'commit' || o.type === 'rollback'))
            .map((o) => ({
              type: o.type,
              values: Array.isArray(o.values)
                ? o.values.slice(0, columns.length).map((v) => String(v ?? '').trim())
                : undefined,
              badge: typeof o.badge === 'string' ? o.badge.trim().slice(0, 12) : undefined,
              tone: o.tone,
              message: typeof o.message === 'string' ? o.message.trim().slice(0, 68) : undefined,
              step: typeof o.step === 'number' && Number.isFinite(o.step) ? Math.max(1, Math.round(o.step)) : undefined,
            }))
        : [];
      if (columns.length >= 2 && (rows.length > 0 || ops.length > 0)) {
        table = {
          title: String(parsed.table.title ?? 'Bảng dữ liệu').trim(),
          subtitle: typeof parsed.table.subtitle === 'string' ? parsed.table.subtitle.trim() : 'LIVE TRANSACTION',
          tone: parsed.table.tone ?? 'blue',
          columns,
          rows,
          initialStatus: typeof parsed.table.initialStatus === 'string' ? parsed.table.initialStatus.trim() : undefined,
          ops,
        };
      }
    }

    const notes = Array.isArray(parsed.notes)
      ? parsed.notes
          .slice(0, table ? 2 : 3)
          .map((n) => ({
            title: String(n?.title ?? '').trim(),
            body: String(n?.body ?? '').trim(),
            tone: n?.tone,
          }))
          .filter((n) => n.title && n.body)
      : undefined;

    return {
      ok: true,
      spec: {
        template: 'live-code-sim',
        kicker: typeof parsed.kicker === 'string' ? parsed.kicker.trim() : undefined,
        title: String(parsed.title).trim(),
        filename: typeof parsed.filename === 'string' && parsed.filename.trim() ? parsed.filename.trim() : 'script.sql',
        lang: typeof parsed.lang === 'string' && parsed.lang.trim() ? parsed.lang.trim() : 'T-SQL',
        lines,
        steps,
        table,
        notes: notes && notes.length > 0 ? notes : undefined,
        footnote: typeof parsed.footnote === 'string' ? parsed.footnote.trim() : undefined,
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function buildLiveCodeSimSystemPrompt(groundingMode?: SourceGroundingMode): string {
  const groundingLine =
    groundingMode === 'strict-source'
      ? 'KHÓA NGUYÊN BẢN (strict-source): Chỉ dùng đúng tên bảng, tên cột, câu lệnh, điều kiện và dữ liệu CÓ THẬT trong trích đoạn gốc; giữ nguyên dấu so sánh (<, >, >=) và từ phủ định.'
      : 'Bám sát nội dung bài giảng, dùng ví dụ cụ thể ngắn gọn dễ hiểu trong 3 giây.';

  return [
    'Bạn là Đạo diễn Mô phỏng Code & Bảng Dữ liệu Sống (`MotionKit Live Simulator`). Xuất DUY NHẤT 1 đối tượng JSON `live-code-sim` hợp lệ.',
    '',
    'QUY TẮC THIẾT KẾ:',
    '- `lines`: 6–12 dòng code cô đọng, sạch, đúng cú pháp đầy đủ (với SQL luôn ghi đủ `INSERT INTO ... VALUES`, `UPDATE ... SET`, không viết tắt `INSERT bảng(...)`; mỗi dòng <= 56 ký tự để không tràn khung).',
    '- `steps`: 2–3 bước thực thi theo trình tự nhân quả — mỗi bước highlight đúng 1–3 dòng (`lines: [4,5]`), kèm `label` ngắn (<= 9 từ) và `vars` minh họa giá trị biến chạy sống (VD `{"@ng": "15/10", "@nd": "20/10"}`).',
    '- `table` (KHUYÊN DÙNG khi bài có thao tác INSERT/UPDATE/DELETE/ROLLBACK/COMMIT trên bảng): mô phỏng bảng dữ liệu thật với `columns` (2–3 cột), 1–2 dòng gốc `rows`, và `ops` (`insert` trượt dòng mới vào → `commit` chớp xanh hoặc `rollback` rung đỏ gạch bỏ), gắn `step` khớp với bước code!',
    '- `notes`: 1–2 ghi chú mở ngắn gọn (<= 14 từ/ý, KHÔNG đóng khung card) đặt dưới bảng hoặc bên phải.',
    `- ${groundingLine}`,
    '',
    'SCHEMA JSON:',
    '{',
    '  "template": "live-code-sim",',
    '  "kicker": "MỤC BÀI HỌC NGẮN",',
    '  "title": "Tiêu đề <= 9 từ",',
    '  "filename": "trg_check.sql",',
    '  "lang": "T-SQL",',
    '  "lines": ["CREATE TRIGGER ...", "..."],',
    '  "steps": [{ "lines": [4, 5], "label": "Đọc dữ liệu inserted", "tone": "amber", "vars": { "@ng": "15/10" } }],',
    '  "table": {',
    '    "title": "Bảng: PhieuGiaoHang",',
    '    "columns": ["MaDat", "NgayGiao"],',
    '    "rows": [["DH00", "22/10"]],',
    '    "initialStatus": "DonDatHang(DH01): NgayDat = 20/10",',
    '    "ops": [',
    '      { "type": "insert", "values": ["DH01", "15/10"], "badge": "INSERT", "tone": "amber", "message": "Chèn dòng mới vào bảng ảo inserted", "step": 1 },',
    '      { "type": "rollback", "message": "Vi phạm điều kiện → ROLLBACK hủy giao dịch", "step": 3 }',
    '    ]',
    '  },',
    '  "notes": [{ "title": "Điểm mấu chốt", "body": "Giải thích <= 14 từ", "tone": "green" }]',
    '}',
  ].join('\n');
}

export function compileLiveCodeSimToH5(
  spec: LiveCodeSimSpec,
  opts?: { themeId?: VideoThemeId; aspectRatio?: AspectRatio },
): string {
  const theme = getVideoTheme(opts?.themeId);
  const isDark = theme.isDark;
  const inkPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const inkMuted = isDark ? '#94A3B8' : '#475569';

  const stepSpan = Math.min(0.42, 1.05 / Math.max(1, spec.steps.length));
  const timedSteps = spec.steps.map((s, idx) => ({
    ...s,
    at: Number((0.28 + idx * stepSpan).toFixed(2)),
  }));

  const timedTable = spec.table
    ? {
        ...spec.table,
        at: 0.12,
        ops: spec.table.ops.map((op, oi) => {
          const matchedStepIdx = op.step ? Math.max(0, Math.min(timedSteps.length - 1, op.step - 1)) : Math.min(timedSteps.length - 1, oi);
          return {
            ...op,
            at: timedSteps[matchedStepIdx]?.at ?? Number((0.32 + oi * 0.42).toFixed(2)),
          };
        }),
      }
    : null;

  const notesHtml = (spec.notes ?? [])
    .map((n, ni) => {
      const col = toneHex(n.tone, isDark);
      return `<div class="sim-note" id="sim-note-${ni}" style="border-left-color:${col.bar};">
        <div class="sim-note-t" style="color:${col.title};">${escapeHtml(n.title)}</div>
        <div class="sim-note-b">${escapeHtml(n.body)}</div>
      </div>`;
    })
    .join('\n');

  const footnoteHtml = spec.footnote
    ? `<div class="sim-fn" id="sim-fn"><span class="sim-fn-dot" style="background:${theme.accent};"></span><span>${escapeHtml(spec.footnote)}</span></div>`
    : '';

  const cfgJson = JSON.stringify({
    filename: spec.filename,
    lang: spec.lang,
    lines: spec.lines,
    steps: timedSteps,
    table: timedTable,
    noteCount: (spec.notes ?? []).length,
    hasFootnote: Boolean(spec.footnote),
    endT: Number((0.28 + timedSteps.length * stepSpan + 0.35).toFixed(2)),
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
      background: radial-gradient(circle at 28% 35%, ${isDark ? 'rgba(56,189,248,0.09)' : 'rgba(37,99,235,0.06)'} 0%, transparent 60%), linear-gradient(155deg, ${theme.bgTop}, ${theme.bgBottom});
      color: ${inkPrimary};
    }
    .h5-stage {
      width: 100%; height: 100%;
      display: flex; flex-direction: column; align-items: stretch;
      padding: 18px 26px 48px;
      gap: 12px;
    }
    .h5-hdr { width: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 5px; flex: 0 0 auto; }
    .h5-badge {
      padding: 3px 10px; border-radius: 999px;
      font-size: 10.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase;
      color: ${theme.accent};
      background: ${isDark ? 'rgba(56,189,248,0.12)' : 'rgba(37,99,235,0.1)'};
      border: 1px solid ${isDark ? 'rgba(56,189,248,0.32)' : 'rgba(37,99,235,0.25)'};
    }
    .h5-title { font-size: 23px; font-weight: 800; line-height: 1.2; letter-spacing: -0.02em; color: ${inkPrimary}; }
    .mk-grid-2 {
      width: 100%; align-self: stretch;
      flex: 1; min-height: 0;
      display: grid;
      grid-template-columns: ${timedTable ? 'minmax(0, 1.04fr) minmax(0, 0.98fr)' : 'minmax(0, 1.38fr) minmax(0, 0.78fr)'};
      gap: 18px;
      align-items: center;
    }
    .sim-right { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
    .sim-note { border-left: 3px solid ${theme.accent}; padding: 2px 0 2px 13px; background: transparent; }
    .sim-note-t { font-size: 13.5px; font-weight: 800; line-height: 1.3; margin-bottom: 3px; }
    .sim-note-b { font-size: 12.2px; line-height: 1.45; color: ${inkMuted}; }
    .sim-fn {
      width: 100%; align-self: stretch;
      flex: 0 0 auto; display: flex; align-items: center; gap: 8px; padding-top: 8px;
      border-top: 1px solid ${isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.1)'};
      font-size: 12px; font-weight: 600; color: ${inkMuted};
    }
    .sim-fn-dot { width: 7px; height: 7px; border-radius: 50%; flex: 0 0 auto; }
  </style>
</head>
<body data-dsl-skin="live-code-sim" data-stage-mode="fixed">
  <div class="h5-stage">
    <div class="h5-hdr">
      ${spec.kicker ? `<span class="h5-badge">${escapeHtml(spec.kicker)}</span>` : ''}
      <h1 class="h5-title" id="sim-title">${escapeHtml(spec.title)}</h1>
    </div>
    <div class="mk-grid-2">
      <div id="sim-code-host"></div>
      <div class="sim-right">
        ${timedTable ? '<div id="sim-table-host" data-learning-record="live-table"></div>' : ''}
        ${notesHtml}
      </div>
    </div>
    ${footnoteHtml}
  </div>
  <script>
    (function () {
      const cfg = ${cfgJson};
      const tl = gsap.timeline({ paused: true });
      MotionKit.kineticHeadline(tl, '#sim-title', { mode: 'word-blur', at: 0 });
      MotionKit.codeWalkthrough(tl, '#sim-code-host', {
        filename: cfg.filename,
        lang: cfg.lang,
        lines: cfg.lines,
        steps: cfg.steps,
        at: 0.08
      });
      if (cfg.table) {
        MotionKit.tableSim(tl, '#sim-table-host', cfg.table);
      }
      for (let i = 0; i < cfg.noteCount; i += 1) {
        const el = '#sim-note-' + i;
        gsap.set(el, { opacity: 0, x: 14 });
        tl.to(el, { opacity: 1, x: 0, duration: 0.34, ease: MotionKit.eases.arrive }, 0.42 + i * 0.28);
      }
      if (cfg.hasFootnote) {
        gsap.set('#sim-fn', { opacity: 0, y: 6 });
        tl.to('#sim-fn', { opacity: 1, y: 0, duration: 0.28, ease: 'power3.out' }, Math.max(0.65, cfg.endT - 0.2));
      }
      window.__seek = function (p) {
        const t = Math.max(0, Math.min(1, Number(p) || 0));
        tl.progress(Math.min(1, t / 0.78));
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
