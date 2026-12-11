/**
 * AI Semantic Textbook Outliner (Online Mode)
 *
 * Phase 1: The document ingestor extracts 100% of the PDF/DOCX/PPTX text losslessly.
 * Phase 2A (Online): This module sends a compact structural map of all pages/units
 * (~1.5k–3.5k tokens even for a 150-page textbook!) to the active AI provider so the AI
 * semantically distinguishes real chapters/sections from Learning Outcomes tables (MT/CLO),
 * TOC pages, math examples ("1.200 × 32.000 đ"), and running headers, and balances long
 * sections into clean 3–5 minute video episodes.
 * Phase 2B (Deterministic Verbatim Slicer): `sliceTextbookBySemanticPlan` slices 100%
 * verbatim text from the original full document using the AI's page + anchor coordinates,
 * guaranteeing 0% hallucinated text and 0% lost pages!
 */

import {
  buildDocumentStructureMap,
  parseTextbookOutline,
  sliceTextbookBySemanticPlan,
  type OutlineMethod,
  type ParseTextbookResult,
  type SemanticOutlinePlan,
} from '@/core/textbook-outline-parser';
import { hasConfiguredLiveAiProvider, type StudioProviderSettings } from '@/server/studio-settings';
import { callGeminiOptimized } from '@/server/gemini-optimizer';
import { callAgyCli, resolveFastAgyModel } from '@/server/agy-cli-bridge';

function buildSemanticOutlinerSystemPrompt(): string {
  return [
    'Bạn là Chuyên gia Thiết kế Chương trình & Cấu trúc Bài giảng Đại học.',
    'Nhiệm vụ: Đọc BẢN ĐỒ CẤU TRÚC từng trang/mục của một tài liệu/giáo trình đã phân rã toàn văn, rồi chia thành các CHƯƠNG (chapters) và TẬP VIDEO (sections) chuẩn mực theo ĐÚNG NGỮ NGHĨA NỘI DUNG.',
    '',
    'QUY TẮC VÀNG BẮT BUỘC:',
    '1. PHÂN BIỆT ĐÚNG TIÊU ĐỀ THẬT VS RÁC:',
    '   - BỎ QUA mục lục sách (TOC) ở đầu file.',
    '   - TUYỆT ĐỐI KHÔNG tách Bảng Chuẩn đầu ra / Mục tiêu học tập (ví dụ các dòng "3.1 · 5.3 MT3.3...", "MT3.4...", "CLO1...") thành các tập video riêng lẻ ngắn ngủn! Hãy gom toàn bộ phần mở đầu + mục tiêu + nguyên tắc cốt lõi đầu chương thành 1 tập mở đầu gọn (nếu dài >= 1.200 ký tự) hoặc gộp thẳng vào tập đầu tiên của chương.',
    '   - TUYỆT ĐỐI KHÔNG nhận nhầm phép tính/số tiền/dữ liệu bảng (ví dụ "1.200 × 32.000 = 38.400.000 đ") hay tiêu đề bảng ("Bảng 3.9...") thành một mục/tập mới!',
    '2. CÂN BẰNG ĐỘ DÀI MỖI TẬP VIDEO (~3.000–12.000 ký tự / tập, tương đương 3–5 phút giảng):',
    '   - Không tạo tập rỗng < 500 ký tự.',
    '   - Nếu 1 mục lớn quá dài (ví dụ > 14.000 ký tự hoặc > 12 trang như mục 3.6 dài 23 trang) và bên trong có các tiểu mục con (3.6.1, 3.6.2, 3.6.3...), hãy chia gọn thành 2–4 tập cân đối theo đúng các tiểu mục con đó để mỗi tập dạy sâu và trọn vẹn.',
    '   - Bao phủ 100% các trang nội dung chính của tài liệu (không bỏ sót khoảng trang ở giữa).',
    '3. CHÍNH XÁC TỌA ĐỘ CẮT:',
    '   - `pageStart`, `pageEnd`: số nguyên trang/mục đúng theo nhãn `[Trang N]` hoặc `[Mục N]` trong bản đồ.',
    '   - `startAnchor`: chép CHÍNH XÁC 1 cụm tiêu đề ngắn (4–10 từ nguyên văn xuất hiện ở trang `pageStart`, ví dụ `"3.1. QUY TRÌNH CỘNG TÁC NGƯỜI – AI"`) để hệ thống cắt 100% nguyên văn từ tài liệu gốc.',
    '   - `title`: tên tập tiếng Việt sạch đẹp, súc tích (bỏ số thứ tự thừa ở đầu, viết hoa hợp lý, KHÔNG bắt đầu bằng dấu chấm/dấu nhân).',
    '   - `episodeCode`: mã tập nhất quán (ví dụ `"C3.1"`, `"C3.2"`... hoặc `"C1.1"`, `"C2.1"`...).',
    '',
    'TRẢ VỀ DUY NHẤT 1 OBJECT JSON HỢP LỆ (không markdown, không giải thích ngoài JSON):',
    '{',
    '  "detectedTitle": "Tên môn học / giáo trình sạch đẹp",',
    '  "shortCode": "MÃ_NGẮN_3_8_KÝ_TỰ",',
    '  "chapters": [',
    '    {',
    '      "codeLabel": "Chương 3",',
    '      "title": "Tên đầy đủ của chương",',
    '      "sections": [',
    '        {',
    '          "episodeCode": "C3.1",',
    '          "title": "Tên tập bài giảng gọn rõ",',
    '          "pageStart": 5,',
    '          "pageEnd": 12,',
    '          "startAnchor": "3.1. QUY TRÌNH CỘNG TÁC NGƯỜI – AI"',
    '        }',
    '      ]',
    '    }',
    '  ]',
    '}',
  ].join('\n');
}

