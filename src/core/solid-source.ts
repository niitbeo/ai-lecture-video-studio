/** Named coordinates use source axes. Length-only cuboids may be shown in any orientation. */
export interface SourceSolid {
  metricOnly: boolean;
  labels: string[];
  vertices: number[][];
  faces: number[][];
}

const coordinate = /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/;
const parsedNumber = (s:string) => Number(s.replace(',','.'));

export function sourceSolid(raw: string): SourceSolid | undefined {
  const text = raw.normalize('NFC').replace(/−/g,'-');
  const names = Array.from(text.matchAll(/(?:tứ diện\s+([A-Z]{4})|hình chóp\s+([A-Z])\s*\.\s*([A-Z]{3})|hình hộp chữ nhật\s+([A-Z]{4})\s*\.\s*([A-Z]{4}))\b/giu),
    m => m[1] || (m[2] ? m[2]+m[3] : m[4]+m[5]));
  if (!names.length || names.some(n=>n!==names[0])) return;
  const labels = names[0].split('');
  if (!labels.every(v=>/^[A-Z]$/.test(v)) || new Set(labels).size!==labels.length) return;
  if (labels.length===4) {
    const points=new Map<string,number[]>();
    for (const m of text.matchAll(/\b([A-Z])\s*\(([^()]+)\)/g)) {
      if (!labels.includes(m[1])) continue;
      const fields=m[2].split(m[2].includes(';') ? ';' : ',').map(v=>v.trim());
      if (fields.length!==3 || !fields.every(v=>coordinate.test(v))) return;
      const point=fields.map(parsedNumber);
      if (!point.every(Number.isFinite) || (points.has(m[1]) && String(points.get(m[1]))!==String(point))) return;
      points.set(m[1],point);
    }
    if (points.size!==4) return;
    const vertices=labels.map(name=>points.get(name)!);
    const [a,b,c]=vertices.slice(1).map(v=>v.map((x,i)=>x-vertices[0][i]));
    const det=a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]);
    if (!Number.isFinite(det) || det===0) return;
    return {metricOnly:false,labels,vertices,faces:[[0,1,2],[0,1,3],[0,2,3],[1,2,3]]};
  }
  // Opposite edges of a rectangular box must describe the same physical length.
  const groups = [[[0,1],[3,2],[4,5],[7,6]],[[0,3],[1,2],[4,7],[5,6]],[[0,4],[1,5],[2,6],[3,7]]];
  const dimensions: (number|undefined)[]=[];
  for(const {from,to,length} of namedEdgeLengths(text)){
    const a=labels.indexOf(from),b=labels.indexOf(to);
    const group=groups.findIndex(edges=>edges.some(([u,v])=>(u===a&&v===b)||(u===b&&v===a)));
    if(group<0) continue;
    if (length===undefined) return;
    if(!Number.isFinite(length) || length<=0 || (dimensions[group]!==undefined && Math.abs(dimensions[group]!-length)>1e-10*length)) return;
    dimensions[group]=length;
  }
  const [x,y,z]=dimensions;
  if(x===undefined||y===undefined||z===undefined) return;
  return {metricOnly:true,labels,vertices:[[0,0,0],[x,0,0],[x,y,0],[0,y,0],[0,0,z],[x,0,z],[x,y,z],[0,y,z]],
    faces:[[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]};
}

export function* namedEdgeLengths(text:string) {
  const cm: Record<string,number>={mm:.1,cm:1,dm:10,m:100};
  for (const match of text.matchAll(/\b([A-Z])([A-Z])\s*=\s*/g)) {
    const value=/^([+-]?\d+(?:[.,]\d+)?)\s*(mm|cm|dm|m)(?![\p{L}\p{N}²³])(?=\s*(?:[.;,\n]|$|và\s))/u.exec(text.slice(match.index!+match[0].length));
    yield {from:match[1],to:match[2],length:value?parsedNumber(value[1])*cm[value[2]]:undefined};
  }
}
