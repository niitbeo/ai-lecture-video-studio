import { citedSentences } from './translation-evidence';
import {namedEdgeLengths,sourceSolid} from './solid-source';

/** Conservative, deterministic warnings. Passing these checks is not a proof of semantic truth. */
export function normalizedFormula(text: string): string {
  return text.normalize('NFC').replace(/\\\\/g, '\\')
    .replace(/\\(?:times|cdot)/g, '*').replace(/[×·]/g, '*').replace(/÷/g, '/')
    .replace(/\\(?:left|right)/g, '').replace(/\\(?:mathrm|text)\{([^}]*)\}/g, '$1')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
    .replace(/\(([A-Za-z0-9_]+)\)/g, '$1').replace(/[−–]/g, '-').replace(/\s+/g, '');
}

const normalize = (s: string) => s.normalize('NFC').toLowerCase().replace(/[−–]/g, '-');
const negative = /(?:^|\s)(?:không|chưa|cấm|tránh|not|never|no(?!\s+(?:figure|fig\.|table|algorithm|hình|bảng)\s*\d|\s*[/|,&-]\s*yes\b))(?=\s|$)/;
const words = (s: string) => normalize(s).replace(/[^\p{L}\p{N}]+/gu, ' ').split(/\s+/).filter(w => w.length > 2 && !/^(không|chưa|not|never)$/.test(w));
// Separate coordinated instructions: "phải ghi thiếu dữ liệu, không tự điền 40"
// contains two different predicates. Negation in the second must not invert the first.
const sentences = (s: string) => s.split(/[\n;!?]+|\.(?!\d)|,\s*(?=(?:không|chưa|cấm|tránh|phải|cần|not|never|no)\s)/i).map(s => s.trim()).filter(Boolean);

const PAGE_REFERENCE = /(?<![\p{L}\p{N}_])(trang|slide|tr\.)\s*(\d+(?:\s*[-–—]\s*\d+)?(?:\s*(?:,|và|and|&)\s*\d+(?:\s*[-–—]\s*\d+)?)*)/giu;
const FILE_REFERENCE = /[\p{L}\p{N}_.-]+\.(?:pdf|docx?|pptx?|txt|md|rtf|csv|jpe?g|png|webp)(?![\p{L}\p{N}_])/iu;
type SourceAsset = {name: string; extractedText?: string};

function sourceError(message: string) {
  return {text: '', issues: [message]};
}

