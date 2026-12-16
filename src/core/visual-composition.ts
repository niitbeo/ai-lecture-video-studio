import type { VideoBeat } from './video-dsl';

export interface CompositionFingerprint {
  version: 1;
  kind: 'svg-geometry' | 'html-structure' | 'fixed-renderer';
  tokens: string[];
}
type VisualBeat = Pick<VideoBeat, 'id' | 'title' | 'narration' | 'h5Html' | 'visualMode' | 'visualContinuity'>;
const attributes = (tag: string) => Object.fromEntries(Array.from(tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g), m => [m[1].toLowerCase(), m[2] ?? m[3]]));

/** Source-structure signal only, never a claim of rendered/pixel similarity. Text, palette,
 * shell labels and engine names cannot disguise otherwise identical SVG geometry. */
export function fingerprintH5Composition(html?: string): CompositionFingerprint | undefined {
  if (!html) return;
  // These renderers own a fixed composition at runtime. Their empty source host
  // is not evidence of a new layout. Do not include general drawing primitives
  // or scientific engines: the same engine can render different real models.
  const scripts=Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi),m=>m[1]).join('\n');
  const fixed=[...new Set(Array.from(scripts.matchAll(/\b(WhiteboardViz\.conceptPin|MetaphorViz\.splitArena)\s*\(/g),m=>m[1]))];
  const bodyOnly=html.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi,'');
  if(/class=["'][^"']*\bmx-grid\b/.test(bodyOnly))fixed.push('dsl:matrix-2x2');
  if(fixed.length)return {version:1,kind:'fixed-renderer',tokens:fixed.sort()};
  const source = html.slice(0, 1_000_000).replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<defs\b[^>]*>[\s\S]*?<\/defs>/gi, '');
  const svgs = Array.from(source.matchAll(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi), m => m[0]);
  const candidates = svgs.map(svg => {
    const tokens:string[]=[];
    const transforms:string[]=[];
    for (const match of svg.matchAll(/<\/?(g|rect|circle|ellipse|line|polyline|polygon|path)\b[^>]*>/gi)) {
      const name=match[1].toLowerCase(), attrs=attributes(match[0]);
      if(name==='g') {
        if(match[0].startsWith('</'))transforms.pop();
        else if(!match[0].endsWith('/>'))transforms.push(attrs.transform || '');
        continue;
      }
      const geometry = ['x','y','x1','y1','x2','y2','cx','cy','r','rx','ry','width','height','d','points','transform']
        .filter(key => attrs[key] !== undefined)
        .map(key => `${key}=${attrs[key].trim().replace(/\s+/g, ' ')}`);
      if(geometry.length)tokens.push(`${name}:${transforms.filter(Boolean).join('/')}|${geometry.join(';')}`);
    }
    return tokens;
  }).filter(tokens=>tokens.length>=4 && tokens.length<=256 && tokens.every(t=>t.length<=10000));
  candidates.sort((a,b) => b.length-a.length);
  if (candidates[0]) return {version:1,kind:'svg-geometry',tokens:candidates[0]};
  // Low-confidence fallback for cards/columns. Never hard-reject on this alone.
  const body = source.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? source;
  const tokens = Array.from(body.matchAll(/<\/?(main|section|article|div|ul|ol|li|table|tr|td|h[1-6]|p|canvas)\b[^>]*>/gi), m => {
    const attrs = attributes(m[0]);
    const layout = (attrs.style || '').split(';').map(x=>x.trim()).filter(x=>/^(display|grid-template-columns|flex-direction|width|height|position|left|top)\s*:/.test(x)).sort().join(';');
    return `${m[0].startsWith('</')?'/':''}${m[1].toLowerCase()}${layout?':'+layout:''}`;
  });
  return tokens.length >= 12 && tokens.length <= 256 ? {version:1,kind:'html-structure',tokens} : undefined;
}

export function compositionSimilarity(a: CompositionFingerprint, b: CompositionFingerprint): number {
  if (a.kind !== b.kind || a.version !== 1 || b.version !== 1 || !a.tokens.length || !b.tokens.length) return 0;
  const counts = new Map<string,number>();
  for (const token of a.tokens) counts.set(token,(counts.get(token) ?? 0)+1);
  let common=0;
  for (const token of b.tokens) { const n=counts.get(token) ?? 0; if(n){common++;counts.set(token,n-1);} }
  return 2*common/(a.tokens.length+b.tokens.length);
}

