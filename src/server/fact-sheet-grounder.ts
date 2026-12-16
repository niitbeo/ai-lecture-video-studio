import crypto from 'node:crypto';
import type { IngestedAsset } from '@/core/video-dsl';

export interface VerifiedFactSource {
  title: string;
  url: string;
  lang: 'vi' | 'en';
  summary: string;
  keyNumbers: string[];
  sourceLabel: string;
}

export interface VerifiedFactSheet {
  query: string;
  fetchedAt: string;
  sources: VerifiedFactSource[];
  promptBlock: string;
  factSheetAsset: IngestedAsset | null;
}

const STOP_PHRASES_RE =
  /\b(?:soạn|tạo|viết|làm|thiết kế|giải thích|minh họa|bài giảng|video|slide|ngắn gọn|sinh động|chi tiết|dễ hiểu|trực quan|chuyên nghiệp|cho sinh viên|cho học sinh|bằng ảnh chụp thực tế|kết hợp hoạt hình h5|kết hợp h5|trắc nghiệm nhanh|chọn đáp án|và|về|của|trong|các|những|một số)\b/gi;

/** Extracts clean subject keywords for Wikipedia reference lookup without leaking instruction boilerplate. */
export function extractFactQueryKeywords(prompt: string, domain?: string): string {
  const firstClause = prompt.split(/[:\n]/)[0] || prompt;
  const cleaned = firstClause
    .replace(STOP_PHRASES_RE, ' ')
    .replace(/[.,;!?()\[\]"'–—-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length >= 4) return cleaned.slice(0, 72);
  const fallback = prompt
    .replace(STOP_PHRASES_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 72);
  return fallback || (domain && domain !== 'auto' ? domain : '');
}

/** Pulls concrete numeric facts (years, measurements, percentages, currency) verbatim from a verified extract. */
export function extractVerifiedQuantities(text: string): string[] {
  const matches = text.match(
    /\b\d+(?:[.,]\d+)?(?:\s*(?:%|km²|km2|km|m²|m2|cm|mm|m\b|kg|g\b|mg|lít|V\b|kV|mV|A\b|mA|Ω|Hz|kHz|MHz|GHz|W\b|kW|MW|°C|°|năm|thế kỷ|triệu|tỷ|nghìn|USD|VND|đồng))|\bnăm\s+\d{3,4}\b/gi,
  );
  if (!matches) return [];
  return Array.from(new Set(matches.map((s) => s.replace(/\s+/g, ' ').trim()))).slice(0, 12);
}

interface WikiSearchItem {
  title: string;
  snippet?: string;
}

async function fetchWikiTopSummaries(
  lang: 'vi' | 'en',
  query: string,
  limit: number,
  timeoutMs: number,
): Promise<VerifiedFactSource[]> {
  if (!query.trim()) return [];
  const searchUrl =
    `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}` +
    `&srlimit=${limit}&utf8=1&format=json`;
  const headers = { 'User-Agent': 'AILectureVideoStudio/1.0 (Educational Fact Grounder; local)' };
  const sRes = await fetch(searchUrl, { headers, signal: AbortSignal.timeout(timeoutMs) });
  if (!sRes.ok) return [];
  const sJson = (await sRes.json().catch(() => null)) as {
    query?: { search?: WikiSearchItem[] };
  } | null;
  const hits = (sJson?.query?.search ?? []).slice(0, limit);
  if (hits.length === 0) return [];

  const summaries = await Promise.allSettled(
    hits.map(async (hit) => {
      const sumUrl = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hit.title.replace(/\s+/g, '_'))}`;
      const r = await fetch(sumUrl, { headers, signal: AbortSignal.timeout(timeoutMs) });
      if (!r.ok) return null;
      const d = (await r.json().catch(() => null)) as {
        type?: string;
        title?: string;
        extract?: string;
        content_urls?: { desktop?: { page?: string } };
      } | null;
      if (!d || d.type === 'disambiguation' || !d.extract || d.extract.trim().length < 40) return null;
      const extract = d.extract.replace(/\s+/g, ' ').trim().slice(0, 520);
      const url = d.content_urls?.desktop?.page || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(hit.title)}`;
      const title = d.title || hit.title;
      return {
        title,
        url,
        lang,
        summary: extract,
        keyNumbers: extractVerifiedQuantities(extract),
        sourceLabel: `Wikipedia (${lang.toUpperCase()}): ${title}`,
      } satisfies VerifiedFactSource;
    }),
  );

  return summaries
    .filter((r): r is PromiseFulfilledResult<VerifiedFactSource | null> => r.status === 'fulfilled')
    .map((r) => r.value)
    .filter((x): x is VerifiedFactSource => Boolean(x));
}