/** Bind each page to its own upload, before combining the evidence for a scene. */
export function scopeSourceAssets(assets: SourceAsset[], ref = ''): {text: string; issues: string[]} {
  const reference = ref.normalize('NFC').toLowerCase();
  const byName = new Map<string, SourceAsset[]>();
  for (const asset of assets) {
    const name = asset.name.normalize('NFC').trim().toLowerCase();
    if (!name) continue;
    // Ingestion appends a page/slide count for display. Lecturers cite the uploaded filename.
    const filename = name.replace(/(\.pdf) \(\d+ trang pdf\)$|(\.pptx?) \(\d+ slides\)$/i, '$1$2');
    for (const alias of new Set([name, filename])) byName.set(alias, [...(byName.get(alias) ?? []), asset]);
  }
  // Prefer a complete longer name, e.g. "Bài 2.pdf" over another upload "2.pdf".
  const names = [...byName.keys()].sort((a,b) => b.length - a.length)
    .map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const matcher = names.length ? new RegExp('(?<![\\p{L}\\p{N}_.-])(?:' + names.join('|') + ')(?![\\p{L}\\p{N}_-])', 'gu') : undefined;
  const named = matcher ? [...reference.matchAll(matcher)] : [];
  const unmatched = matcher ? reference.replace(matcher, ' ') : reference;
  for (const quote of reference.matchAll(/[“"]([^"“”]+)[”"]/g)) {
    if (FILE_REFERENCE.test(quote[1]) && !byName.has(quote[1].trim()))
      return sourceError(`Không tìm thấy tệp được dẫn trong học liệu: ${quote[1]}.`);
  }
  const unknownFile = unmatched.match(FILE_REFERENCE);
  if (unknownFile) return sourceError(`Không tìm thấy tệp được dẫn trong học liệu: ${unknownFile[0]}.`);

  const hasPage = (text: string) => Array.from(text.matchAll(PAGE_REFERENCE)).length > 0;
  const hasSentence = (text: string) => /\bcâu\s+\d/iu.test(text);
  if (!named.length) {
    if (assets.filter(asset => asset.extractedText?.trim()).length > 1 && hasSentence(ref) && !hasPage(ref))
      return sourceError('Cần ghi tên tài liệu cho câu được dẫn.');
    return scopeSourceToReference(assets.map(asset => asset.extractedText || ''), ref);
  }
  const prefix = reference.slice(0, named[0].index);
  if (named.length > 1 && (hasPage(prefix) || hasSentence(prefix))) {
    return sourceError('Cần ghi tên mỗi tệp trước các trang tương ứng khi dẫn nhiều tài liệu.');
  }
  const needsLocator = named.length > 1 && (hasPage(unmatched) || hasSentence(unmatched));
  const texts: string[] = [];
  for (const [index, match] of named.entries()) {
    const uploads = byName.get(match[0])!;
    if (uploads.length !== 1) return sourceError(`Tên tệp trùng trong học liệu: ${match[0]}.`);
    const asset = uploads[0];
    if (!asset.extractedText?.trim()) return sourceError(`Tệp được dẫn chưa có văn bản đối chiếu: ${asset.name}.`);
    const locator = reference.slice(match.index! + match[0].length, named[index+1]?.index);
    const pageRef = named.length === 1 ? prefix + ' ' + locator : locator;
    if (needsLocator && !hasPage(pageRef) && !hasSentence(pageRef) && !/toàn văn|toàn bộ|full text/i.test(pageRef)) {
      return sourceError(`Cần xác định phần được dẫn của ${asset.name}.`);
    }
    const result = scopeSourceToReference(asset.extractedText, pageRef);
    if (result.issues.length) return sourceError(`${asset.name}: ${result.issues.join(' ')}`);
    if (!texts.includes(result.text)) texts.push(result.text);
  }
  return {text: texts.join('\n\n'), issues: []};
}

export function scopeSourceToReference(sources: string | string[], sourceRef = ''): {text: string; issues: string[]} {
  const documents = typeof sources === 'string' ? [sources] : sources;
  const refs = [...sourceRef.matchAll(PAGE_REFERENCE)];
  const selectSentences = (text: string) => {
    if (!/\bcâu\s+\d/iu.test(sourceRef)) return {text, issues: []};
    const excerpt = citedSentences(text.replace(/^\[(?:Trang|Slide)\s+\d+[^\]\n]*\]\s*/gim, ''), sourceRef);
    return excerpt ? {text: excerpt, issues: []} : sourceError('Câu được dẫn nằm ngoài văn bản đã chọn.');
  };
  if (!refs.length) return selectSentences(documents.join('\n\n'));

  const pages = new Map<string, {text:string; document:number}[]>();
  for (const [document, content] of documents.entries()) {
    const headers = [...content.matchAll(/^\[(Trang|Slide)\s+(\d+)[^\]\n]*\]/gim)];
    for (const [index, header] of headers.entries()) {
      const key = header[1].toLowerCase() + Number(header[2]);
      const text = content.slice(header.index, headers[index + 1]?.index).trim();
      pages.set(key, [...(pages.get(key) || []), {text, document}]);
    }
  }
  const selected = new Set<string>();
  for (const ref of refs) {
    const kind = ref[1].toLowerCase() === 'slide' ? 'slide' : 'trang';
    for (const span of ref[2].matchAll(/(\d+)(?:\s*[-–—]\s*(\d+))?/g)) {
      const first = Number(span[1]), last = Number(span[2] ?? span[1]);
      if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first < 1 || last < first || last-first > 500)
        return sourceError(`Chưa xác minh trang: ${ref[0]}`);
      for (let n = first; n <= last; n++) {
        const found = pages.get(kind + n);
        if (!found) return sourceError(`Trang không có trong nguồn: ${ref[1]} ${n}`);
        if (new Set(found.map(page => page.document)).size > 1)
          return sourceError(`${ref[1]} ${n} có trong nhiều tài liệu. Cần ghi tên tệp được dẫn.`);
        for (const page of found) selected.add(page.text);
      }
    }
  }
  return selectSentences([...selected].join('\n\n'));
}