function parseSemanticPlanJson(raw: string): SemanticOutlinePlan | null {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) return null;
  try {
    const obj = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as Partial<SemanticOutlinePlan>;
    if (!Array.isArray(obj.chapters) || obj.chapters.length === 0) return null;
    const validChapters = obj.chapters
      .filter((ch) => ch && Array.isArray(ch.sections) && ch.sections.length > 0)
      .map((ch, idx) => ({
        codeLabel: String(ch.codeLabel || `Chương ${idx + 1}`).trim(),
        title: String(ch.title || ch.codeLabel || `Chương ${idx + 1}`).trim(),
        sections: ch.sections
          .filter((s) => s && typeof s.title === 'string' && s.title.trim().length >= 2)
          .map((s) => ({
            episodeCode: s.episodeCode ? String(s.episodeCode).trim() : undefined,
            title: String(s.title).trim(),
            pageStart: Math.max(1, Number(s.pageStart) || 1),
            pageEnd: Math.max(1, Number(s.pageEnd) || Number(s.pageStart) || 1),
            startAnchor: s.startAnchor ? String(s.startAnchor).trim() : undefined,
          })),
      }))
      .filter((ch) => ch.sections.length > 0);
    if (validChapters.length === 0) return null;
    return {
      detectedTitle: obj.detectedTitle ? String(obj.detectedTitle).trim() : undefined,
      shortCode: obj.shortCode ? String(obj.shortCode).trim().toUpperCase().slice(0, 10) : undefined,
      chapters: validChapters,
    };
  } catch {
    return null;
  }
}