export function formatFactSheetPromptBlock(sources: VerifiedFactSource[]): string {
  const header = [
    '[CHẾ ĐỘ ĐÚNG SỐ LIỆU THỰC TẾ & KHOA HỌC — TRUTH-FIRST DATA CONTRACT]',
    '1. Mọi định nghĩa, mốc năm, số liệu thực tế đưa lên slide PHẢI chính xác và bám sát Bảng Tham Chiếu Xác Thực bên dưới (kèm dòng trích dẫn ngắn như "Nguồn: Wikipedia" nếu trích số liệu thực tế).',
    '2. Với các bài tập/tình huống minh họa công thức (VD: giả sử giá phòng 1,5 triệu, công suất 80%), BẮT BUỘC ghi rõ nhãn "Ví dụ minh họa" — TUYỆT ĐỐI KHÔNG trình bày số giả định như số liệu thống kê thực tế, và MỌI phép tính trên slide phải khớp 100% với lời thuyết minh.',
    '3. Nếu không có dữ liệu thực tế cho một chỉ số, ghi rõ "Chưa đủ dữ liệu" hoặc dùng đại lượng chữ cái thay vì bịa số.',
  ];
  if (sources.length === 0) return header.join('\n');

  const refs = sources.map((s, idx) => {
    const nums = s.keyNumbers.length > 0 ? ` | Số liệu gốc: ${s.keyNumbers.join(', ')}` : '';
    return `- [Nguồn ${idx + 1}] ${s.sourceLabel} (${s.url})${nums}\n  ${s.summary}`;
  });
  return [...header, '', 'BẢNG THAM CHIẾU XÁC THỰC (0đ · Đã tra cứu tự động):', ...refs].join('\n');
}

/**
 * Fetches authoritative real-world Wikipedia reference facts for `open-knowledge` lectures
 * (0 API cost, <= 2.5s timeout, gracefully non-blocking offline or in automated tests).
 */
export async function buildVerifiedFactSheet(params: {
  prompt: string;
  domain?: string;
  timeoutMs?: number;
  forceLiveFetch?: boolean;
}): Promise<VerifiedFactSheet> {
  const query = extractFactQueryKeywords(params.prompt, params.domain);
  const fetchedAt = new Date().toISOString();
  const isTestEnv = Boolean(process.env.VITEST || process.env.NODE_ENV === 'test');
  if ((isTestEnv && !params.forceLiveFetch) || !query || query.length < 3) {
    return {
      query,
      fetchedAt,
      sources: [],
      promptBlock: formatFactSheetPromptBlock([]),
      factSheetAsset: null,
    };
  }

  const timeoutMs = Math.max(800, Math.min(4500, params.timeoutMs ?? 2400));
  const [viRes, enRes] = await Promise.allSettled([
    fetchWikiTopSummaries('vi', query, 2, timeoutMs),
    fetchWikiTopSummaries('en', query, 1, timeoutMs),
  ]);

  const combined: VerifiedFactSource[] = [];
  const seen = new Set<string>();
  for (const r of [viRes, enRes]) {
    if (r.status !== 'fulfilled') continue;
    for (const src of r.value) {
      const k = src.title.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      combined.push(src);
    }
  }
  const sources = combined.slice(0, 3);
  const promptBlock = formatFactSheetPromptBlock(sources);
  const factSheetAsset: IngestedAsset | null =
    sources.length > 0
      ? {
          id: `factsheet_${crypto.randomBytes(4).toString('hex')}`,
          name: `Nguồn tra cứu thực tế (${sources.map((s) => s.title).join(' · ')})`,
          kind: 'document',
          mimeType: 'text/x-verified-factsheet',
          extractedText: sources
            .map((s, idx) => `[Nguồn ${idx + 1} · ${s.sourceLabel}]\nURL: ${s.url}\n${s.summary}`)
            .join('\n\n'),
          sizeBytes: Buffer.byteLength(promptBlock, 'utf8'),
        }
      : null;

  return { query, fetchedAt, sources, promptBlock, factSheetAsset };
}
