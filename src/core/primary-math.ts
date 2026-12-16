import type { VideoBeat } from './video-dsl';

export const PRIMARY_MATH_DIRECTION = 'Toán tiểu học: mỗi cảnh cho trẻ quan sát hoặc làm một thao tác trên vật đếm, bó chục, bảng số, vạch tia số hoặc hình học thật của bài. Đọc một chỉ dẫn ngắn, cho thời gian làm rồi mới giải thích. Trong bài tự luyện, lời đọc đặt câu hỏi; để trẻ tự chọn và nhận phản hồi trước khi công bố đáp án. Giữ các số, đơn vị và ví dụ trong học liệu.';

export function isPrimaryMath(context: string) {
  const plain = context.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[-_]/g, ' ');
  return /\btoan\s+(?:(?:hoc\s+)?lop\s+)?[1-5]\b|\btoan\s+(?:bac\s+)?tieu hoc\b|\bgrade\s*[1-5]\s+math\b/.test(plain);
}

type Beat = Pick<VideoBeat,'title'|'visualConcept'|'diagramLabels'|'animationAction'>;
export type PrimaryModel =
  | { kind:'board'; start:number }
  | { kind:'line'; center:number; first:number; last:number }
  | { kind:'bundles'; total:number; unit:string }
  | { kind:'compare'; pairs:number[][] }
  | { kind:'order'; values:number[] }
  | { kind:'missing'; sequence:number[]; gap:number; tens:number; ones:number }
  | { kind:'digits' };

const numbers = (text:string) => (text.match(/\d+/g) ?? []).map(Number);
const within100 = (n:number) => Number.isInteger(n) && n>=0 && n<=100;

// Only instantiate a manipulative when the scene actually supplies its operands.
export function primaryModel(beat:Beat):PrimaryModel | undefined {
  const labels=beat.diagramLabels ?? [];
  const concept=beat.visualConcept ?? '';
  const text=[concept,...labels,beat.animationAction].join(' ');
  if (/bảng.*(?:100|một trăm)|bảng.*số.*đến 100/i.test(beat.title) && /10\s*(?:hàng|[×x])/i.test(text) && /1 đến (?:số )?100/.test(text)) {
    const move=text.match(/từ\s+(\d+)\s+sang\s+(\d+)/i);
    const start=move ? Number(move[1]) : 1;
    if (start>0 && start<=90 && start%10!==0 && (!move || Number(move[2])===start+1)) return {kind:'board',start};
  }
  if (/tia số|liền trước|liền sau/i.test(beat.title)) {
    const anchor=text.match(/(?:điểm mốc|mốc trung tâm|liền (?:trước|sau)(?: của)?)\s*:?\s*(\d+)/i);
    const span=concept.match(/từ (\d+) (?:đến|tới) (\d+)/i);
    if (anchor) {
      const center=Number(anchor[1]),first=span?Number(span[1]):Math.max(0,center-3),last=span?Number(span[2]):center+3;
      if (within100(center) && first>=0 && first<center && center<last && last-first<=12) return {kind:'line',center,first,last};
    }
  }
  if (/điền số/i.test(beat.title)) {
    const values=numbers(labels.find(s=>/dãy số/i.test(s)) ?? '');
    const pieces=text.match(/(\d+)\s*chục\s*\+\s*(\d+)\s*đơn vị/);
    const clue=concept.match(/((?:\d+\s*,\s*)+)\?\s*,\s*(\d+)/);
    if (pieces && clue && values.length>=3 && values.length<=6 && values.every((v,i)=>within100(v)&&(!i||v===values[i-1]+1))) {
      const before=numbers(clue[1]), gap=before.length;
      if(before.every((v,i)=>values[i]===v) && values[gap+1]===Number(clue[2]) && +pieces[1]<10 && +pieces[2]<10)
        return {kind:'missing',sequence:values,gap,tens:+pieces[1],ones:+pieces[2]};
    }
  }
  if (/so sánh/i.test(beat.title)) {
    const pairs=labels.flatMap(s=>{const m=s.match(/(\d+)\s*([<>])\s*(\d+)/);return m && (m[2]==='<'? +m[1]<+m[3]:+m[1]>+m[3])?[[+m[1],+m[3]]]:[];});
    if(pairs.length && pairs.every(pair=>pair.every(within100))) return {kind:'compare',pairs};
  }
  if(/sắp xếp/i.test(beat.title) && /tăng dần|bé đến lớn/i.test(text)) {
    const values=numbers(labels.find(s=>/ban đầu/i.test(s)) ?? '');
    if(values.length>=3 && values.length<=6 && values.every(within100) && new Set(values).size===values.length) return {kind:'order',values};
  }
  if(/đếm|chục và đơn vị/i.test(beat.title)) {
    const total=text.match(/(\d+)\s*(?:viên kẹo|khối lập phương)|(?:sơ đồ tách khối số|gộp thành số)\s+(\d+)|(\d+)\s*=\s*\d+\s*\+\s*\d+/i);
    const value=Number(total?.slice(1).find(Boolean));
    if (value>=10 && within100(value)) return {kind:'bundles',total:value,unit:/kẹo/i.test(text)?'viên kẹo':'khối'};
  }
  if(/nhóm số/i.test(beat.title) && /0\s*(?:–|-|đến)\s*9\b/.test(text) && /10\s*(?:–|-|đến)\s*99\b/.test(text) && /100/.test(text)) return {kind:'digits'};
}

// These pictures cannot show the positional or quantity operation asked for in these scenes.
export function primaryRepresentationIssue(title:string,html:string) {
  if (!/bảng.*(?:số|100)|tia số|liền trước|liền sau|nhóm chục|chục và đơn vị|sắp xếp dãy số|điền số/i.test(title)) return;
  if (/(?:WhiteboardViz\s*\.\s*conceptPin|EditorialViz\s*\.\s*(?:venn|timeline)|FinanceViz\s*\.\s*\w+|MetaphorViz\s*\.\s*(?:nestedLayers|gaugeMeter))\s*\(/.test(html))
    return 'Hình đang dùng sơ đồ khái niệm, biểu đồ hoặc dòng thời gian thay cho vật đếm, ô số hay vạch số nêu trong cảnh.';
}
