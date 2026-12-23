import {decimalPointNotation,readLessonNumber} from './lesson-number';
import {isGroundingDocument, excerptOccursInSource} from './source-grounding';
import {scopeSourceAssets, sourceClaimIssues} from './source-validation';
import {isSingleStageSimulation} from './video-dsl';
import type { IngestedAsset, LectureVideoProject, VideoBeat } from '@/core/video-dsl';

export type TruthIssueSeverity = 'error' | 'warning';

export type TruthIssueCode =
  | 'SOURCE_CONFLICT'
  | 'MATH_MISMATCH'
  | 'PERCENTAGE_SUM_MISMATCH'
  | 'LEDGER_IMBALANCE'
  | 'QUIZ_ANSWER_MISMATCH'
  | 'NARRATION_VISUAL_MISMATCH';

export interface TruthAuditIssue {
  code: TruthIssueCode;
  severity: TruthIssueSeverity;
  messageVi: string;
  detail?: string;
}

export interface ArithmeticCheckResult {
  expr: string;
  computed: number;
  stated: number;
  ok: boolean;
}

export type BeatProvenanceKind =
  | 'verified-spreadsheet'
  | 'verified-doc'
  | 'verified-web'
  | 'illustrative-example'
  | 'general-concept'
  | 'needs-review';

export interface BeatTruthAudit {
  beatId: string;
  beatIndex: number;
  beatTitle: string;
  provenance: BeatProvenanceKind;
  sourceBadgeVi: string;
  arithmeticChecks: ArithmeticCheckResult[];
  numbersOnVisual: string[];
  numbersInNarration: string[];
  issues: TruthAuditIssue[];
  status: 'verified' | 'warning' | 'error';
}

export interface ProjectTruthAudit {
  totalBeats: number;
  verifiedCount: number;
  warningCount: number;
  errorCount: number;
  checkedArithmeticCount: number;
  verifiedSources: Array<{ name: string; kind: 'spreadsheet' | 'document' | 'web' }>;
  beats: BeatTruthAudit[];
}