// Encode metric lengths, areas and volumes as decimal powers of metres.
// Keeping the significant digits as text avoids rounding two distinct values to the same float.
function measuredQuantities(text: string) {
  // Preserve original letter casing during regex matching so single-letter electrical SI symbols
  // (V, A, W) only match UPPERCASE (e.g. "6 A", "220 V", "50 W") and NEVER match lowercase
  // mathematical/programming identifiers like array `a` ("1 a", "11 a", "2.2 a") or velocity `v`.
  const preservedCase = text
    .normalize('NFC')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[ \t\r\f\v\u00a0]+/g, ' ');
  const pattern = /(?<![\p{L}\d])([+-]?\d+(?:[.,]\d+)?)\s*((?:(?:km|dm|cm|mm|m)(?:[²³]|\^[23])?|%|mili\s*giây|miligiây|ms|giây|phút|giờ|kg|mg|vôn|volt|ohm|ω|Ω|hz|khz|mhz|ghz|kv|ma|mw|kw|KM|DM|CM|MM|M(?:[²³]|\^[23])?|MS|KG|MG|Vôn|Volt|VOLT|Ohm|OHM|Hz|HZ|kHz|KHz|MHz|GHz|kV|KV|mA|mW|kW|KW)|[VAW])(?![\p{L}\p{N}^])((?:[ \t]*\/[ \t]*[\p{L}][\p{L}\p{N}²³^]*|[·⋅][\p{L}\p{N}²³^]+)+)?/gu;
  const powers: Record<string, number> = {km:3,m:0,dm:-1,cm:-2,mm:-3};
  return Array.from(preservedCase.matchAll(pattern), match=>{
    const decimal=match[1].replace(',', '.');
    const base=match[2].replace(/\s+/g,' ').toLowerCase();
    const alias:Record<string,string>={vôn:'v',volt:'v',ohm:'ω',miligiây:'ms','mili giây':'ms'};
    const unit=(alias[base] || base)+(match[3]||'').replace(/\s+/g,'').toLowerCase();
    const label=decimal+' '+unit;
    const metric=/^(km|dm|cm|mm|m)(²|³|\^2|\^3)?$/.exec(unit);
    if (!metric) return {key:Number(decimal)+' '+unit,unit,label};
    const dimension=metric[2] ? /2|²/.test(metric[2]) ? 2 : 3 : 1;
    const parts=decimal.replace(/^[+-]/,'').split('.');
    const digits=parts.join('').replace(/^0+/,'');
    if (!digits) return {key:'metric:'+dimension+':0',unit,label};
    const significant=digits.replace(/0+$/,'');
    const exponent=powers[metric[1]]*dimension-(parts[1]?.length||0)+digits.length-significant.length;
    return {key:['metric',dimension,decimal.startsWith('-')?'-':'',significant,exponent].join(':'),unit,label};
  });
}

export function sourceClaimIssues(source: string, claim: string, sourceRef?: string): string[] {
  const scoped = scopeSourceToReference(source, sourceRef);
  source = scoped.text;
  const issues = new Set(scoped.issues);
  const cleanSource = normalize(source);
  // Keep signs and units. Dates, code numbers and list indices are deliberately excluded here.
  const known = new Set(measuredQuantities(source).map(q=>q.key));
  for (const q of measuredQuantities(claim)) {
    if (q.unit !== '%' && !known.has(q.key)) issues.add(`Số/đơn vị chưa khớp nguồn: ${q.label}`);
  }
  const box=sourceSolid(source);
  if(box?.metricOnly) for(const {from,to,length} of namedEdgeLengths(claim)){
    const start=box.vertices[box.labels.indexOf(from)],end=box.vertices[box.labels.indexOf(to)];
    if(!start || !end || length===undefined) continue;
    const expected=Math.hypot(...end.map((v,i)=>v-start[i]));
    if(Math.abs(length-expected)>1e-9*expected) issues.add(`Độ dài ${from}${to} chưa khớp kích thước hình hộp trong nguồn.`);
  }
  const originalSentences = sentences(cleanSource.replace(/(không|chưa|cấm|tránh|\bnot|\bnever|\bno)[ \t]*\n(?!\s*\n)/giu, '$1 '));
  // PDF line wrapping can split a negation from its predicate. Match whole clauses,
  // so an affirmative substring of a negative clause still gets checked.
  const flat = (value: string) => value.replace(/\s+/g, ' ').trim();
  const verbatimClauses = new Set(sentences(cleanSource.replace(/(?<!\n)\n(?!\n|\s*\[)/g,' ')).map(flat));
const isStructuralCaptionOrCode = (clause: string): boolean =>
  /^(?:(?:no|yes)\s+)?(?:figure|fig\.|table|algorithm|hình|bảng|thuật toán)\s*\d/i.test(clause.trim()) ||
  /^(?:if|else|for|while|return|def|function|select|insert|update|delete|create)\b/i.test(clause.trim());

  for (const sentence of sentences(normalize(claim))) {
    if (verbatimClauses.has(flat(sentence))) continue;
    if (isStructuralCaptionOrCode(sentence)) continue;
    const terms = new Set(words(sentence));
    if (terms.size < 3) continue;
    let best = ''; let bestOverlap = 0;
    for (const original of originalSentences) {
      if (isStructuralCaptionOrCode(original)) continue;
      const other = new Set(words(original));
      const overlap = [...terms].filter(w => other.has(w)).length / Math.max(terms.size, other.size);
      if (overlap > bestOverlap) { bestOverlap = overlap; best = original; }
    }
    if (bestOverlap >= .72 && negative.test(sentence) !== negative.test(best)) {
      issues.add(`Cần đối chiếu phủ định: ${sentence.slice(0, 120)}`);
    }
  }
  // Negative lookbehind prevents English contractions (`It's = It + is`, `Don't = Do + not`) from matching as single-letter algebra formulas `s = It + is`!
  for (const m of claim.matchAll(/(?<!['’A-Za-z])[A-Za-z]\s*=\s*[A-Za-z0-9]+(?:\s*[+*/×÷^-]\s*[A-Za-z0-9]+)+/g)) {
    if (!normalizedFormula(source).includes(normalizedFormula(m[0]))) issues.add(`Công thức chưa khớp nguồn: ${m[0]}`);
  }
  return [...issues];
}