/** Continuity is an explicit, reviewable link to an earlier scene, never inferred from similar labels. */
export function continuitySource(beats: readonly VisualBeat[], index: number): number {
  const link=beats[index]?.visualContinuity;
  if (typeof link?.reason !== 'string' || !link.reason.trim()) return -1;
  return beats.findIndex((b,i)=>i<index && b.id===link.fromBeatId);
}

/** Includes descendants when an earlier scene is regenerated. */
export function continuityGroup(beats:readonly VisualBeat[],index:number):Set<string>{
  const root=(i:number)=>{let next=continuitySource(beats,i);while(next>=0){i=next;next=continuitySource(beats,i)}return i};
  const key=root(index);return new Set(beats.filter((_,i)=>root(i)===key).map(b=>b.id));
}

export function auditEpisodeCompositions(beats: readonly VisualBeat[]) {
  const fingerprints=beats.map(b=>b.visualMode==='title-card'||b.visualMode==='image-focus'?undefined:fingerprintH5Composition(b.h5Html));
  const repeats: Array<{beatId:string;previousBeatId:string;similarity:number;kind:CompositionFingerprint['kind'];intentional:boolean;reason?:string}> = [];
  for(let i=0;i<beats.length;i++) {
    const current=fingerprints[i];if(!current)continue;
    const group=continuityGroup(beats,i);
    for(let j=0;j<i;j++) {
      const previous=fingerprints[j];if(!previous)continue;
      const similarity=compositionSimilarity(current,previous);
      if(similarity>=0.92) {
        // A worked example can branch into two outcomes from the same earlier model.
        const intentional=group.has(beats[j].id);
        repeats.push({beatId:beats[i].id,previousBeatId:beats[j].id,similarity,kind:current.kind,intentional,reason:intentional?beats[i].visualContinuity?.reason:undefined});
      }
    }
  }
  return {repeats, checked: fingerprints.filter(Boolean).length, unverifiedBeatIds:beats.filter((b,i)=>b.visualMode!=='title-card'&&b.visualMode!=='image-focus'&&!fingerprints[i]).map(b=>b.id)};
}

export function teachingPurpose(beat: Pick<VideoBeat,'title'|'narration'>, index:number, total:number) {
  const text=`${beat.title} ${beat.narration}`;
  if(index===0)return 'Đặt vấn đề và mục tiêu: cho người học biết câu hỏi cần giải quyết, không bịa dữ liệu để gây chú ý.';
  if(/tổng kết|tóm tắt|kết luận|ghi nhớ/i.test(beat.title)||index===total-1)return 'Tổng hợp: nối kết các ý đã giảng, giữ nguyên ký hiệu và ý nghĩa màu của cả bài.';
  if(/thử|thực hành|bài tập|dự đoán|tham số|kéo thanh|điều chỉnh/i.test(text))return 'Vận dụng: người học dự đoán rồi quan sát kết quả; chỉ dùng tương tác nếu mô hình thực sự hỗ trợ.';
  if(/so sánh|đối chiếu|khác biệt|đúng.*sai|sai.*đúng/i.test(text))return 'Đối chiếu: đặt các trường hợp cùng tiêu chí và cùng thang đo; màu đúng/sai phải có nhãn chữ.';
  if(/ví dụ|bước\s*\d|thay số|suy ra|tiếp tục/i.test(text))return 'Ví dụ từng bước: làm rõ thay đổi từ trạng thái trước sang sau; giữ mô hình khi cần theo dõi phép biến đổi.';
  return 'Giải thích cơ chế: chọn cách biểu diễn quan hệ thật trong nguồn (cấu trúc, luồng, thời gian, không gian hoặc đại lượng). Không ép thành sơ đồ hộp nếu nội dung không phù hợp.';
}

/** High-confidence same-wave duplicate check. HTML wrapper similarity remains advisory. */
export function findCandidateSvgRepeat(beats:readonly VisualBeat[],candidate:VisualBeat){
  const exists=beats.some(b=>b.id===candidate.id);
  const sequence=exists?beats.map(b=>b.id===candidate.id?candidate:b):[...beats,candidate];
  return auditEpisodeCompositions(sequence).repeats.find(r=>(r.beatId===candidate.id||r.previousBeatId===candidate.id)&&r.kind!=='html-structure'&&!r.intentional);
}
