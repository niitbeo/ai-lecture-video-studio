export type BezierPoint = [number, number];
export interface BezierExercise {
  points: BezierPoint[];
  system?: 'cartesian' | 'screen';
  issue?: string;
}

const numberPattern = '[-+]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:e[-+]?\\d+)?';
const pointPattern = '\\(\\s*([^()\\r\\n]+?)\\s*\\)';
const numberToken = new RegExp('^(?:' + numberPattern + ')$', 'i');
function readPoint(pair: string): BezierPoint | undefined {
  const separator = pair.includes(';') ? ';' : ',';
  const parts = pair.split(separator).map(n => n.trim().replace(',', '.'));
  if (parts.length !== 2 || !parts.every(n => numberToken.test(n) && Number.isFinite(Number(n)))) return;
  return [Number(parts[0]), Number(parts[1])];
}

function readCurve(text: string): BezierExercise | undefined {
  const normalized = text.normalize('NFKC').replace(/−/g, '-');
  const labels = new RegExp('\\bP_?(\\d+)\\s*[:=]?\\s*' + pointPattern, 'gi');
  const controls = new Map<number, BezierPoint>();
  for (const [, label, pair] of normalized.matchAll(labels)) {
    const index = Number(label), point = readPoint(pair);
    if (!point) return;
    const prior = controls.get(index);
    if (prior && (prior[0] !== point[0] || prior[1] !== point[1])) return;
    controls.set(index, point);
  }
  const points = [...controls].sort(([a],[b]) => a-b);
  if ((points.length !== 3 && points.length !== 4) || points.some(([index, pt], i) => i !== index || !pt.every(Number.isFinite))) return;
  const system = /(?:cartesian|đề[- ]?các|trục\s+y\s+(?:hướng|tăng)\s+lên)/iu.test(normalized) ? 'cartesian'
    : /(?:hệ tọa độ màn hình|trục\s+y\s+(?:hướng|tăng)\s+xuống)/iu.test(normalized) ? 'screen' : undefined;
  return { points: points.map(([,pt]) => pt), system };
}

export function citedBezier(excerpt?: string, page?: string): BezierExercise | undefined {
  const cited = readCurve(excerpt || '');
  if (!page) return cited;
  const single = readCurve(page);
  if (single) return single;
  if (!cited) return;
  const sections = page.normalize('NFKC').split(/(?=\bP_?0\s*[:=]?\s*\()/i);
  const examples = sections.map(readCurve).filter((curve): curve is BezierExercise => Boolean(curve));
  if (!examples.length) return cited;
  return examples.find(curve => JSON.stringify(curve.points) === JSON.stringify(cited.points))
    ?? {...cited, issue:'Các điểm điều khiển của cảnh không khớp ví dụ nào trên trang được dẫn.'};
}

export function bezierValue(points: BezierPoint[], t: number): BezierPoint {
  const u = 1-t;
  const weights = points.length === 3 ? [u*u, 2*t*u, t*t] : [u**3, 3*t*u*u, 3*t*t*u, t**3];
  return points.reduce<BezierPoint>((sum,pt,i) => [sum[0]+weights[i]*pt[0],sum[1]+weights[i]*pt[1]], [0,0]);
}

/** Check direct numeric statements B(t)=(x,y) independently of the renderer. */
export function bezierClaimIssues(text: string, curve?: BezierExercise): string[] {
  if (!curve) return [];
  const claims = new RegExp('\\bB\\(\\s*('+numberPattern.replaceAll('\\.','[.,]')+')\\s*\\)\\s*=\\s*'+pointPattern,'gi');
  const normalized = text.normalize('NFKC').replace(/−/g,'-');
  const issues = new Set<string>();
  for (const match of normalized.matchAll(claims)) {
    const t = Number(match[1].replace(',','.')), claimed = readPoint(match[2]);
    if (!claimed) continue;
    if (t < 0 || t > 1 || /(?:ví dụ sai|giả sử|giả thuyết|không phải)\s*[:：]?\s*$/iu.test(normalized.slice(Math.max(0,match.index!-40),match.index))) continue;
    const point = bezierValue(curve.points,t);
    if (point.some((x,k)=>Math.abs(x-claimed[k]) > 1e-10*Math.max(1,Math.abs(x)))) {
      issues.add('Theo các điểm điều khiển trong nguồn, B('+t+') = ('+point.map(n=>Number(n.toPrecision(10))).join(', ')+').');
    }
  }
  return [...issues];
}