async function callProviderForSemanticOutline(
  settings: StudioProviderSettings,
  systemPrompt: string,
  userPrompt: string,
): Promise<string> {
  if (settings.providerId === 'gemini') {
    const res = await callGeminiOptimized({
      settings,
      systemPrompt,
      userPrompt,
      taskKind: 'storyboard',
      temperature: 0.2,
      responseMimeType: 'application/json',
      timeoutMs: 45_000,
    });
    return res.text;
  }

  if (settings.providerId === 'antigravity-cli') {
    const fastModel = resolveFastAgyModel(settings.model);
    const res = await callAgyCli({
      systemPrompt,
      userPrompt,
      model: fastModel,
      binaryPath: settings.baseUrl,
      effort: 'low',
      timeoutMs: 90_000,
    });
    return res.text;
  }

  if (settings.providerId === 'ollama-local') {
    const host = settings.baseUrl.replace(/\/+$/, '').replace(/\/v1$/i, '') || 'http://127.0.0.1:11434';
    const res = await fetch(`${host}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(90_000),
      body: JSON.stringify({
        model: settings.model,
        stream: false,
        format: 'json',
        think: false,
        options: { temperature: 0.2, num_ctx: 8192, num_predict: 2048 },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`ollama-local HTTP ${res.status}`);
    const data = (await res.json()) as { message?: { content?: string } };
    return data.message?.content ?? '';
  }

  const base = settings.baseUrl.replace(/\/+$/, '');
  const endpoint = base.endsWith('/v1') ? `${base}/chat/completions` : `${base}/v1/chat/completions`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(45_000),
    body: JSON.stringify({
      model: settings.model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  if (!res.ok) throw new Error(`${settings.providerId} HTTP ${res.status}`);
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content ?? '';
}

export interface HybridOutlineResult {
  parsed: ParseTextbookResult;
  outlineMethod: OutlineMethod;
  outlineWarning?: string;
}

/**
 * Hybrid Online-AI + Offline-Local Textbook Outliner:
 * - mode === 'ai' (or 'auto' when a live AI provider is configured): runs AI Semantic Outliner
 *   on the full-document structure map, then slices 100% verbatim text via `sliceTextbookBySemanticPlan`.
 * - mode === 'offline' (or when offline / no API key): runs the hardened deterministic offline parser.
 * - If mode === 'ai' was explicitly requested and AI fails, throws a clear error (never silently fakes AI!).
 * - If mode === 'auto' and AI fails transiently, falls back to hardened local parser AND attaches a
 *   transparent `outlineWarning` so the UI clearly tells the user it used Offline mode!
 */
export async function parseTextbookOutlineHybrid(params: {
  sourceFileId: string;
  sourceFileName: string;
  extractedText: string;
  seriesShortCode?: string;
  existingTitle?: string;
  mode: 'auto' | 'ai' | 'offline';
  settings: StudioProviderSettings;
}): Promise<HybridOutlineResult> {
  const aiReady = hasConfiguredLiveAiProvider(params.settings);

  if (params.mode === 'offline' || (params.mode === 'auto' && !aiReady)) {
    const parsed = parseTextbookOutline({
      sourceFileId: params.sourceFileId,
      sourceFileName: params.sourceFileName,
      extractedText: params.extractedText,
      seriesShortCode: params.seriesShortCode,
    });
    return {
      parsed,
      outlineMethod: 'local-offline',
      outlineWarning:
        !aiReady
          ? 'Chưa kết nối API Key AI — đang tách mục bằng bộ phân tích cục bộ (Offline). Bạn có thể bấm "✨ AI phân tích lại" bất cứ lúc nào sau khi gắn API.'
          : undefined,
    };
  }

  if (params.mode === 'ai' && !aiReady) {
    throw new Error('Chưa gắn API Key AI (Gemini / OpenAI / DeepSeek). Vui lòng kết nối AI hoặc chọn chế độ "Tách cục bộ (Offline)".');
  }

  const struct = buildDocumentStructureMap(params.extractedText, 15_000);
  if (!struct.mapText.trim()) {
    throw new Error('Tài liệu chưa có đủ nội dung văn bản để phân tích.');
  }

  const systemPrompt = buildSemanticOutlinerSystemPrompt();
  const userPrompt = [
    `Tên tệp tài liệu: ${params.sourceFileName}`,
    params.existingTitle ? `Tên giáo trình hiện tại: ${params.existingTitle}` : '',
    params.seriesShortCode ? `Mã viết tắt hiện tại: ${params.seriesShortCode}` : '',
    `Tổng số đơn vị: ${struct.totalUnits} ${struct.unitKind} (tổng ${params.extractedText.length.toLocaleString('vi-VN')} ký tự)`,
    '',
    'BẢN ĐỒ CẤU TRÚC TOÀN TÀI LIỆU:',
    struct.mapText,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    let raw = '';
    let lastErr: unknown = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        raw = await callProviderForSemanticOutline(params.settings, systemPrompt, userPrompt);
        if (raw.trim()) break;
      } catch (err) {
        lastErr = err;
        if (attempt === 0) await new Promise((r) => setTimeout(r, 900));
      }
    }
    if (!raw.trim()) {
      throw lastErr instanceof Error ? lastErr : new Error('AI không trả về dữ liệu phân tích mục lục.');
    }

    const plan = parseSemanticPlanJson(raw);
    if (!plan) {
      throw new Error('AI trả về JSON mục lục chưa đúng cấu trúc.');
    }

    const parsed = sliceTextbookBySemanticPlan({
      sourceFileId: params.sourceFileId,
      sourceFileName: params.sourceFileName,
      extractedText: params.extractedText,
      plan,
      seriesShortCode: params.seriesShortCode,
    });

    return {
      parsed,
      outlineMethod: 'ai-semantic',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (params.mode === 'ai') {
      throw new Error(`AI phân tích mục lục thất bại (${msg}). Bạn có thể thử lại hoặc chọn "Tách cục bộ (Offline)".`);
    }
    // In 'auto' upload mode, fall back transparently to hardened offline parser + clear warning
    const parsed = parseTextbookOutline({
      sourceFileId: params.sourceFileId,
      sourceFileName: params.sourceFileName,
      extractedText: params.extractedText,
      seriesShortCode: params.seriesShortCode,
    });
    return {
      parsed,
      outlineMethod: 'local-offline',
      outlineWarning: `AI tạm thời gián đoạn (${msg}) — đã tách tự động bằng bộ phân tích cục bộ. Bạn có thể bấm "✨ AI phân tích lại" ngay khi mạng ổn định.`,
    };
  }
}