/** Parses Vietnamese (`1.500.000`, `1,5`) and International (`1,500,000`, `1.5`) numeric strings accurately. */
export function parseNumberToken(raw: string): number | null {
  const s = raw.replace(/\s+/g, '').replace(/−/g, '-').trim();
  if (!s || !/^-?\d[\d.,]*$/.test(s)) return null;
  if (/^-?\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(s)) {
    const n = Number(s.replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  }
  if (/^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(s)) {
    const n = Number(s.replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  }
  if (/^-?\d+,\d+$/.test(s)) {
    const n = Number(s.replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function scaleFromUnit(unitRaw: string): number {
  const raw = unitRaw.trim();
  if (!raw) return 1;
  if (raw === 'cm') return 1e-2;
  if (/^M(?:V|A|Ω|W|Hz)$/.test(raw)) return 1e6;
  const u = raw.toLowerCase();
  if (/^t[ỷỉ]\b/.test(u)) return 1e9;
  if (/^tri[ệe]u\b/.test(u)) return 1e6;
  if (/^(?:ngh[ìi]n|ng[àa]n)\b/.test(u)) return 1e3;
  if (/^(?:kv|kω|kw|km|kg|khz|kohm)$/.test(u)) return 1e3;
  if (/^(?:mv|ma|mω|mw|mm|mg|ms|ml)$/.test(u)) return 1e-3;
  if (/^(?:μf|uf|μa|ua|μm|um|μh|uh)$/.test(u)) return 1e-6;
  return 1;
}

function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  if (Math.abs(n) >= 1000 && Number.isInteger(n)) return n.toLocaleString('vi-VN');
  const rounded = Math.round(n * 1000) / 1000;
  return String(rounded).replace('.', ',');
}

/**
 * Verifies explicit numeric arithmetic statements (`A × B = C`, `A / B = C`, `A + B = C`, `A - B = C`)
 * visible on a slide so AI arithmetic errors are caught deterministically before render/export.
 */
export function auditSlideArithmetic(visibleText: string): {
  checks: ArithmeticCheckResult[];
  issues: TruthAuditIssue[];
} {
  const checks: ArithmeticCheckResult[] = [];
  const issues: TruthAuditIssue[] = [];
  if (!visibleText || visibleText.trim().length < 5) return { checks, issues };

  // A short verb may annotate a whole term in a diagram label. Keep
  // its sign and starting value so the binary check cannot take only
  // the trailing product. Leave free prose and standalone claims intact.
  // Preserve the multiplicity of identical rectangular parts. Require an
  // explicit area unit and a complete product, not a nearby page/step number.
  const normalized = visibleText
    .replace(/&times;/gi, '×')
    .replace(/(\d+)\s+(?:dải|đoạn|tấm|ô|mảnh|hình chữ nhật|lô|miếng|thửa|tầng)(?:\s+(?:dài|ngắn|rộng|rút|còn lại|kích thước|giống nhau|mỗi tấm)){0,2}\s+(\d+(?:[.,]\d+)?)\s*(cm|mm|m)?\s*[×*]\s*(\d+(?:[.,]\d+)?)\s*(cm|mm|m)\s*(?:=|:)\s*(\d+(?:[.,]\d+)?)\s*(cm|mm|m)²/giu,
      (raw,count,a,u,b,v,total,w)=>v===w&&(!u||u===v)?count+' × '+a+' × '+b+' = '+total+' '+w+'²':raw)
    .replace(/(\d[\d.,]*\s*\+)\s*(?:đi(?: thêm| được)?|thêm|tăng thêm)\s+(?=\d[\d.,]*\s*[×*]\s*\d[\d.,]*\s*=)/giu, '$1 ')
    .replace(/\u00a0/g, ' ')
    .replace(/&divide;/gi, '÷')
    .replace(/&minus;/gi, '−');

  // Unit suffixes allowed next to numbers in real Vietnamese STEM/Finance/Hospitality slides
  const unitPat = '(?:%|triệu|tỷ|nghìn|ngàn|VND|USD|đồng|đ|kV|mV|V|kA|mA|A|kΩ|MΩ|Ω|kW|mW|W|kHz|MHz|Hz|km|cm|mm|m|kg|g|N|s|h|phút|giờ|phòng|đêm)?';
  const numPat = '\\d+(?:[.,]\\d+)*';
  const re = new RegExp(
    `(^|[\\s(\\[,:;–—])(${numPat})\\s*(${unitPat})\\s*([×*÷/+−-])\\s*(${numPat})\\s*(${unitPat})\\s*=\\s*(-?${numPat})\\s*(${unitPat})(?=$|[\\s)\\],;:.!?/])`,
    'g',
  );

  // Keep arithmetic in sync with spoken and diagram checks. A standalone
  // number elsewhere (for example, a ledger entry) has its own context.
  function reader(values:string[]) {
    const decimal=decimalPointNotation(normalized,values);
    return (token:string)=>{
      const n=readLessonNumber(token.trim(),decimal);
      return Number.isFinite(n) ? n : null;
    };
  }
  const seenExprs = new Set<string>();
  // A binary matcher must not validate just the tail of a moment balance
  // or an invoice. Evaluate scalar sums/differences of products first.
  const product = numPat + '(?:\\s*[×*]\\s*' + numPat + ')*';
  const chain = new RegExp(
    '(^|[\\s(\\[,:;])(' + product + '(?:\\s*[+−-]\\s*' + product + ')*)\\s*=\\s*([−-]?' + numPat + ')(?![\\d.,]\\d|\\d|\\s*[+−×*÷/^=-])', 'g');
  for (const match of normalized.matchAll(chain)) {
    const lhs = match[2];
    if (lhs.split(/[×*+−-]/).length < 3) continue;
    if (/[+−×*÷/^=-]\s*$/.test(normalized.slice(0,match.index))) continue;
    const read = reader([...(lhs.match(/[\d.,]+/g) ?? []), match[3]]);
    const terms = lhs.split(/([+−-])/);
    let value = 0;
    for (let i=0;i<terms.length;i+=2) {
      const factors = terms[i].split(/[×*]/).map(t=>read(t) ?? NaN);
      value += (i === 0 || terms[i-1] === '+' ? 1 : -1) * factors.reduce((a,b)=>a*b,1);
    }
    const stated = read(match[3]);
    const expr = match[0].trim();
    if (!Number.isFinite(value) || stated === null || seenExprs.has(expr)) continue;
    seenExprs.add(expr);
    const ok = Math.abs(value-stated) <= 1e-9 * Math.max(1,Math.abs(value));
    checks.push({expr, computed:value, stated, ok});
    if (!ok) issues.push({code:'MATH_MISMATCH',severity:'error',detail:expr,
      messageVi:`Sai phép tính trên slide: "${expr}" (kết quả đúng phải là ${fmtNum(value)}).`});
  }
  let m: RegExpExecArray | null;
  while ((m = re.exec(normalized)) !== null) {
    const leadIdx = m.index;
    const beforeCtx = normalized.slice(Math.max(0, leadIdx - 14), leadIdx + (m[1]?.length ?? 0));
    const afterCtx = normalized.slice(re.lastIndex, re.lastIndex + 10);

    // Skip chained multi-operator expressions (e.g. `1 + 2 × 3 = 7`), powers (`2^3`), trig/log functions, or `==`/`=>`
    // NOTE: allow unit-rate slashes after RHS (e.g. `1,2 triệu/đêm`, `60 km/h`) while skipping math division (`/ 2`)!
    if (/[+−×*÷/^=-]\s*$/.test(beforeCtx)) continue;
    if (/(?:sin|cos|tan|log|ln|sqrt|exp)\s*\($/i.test(beforeCtx)) continue;
    if (/^\s*(?:[+−×*÷^=-]|\/\s*[\d(])/.test(afterCtx)) continue;
    // Skip numbers directly glued to identifier characters with NO space (e.g. `x1`, `2x`)
    if (/[A-Za-zÀ-ỹ_]$/.test(beforeCtx)) continue;
    if (/^[A-Za-zÀ-ỹ]/.test(afterCtx)) continue;

    const aRaw = m[2];
    const unitA = m[3] || '';
    const op = m[4];
    const bRaw = m[5];
    const unitB = m[6] || '';
    const rhsRaw = m[7];
    const unitR = m[8] || '';

    // Skip plain hyphenated IDs/codes unless spaces around `-` or true minus `−`
    if (op === '-' && !/\s-\s/.test(m[0])) continue;
    // Skip `/` fractions like `1/2 = 0.5` only? Actually `1/2 = 0.5` IS valid arithmetic! Only skip dates `12/05` (which lack `=`)

    const read = reader([aRaw,bRaw,rhsRaw]);
    const aVal = read(aRaw);
    const bVal = read(bRaw);
    const rhsVal = read(rhsRaw);
    if (aVal === null || bVal === null || rhsVal === null) continue;
    if ((op === '/' || op === '÷') && bVal === 0) continue;

    const exprText = `${aRaw}${unitA ? ' ' + unitA : ''} ${op} ${bRaw}${unitB ? ' ' + unitB : ''} = ${rhsRaw}${unitR ? ' ' + unitR : ''}`
      .replace(/\s+/g, ' ')
      .trim();
    if (seenExprs.has(exprText)) continue;
    seenExprs.add(exprText);

    const aIsPct = unitA === '%';
    const bIsPct = unitB === '%';
    const rIsPct = unitR === '%';
    const sA = scaleFromUnit(unitA);
    const sB = scaleFromUnit(unitB);
    const sR = scaleFromUnit(unitR);

    // Evaluate both unit-scaled and raw scalar forms (handles `1,5 triệu × 80% = 1,2 triệu`, `24V / 12kΩ = 2mA`, `24 / 12 = 2`)
    const candidates: number[] = [];
    const rhsScaled = rIsPct ? rhsVal / 100 : rhsVal * sR;

    if (op === '×' || op === '*') {
      const aNum = aIsPct ? aVal / 100 : aVal;
      const bNum = bIsPct ? bVal / 100 : bVal;
      candidates.push(aNum * bNum);
      candidates.push((aIsPct ? aVal / 100 : aVal * sA) * (bIsPct ? bVal / 100 : bVal * sB));
      if (rIsPct) candidates.push(aNum * bNum * 100);
    } else if (op === '/' || op === '÷') {
      const aNum = aIsPct ? aVal / 100 : aVal;
      const bNum = bIsPct ? bVal / 100 : bVal;
      candidates.push(aNum / bNum);
      candidates.push((aIsPct ? aVal / 100 : aVal * sA) / (bIsPct ? bVal / 100 : bVal * sB));
      if (rIsPct) candidates.push((aNum / bNum) * 100);
    } else if (op === '+') {
      if (bIsPct && !aIsPct) {
        candidates.push(aVal * (1 + bVal / 100));
        candidates.push(aVal * sA * (1 + bVal / 100));
      } else {
        candidates.push(aVal + bVal);
        candidates.push(aVal * sA + bVal * sB);
      }
    } else if (op === '-' || op === '−') {
      if (bIsPct && !aIsPct) {
        candidates.push(aVal * (1 - bVal / 100));
        candidates.push(aVal * sA * (1 - bVal / 100));
      } else {
        candidates.push(aVal - bVal);
        candidates.push(aVal * sA - bVal * sB);
      }
    }

    // Clock arithmetic has a different result from elapsed-time addition.
    const clock = [unitA,unitB,unitR].every(u => /^(giờ|h)$/i.test(u)) &&
      /(?:đồng hồ|mặt số|clock|modulo|mô-đun|mod\s*12)/iu.test(normalized);
    if (clock && op === '+' && aVal >= 1 && aVal <= 12 && Number.isInteger(bVal) && !/24\s*(?:giờ|h)/i.test(normalized)) {
      const wrap = (aVal + bVal) % 12 || 12;
      if (rhsVal === wrap) candidates.unshift(wrap);
    }
    // Where the dimensions are explicit, convert once to the result unit.
    // Trying raw numbers as well would incorrectly accept 16 cm × 50 = 800 m.
    const length = (u:string) => /^(?:km|m|cm|mm)$/.test(u);
    const scalar = (u:string) => !u || u==='%';
    const lengthResult = length(unitR) && (
      ((op==='×' || op==='*') && ((length(unitA) && scalar(unitB)) || (scalar(unitA) && length(unitB)))) ||
      ((op==='/' || op==='÷') && length(unitA) && scalar(unitB)) ||
      ((op==='+' || op==='-' || op==='−') && length(unitA) && (length(unitB) || bIsPct))
    );
    const lengthRatio = (op==='/' || op==='÷') && length(unitA) && length(unitB) && scalar(unitR);
    const converted = lengthResult ? candidates[1]/sR : lengthRatio ? candidates[1]*(rIsPct?100:1) : undefined;
    const targets = converted===undefined ? [rhsVal,rhsScaled] : [rhsVal];
    const ok = (converted===undefined ? candidates : [converted]).some((c) =>
      targets.some((t) => {
        if(c===t)return true;
        // Exact integer arithmetic never needs a percentage allowance.
        if(Number.isInteger(c) && Number.isInteger(t))return false;
        if(c===0||t===0)return false;
        const places=rhsRaw.split(/[.,]/).at(-1)?.length ?? 0;
        const digits=Number.isInteger(rhsVal)?0:places;
        const halfStep=0.5*10**(-digits)*(t===rhsVal?1:Math.abs(t/rhsVal));
        return Math.abs(c-t)<=Math.min(Math.abs(c)*0.025,halfStep)+Number.EPSILON*Math.abs(c)*4;
      }),
    );
    const primaryExpected = converted ?? (
      sR !== 1 && sA !== 1 && (op === '×' || op === '*' || op === '+' || op === '-' || op === '−')
        ? candidates[1] / sR
        : candidates[0]);

    checks.push({
      expr: exprText,
      computed: Number(primaryExpected.toFixed(4)),
      stated: rhsVal,
      ok,
    });
    if (!ok) {
      issues.push({
        code: 'MATH_MISMATCH',
        severity: 'error',
        messageVi: `Sai phép tính trên slide: "${exprText}" (kết quả đúng phải là ${fmtNum(primaryExpected)}, không phải ${rhsRaw}) — hãy tính lại chính xác!`,
        detail: exprText,
      });
    }
  }

  return { checks, issues };
}

/**
 * Verifies percentage pie/donut charts sum to ~100% when presented as a `%` breakdown.
 */
export function auditPercentageBreakdown(html: string): TruthAuditIssue[] {
  const issues: TruthAuditIssue[] = [];
  if (!html) return issues;

  // Match EChartsViz.pie(..., { ... data: [ ... ] ... })
  const pieCalls = html.matchAll(/EChartsViz\s*\.\s*pie\s*\([\s\S]{0,1600}?\}\s*\)/g);
  for (const call of pieCalls) {
    const snippet = call[0];
    const explicitlyPercent =
      /unit\s*:\s*['"]%['"]|%|\btỷ\s*trọng\b|\bcơ\s*cấu\b|\bphần\s*trăm\b/i.test(snippet);
    if (!explicitlyPercent) continue;
    const dataBlock = snippet.match(/data\s*:\s*\[([\s\S]*?)\]/)?.[1];
    if (!dataBlock) continue;
    const vals = Array.from(dataBlock.matchAll(/value\s*:\s*(\d+(?:\.\d+)?)/g), (x) => Number(x[1])).filter(
      (n) => Number.isFinite(n) && n >= 0,
    );
    if (vals.length < 2) continue;
    const maxVal = Math.max(...vals);
    if (maxVal > 100) continue; // Raw counts rather than percentages
    const sum = vals.reduce((a, b) => a + b, 0);
    // Only flag clearly broken percentage totals (ignore small sample values < 15 that aren't % partitions)
    if (sum >= 15 && (sum < 98 || sum > 102)) {
      issues.push({
        code: 'PERCENTAGE_SUM_MISMATCH',
        severity: 'error',
        messageVi: `Tổng tỷ trọng biểu đồ tròn bằng ${Number(sum.toFixed(1))}% (khác 100%) — hãy cân chỉnh lại số liệu để tổng cơ cấu đúng 100%!`,
        detail: `values=[${vals.join(', ')}], sum=${sum}`,
      });
    }
  }
  return issues;
}

/**
 * Verifies FinanceViz.tAccountLedger debit/credit totals when explicitly declared balanced or carrying explicit sums.
 */
export function auditTAccountTotals(html: string): TruthAuditIssue[] {
  const issues: TruthAuditIssue[] = [];
  if (!html || !/FinanceViz\s*\.\s*tAccountLedger\s*\(/.test(html)) return issues;
  const call = html.match(/FinanceViz\s*\.\s*tAccountLedger\s*\([\s\S]{0,2200}?\}\s*\)/)?.[0];
  if (!call) return issues;

  const extractAmounts = (key: string): number[] => {
    const block = call.match(new RegExp(`${key}\\s*:\\s*\\[([\\s\\S]*?)\\]`))?.[1];
    if (!block) return [];
    return Array.from(block.matchAll(/(?:amount|value)\s*:\s*(\d+(?:\.\d+)?)/g), (x) => Number(x[1])).filter(
      Number.isFinite,
    );
  };
  const debits = extractAmounts('debits').length ? extractAmounts('debits') : extractAmounts('debit');
  const credits = extractAmounts('credits').length ? extractAmounts('credits') : extractAmounts('credit');
  if (debits.length === 0 || credits.length === 0) return issues;

  const sumD = debits.reduce((a, b) => a + b, 0);
  const sumC = credits.reduce((a, b) => a + b, 0);
  const claimsBalanced = /cân\s*bằng|tổng\s*nợ\s*=\s*tổng\s*có|balanced\s*:\s*true/i.test(call);
  if (claimsBalanced && Math.abs(sumD - sumC) > Math.max(0.05, Math.max(sumD, sumC) * 0.01)) {
    issues.push({
      code: 'LEDGER_IMBALANCE',
      severity: 'error',
      messageVi: `Tài khoản chữ T ghi cân bằng nhưng Tổng Nợ (${fmtNum(sumD)}) ≠ Tổng Có (${fmtNum(sumC)}) — hãy kiểm tra lại các bút toán!`,
      detail: `debit=${sumD}, credit=${sumC}`,
    });
  }
  return issues;
}

/**
 * Verifies interactive multiple-choice quizzes (`data-learning-choice` / `data-learning-answer`)
 * have a valid answer marker and do not contradict an explicit calculated answer in their explanation.
 */
export function auditQuizConsistency(html: string): TruthAuditIssue[] {
  const issues: TruthAuditIssue[] = [];
  if (!html || !/data-learning-choice/i.test(html)) return issues;

  const choiceTags = Array.from(html.matchAll(/<[^>]*data-learning-choice[^>]*>([\s\S]*?)<\/(?:button|label|div|li|span)>/gi));
  if (choiceTags.length < 2) return issues;

  const hasAnswerMarker =
    /data-learning-answer/i.test(html) || /data-correct\s*=\s*["']true["']/i.test(html);
  if (!hasAnswerMarker) {
    issues.push({
      code: 'QUIZ_ANSWER_MISMATCH',
      severity: 'error',
      messageVi: 'Câu hỏi trắc nghiệm có các lựa chọn (data-learning-choice) nhưng thiếu đánh dấu đáp án đúng (data-learning-answer)!',
    });
    return issues;
  }

  // If a choice explicitly has data-correct="true" AND data-learning-answer prints `Đáp án đúng: X`, verify letter alignment
  const correctChoiceTag = choiceTags.find((m) => /data-correct\s*=\s*["']true["']/i.test(m[0]));
  const answerBlock = html.match(/<[^>]*data-learning-answer[^>]*>([\s\S]*?)<\/(?:div|p|span|section)>/i)?.[1] ?? '';
  if (correctChoiceTag && answerBlock) {
    const choiceLetter = correctChoiceTag[1].replace(/<[^>]+>/g, ' ').trim().match(/^([A-D])[\s.):-]/i)?.[1]?.toUpperCase();
    const answerLetter = answerBlock
      .replace(/<[^>]+>/g, ' ')
      .match(/đáp\s*án(?:\s*đúng)?\s*[: là-]+\s*([A-D])\b/i)?.[1]
      ?.toUpperCase();
    if (choiceLetter && answerLetter && choiceLetter !== answerLetter) {
      issues.push({
        code: 'QUIZ_ANSWER_MISMATCH',
        severity: 'error',
        messageVi: `Mâu thuẫn đáp án trắc nghiệm: nút đánh dấu đúng là phương án ${choiceLetter} nhưng phần giải thích lại ghi đáp án ${answerLetter}!`,
      });
    }
  }
  return issues;
}

interface AnchoredQuantity {
  raw: string;
  value: number;
  unit: string;
}

function canonicalUnit(u: string): string {
  const low = u.trim().toLowerCase();
  if (low === '%' || low === 'phần trăm') return '%';
  if (/^tri[ệe]u/.test(low)) return 'triệu';
  if (/^t[ỷỉ]/.test(low)) return 'tỷ';
  if (low === 'km') return 'km';
  if (low === 'v' || low === 'volt' || low === 'vôn') return 'V';
  if (low === 'a' || low === 'ampe') return 'A';
  if (low === 'ω' || low === 'ohm' || low === 'ôm') return 'Ω';
  if (low === 'w' || low === 'watt') return 'W';
  if (low === 'hz') return 'Hz';
  if (low === 'khz') return 'kHz';
  if (low === '°c') return '°C';
  if (low === '°' || low === 'độ') return '°';
  if (low === 'usd') return 'USD';
  return low;
}

export function extractAnchoredQuantities(text: string): AnchoredQuantity[] {
  if (!text) return [];
  const out: AnchoredQuantity[] = [];
  const seen = new Set<string>();
  const re =
    /(\d+(?:[.,]\d+)*)\s*(%|phần trăm|triệu|tỷ|km\b|kHz\b|Hz\b|USD\b|°C|°|(?<!\p{L})(?:V|A|Ω|W)(?!\p{L}))/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const val = parseNumberToken(m[1]);
    if (val === null) continue;
    const unit = canonicalUnit(m[2]);
    const key = `${val}:${unit}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ raw: `${m[1]}${unit === '%' || unit === '°' || unit === '°C' ? '' : ' '}${unit}`, value: val, unit });
  }
  // Also capture explicit 4-digit historical/statistical years (`năm 1999`, `1999`)
  const yearRe = /\bnăm\s+(1[5-9]\d{2}|20\d{2})\b/gi;
  while ((m = yearRe.exec(text)) !== null) {
    const yr = Number(m[1]);
    const key = `${yr}:năm`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ raw: `năm ${yr}`, value: yr, unit: 'năm' });
  }
  return out;
}

/**
 * High-precision cross-modal check between TTS spoken narration and visible slide text.
 * Only flags clear 1-to-1 unit contradictions (e.g. narration states `80%` as its only `%`
 * while slide displays `65%` as its only `%`) — zero false positives on multi-value tables.
 */
export function auditNarrationVisualSync(narration: string, visibleText: string): TruthAuditIssue[] {
  const issues: TruthAuditIssue[] = [];
  if (!narration?.trim() || !visibleText?.trim()) return issues;

  const narrQ = extractAnchoredQuantities(narration);
  const visQ = extractAnchoredQuantities(visibleText);
  if (narrQ.length === 0 || visQ.length === 0) return issues;

  const groupByUnit = (list: AnchoredQuantity[]) => {
    const map = new Map<string, AnchoredQuantity[]>();
    for (const q of list) {
      const arr = map.get(q.unit) ?? [];
      arr.push(q);
      map.set(q.unit, arr);
    }
    return map;
  };

  const nMap = groupByUnit(narrQ);
  const vMap = groupByUnit(visQ);

  for (const [unit, nItems] of nMap.entries()) {
    const vItems = vMap.get(unit);
    if (!vItems || vItems.length === 0) continue;

    // Only flag unambiguous 1-vs-1 contradiction on the same unit (and ignore 100% / 0% reference bounds)
    if (nItems.length === 1 && vItems.length === 1) {
      const nVal = nItems[0].value;
      const vVal = vItems[0].value;
      if (unit === '%' && (nVal === 100 || vVal === 100 || nVal === 0 || vVal === 0)) continue;
      if (unit === '%' && Math.abs(nVal + vVal - 100) <= 1) continue; // complement pair (e.g. 80% occupied vs 20% vacant)
      const relDiff = Math.abs(nVal - vVal) / Math.max(1, Math.abs(nVal), Math.abs(vVal));
      if (relDiff > 0.08 && Math.abs(nVal - vVal) > 0.05) {
        issues.push({
          code: 'NARRATION_VISUAL_MISMATCH',
          severity: 'warning',
          messageVi: `Lệch số liệu giữa lời đọc TTS và hình ảnh: lời giảng nêu "${nItems[0].raw}" nhưng trên slide lại ghi "${vItems[0].raw}" — hãy đồng nhất cả hai!`,
          detail: `narration=${nItems[0].raw} vs visual=${vItems[0].raw}`,
        });
      }
    }
  }
  return issues;
}

/** Strips <script>/<style> and HTML tags for lightweight isomorphic text inspection outside Chromium. */
export function extractStaticVisibleTextFromH5(html?: string): string {
  if (!html) return '';
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<defs\b[^>]*>[\s\S]*?<\/defs>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&times;/gi, '×')
    .replace(/&divide;/gi, '÷')
    .replace(/&minus;/gi, '−')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Combined Truth-First H5 audit runnable both in Headless Chromium (using real DOM innerText) and static preflight. */
export function auditH5TruthChecks(params: {
  html: string;
  visibleText?: string;
  narration?: string;
}): {
  arithmeticChecks: ArithmeticCheckResult[];
  issues: TruthAuditIssue[];
} {
  const text = params.visibleText ?? extractStaticVisibleTextFromH5(params.html);
  const arith = auditSlideArithmetic(text);
  const pieIssues = auditPercentageBreakdown(params.html);
  const ledgerIssues = auditTAccountTotals(params.html);
  const quizIssues = auditQuizConsistency(params.html);
  const syncIssues = params.narration ? auditNarrationVisualSync(params.narration, text) : [];

  return {
    arithmeticChecks: arith.checks,
    issues: [...arith.issues, ...pieIssues, ...ledgerIssues, ...quizIssues, ...syncIssues],
  };
}

/** Deterministic < 1ms Teacher 3-Second Fact Check summary for a single beat. */
export function buildBeatTruthAudit(
  beat: VideoBeat,
  beatIndex: number,
  assets: readonly IngestedAsset[] = [],
): BeatTruthAudit {
  const staticH5Text = extractStaticVisibleTextFromH5(beat.h5Html);
  const visualText = [
    beat.title,
    ...(beat.diagramLabels ?? []),
    staticH5Text,
  ]
    .filter(Boolean)
    .join(' · ');

  const audit = auditH5TruthChecks({
    html: beat.h5Html ?? '',
    visibleText: visualText,
    narration: beat.narration,
  });

  const numbersOnVisual = extractAnchoredQuantities(visualText).map((q) => q.raw).slice(0, 8);
  const numbersInNarration = extractAnchoredQuantities(beat.narration ?? '').map((q) => q.raw).slice(0, 8);

  const spreadsheetAsset = assets.find(
    (a) =>
      a.mimeType === 'text/csv' ||
      a.mimeType === 'text/tab-separated-values' ||
      a.mimeType?.includes('spreadsheetml'),
  );
  const docAsset = assets.find(
    (a) => a.kind !== 'image' && a.mimeType !== 'text/x-verified-factsheet' && (a.extractedText?.trim().length ?? 0) > 0,
  );
  const webFactAsset = assets.find((a) => a.mimeType === 'text/x-verified-factsheet');
  const combinedText = `${beat.title} ${beat.narration ?? ''} ${visualText}`;
  const isIllustrative =
    /\b(?:ví dụ minh họa|giả sử|giả định|trắc nghiệm|bài tập nhanh|tình huống minh họa)\b/i.test(combinedText);

  let provenance: BeatProvenanceKind;
  let sourceBadgeVi: string;
  const scoped = beat.sourceRef ? scopeSourceAssets(assets.filter(isGroundingDocument),beat.sourceRef) : undefined;
  const linked = scoped && !scoped.issues.length && scoped.text.trim() && beat.sourceExcerpt?.trim() &&
    excerptOccursInSource(beat.sourceExcerpt,scoped.text);
  if (linked && scoped) {
    for (const conflict of sourceClaimIssues(scoped.text, beat.narration)) {
      audit.issues.push({code:'SOURCE_CONFLICT', severity:'warning', messageVi:conflict});
    }
  }
  if (linked && spreadsheetAsset && (!docAsset || docAsset === spreadsheetAsset)) {
    provenance = 'verified-spreadsheet';
    sourceBadgeVi = 'Có trích bảng · ' + beat.sourceRef;
  } else if (linked && docAsset) {
    provenance = 'verified-doc';
    sourceBadgeVi = 'Có trích nguồn · ' + beat.sourceRef;
  } else if (docAsset || spreadsheetAsset) {
    provenance = 'needs-review';
    sourceBadgeVi = 'Cần đối chiếu trích đoạn với nguồn';
  } else if (isIllustrative) {
    provenance = 'illustrative-example';
    sourceBadgeVi = 'Ví dụ minh họa sư phạm';
  } else if (webFactAsset) {
    provenance = 'needs-review';
    sourceBadgeVi = 'Có phiếu tra cứu · Cần đối chiếu từng nhận định';
  } else if (numbersOnVisual.length > 0 || numbersInNarration.length > 0) {
    provenance = 'needs-review';
    sourceBadgeVi = 'Chủ đề mở · cần giảng viên soát số liệu';
  } else {
    provenance = 'general-concept';
    sourceBadgeVi = 'Khái niệm / cơ chế nền tảng';
  }

  const hasError = audit.issues.some((i) => i.severity === 'error');
  const hasWarning = audit.issues.some((i) => i.severity === 'warning') || !linked;
  const status: BeatTruthAudit['status'] = hasError ? 'error' : hasWarning ? 'warning' : 'verified';

  return {
    beatId: beat.id,
    beatIndex,
    beatTitle: beat.title,
    provenance,
    sourceBadgeVi,
    arithmeticChecks: audit.arithmeticChecks,
    numbersOnVisual,
    numbersInNarration,
    issues: audit.issues,
    status,
  };
}

/** Deterministic Teacher 3-Second Fact Check summary across an entire project. */
export function buildProjectTruthAudit(project: Pick<LectureVideoProject, 'beats' | 'assets' | 'projectMode' | 'sharedStageHtml'>): ProjectTruthAudit {
  const assets = project.assets ?? [];
  const shared = isSingleStageSimulation(project);
  const beats = project.beats.map((b, idx) => buildBeatTruthAudit(shared
    ? {...b, h5Html:idx === 0 ? project.sharedStageHtml : undefined} : b, idx, assets));
  const verifiedSources: ProjectTruthAudit['verifiedSources'] = [];
  for (const a of assets) {
    if (a.kind === 'image') continue;
    if (
      a.mimeType === 'text/csv' ||
      a.mimeType === 'text/tab-separated-values' ||
      a.mimeType?.includes('spreadsheetml')
    ) {
      verifiedSources.push({ name: a.name, kind: 'spreadsheet' });
    } else if (a.mimeType === 'text/x-verified-factsheet') {
      verifiedSources.push({ name: a.name, kind: 'web' });
    } else if ((a.extractedText?.trim().length ?? 0) > 0) {
      verifiedSources.push({ name: a.name, kind: 'document' });
    }
  }
  return {
    totalBeats: beats.length,
    verifiedCount: beats.filter((b) => b.status === 'verified').length,
    warningCount: beats.filter((b) => b.status === 'warning').length,
    errorCount: beats.filter((b) => b.status === 'error').length,
    checkedArithmeticCount: beats.reduce((s, b) => s + b.arithmeticChecks.length, 0),
    verifiedSources,
    beats,
  };
}
