type XYZ = [number,number,number];
export interface PlaneProjection {
  names:string[];
  corners:XYZ[];
  point:XYZ;
  foot:XYZ;
  issue?:string;
}

function coordinates(text:string) {
  const points=new Map<string,XYZ[]>();
  for(const m of text.matchAll(/\b([A-Z])\s*\(\s*([^()\n]{3,100})\s*\)/g)){
    const before=text.slice(Math.max(0,m.index!-45),m.index);
    const after=text.slice(m.index!+m[0].length);
    if(/(?:không phải(?: là)?|ví dụ sai|đáp án sai)\s*[:：]?\s*$/iu.test(before) ||
       /^\s*(?:là sai|là đáp án sai)(?:[.,;!?\s]|$)/iu.test(after))continue;
    const values=m[2].split(m[2].includes(';')?';':',').map(s=>s.trim().replace(',','.'));
    if(values.length!==3 || !values.every(s=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s) && Number.isFinite(Number(s))))continue;
    const list=points.get(m[1])??[];list.push(values.map(Number) as XYZ);points.set(m[1],list);
  }
  return points;
}
const delta=(a:XYZ,b:XYZ)=>a.map((x,i)=>x-b[i]) as XYZ;
const dot=(a:XYZ,b:XYZ)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
function near(a:XYZ,b:XYZ,scale:number){
  return a.every((n,i)=>Math.abs(n-b[i])<=2e-10*scale+8*Number.EPSILON*Math.max(Math.abs(n),Math.abs(b[i])));
}

/** Coordinates in Oxyz and an explicitly named orthogonal projection onto a plane through three points. */
export function planeProjectionSource(text?:string):PlaneProjection|undefined{
  const raw=(text??'').normalize('NFC').replace(/−/g,'-');
  const setup=/\b([A-Z])\s+là\s+(?:hình chiếu vuông góc|chân đường vuông góc)\s+của\s+([A-Z])\s+(?:lên|trên|xuống)\s+(?:mặt phẳng\s*)?\(\s*([A-Z])\s*([A-Z])\s*([A-Z])\s*\)/g;
  const matches=Array.from(raw.matchAll(setup),m=>m.slice(1));
  if(!matches.length)return;
  const names=matches[0], [footName,pointName,...planeNames]=names;
  const pts=coordinates(raw);
  if(![pointName,...planeNames].every(n=>pts.has(n)))return;
  const corners=planeNames.map(n=>pts.get(n)![0]);
  const point=pts.get(pointName)![0];
  const result:PlaneProjection={names,corners,point,foot:[0,0,0]};
  if(matches.some(m=>m.join()!==names.join()) || new Set(names).size!==5 ||
     names.some(n=>(pts.get(n)??[]).some(p=>p.some((v,i)=>v!==pts.get(n)![0][i])))){
    return {...result,issue:'Nguồn có nhiều phép chiếu hoặc tọa độ mâu thuẫn. Cần xác định bài toán đang vẽ.'};
  }
  // Independently solve for the two tangent components in the nonorthogonal basis AB, AC.
  const u=delta(corners[1],corners[0]), v=delta(corners[2],corners[0]), w=delta(point,corners[0]);
  const scale=Math.max(...u.map(Math.abs),...v.map(Math.abs));
  const normalized=(s:XYZ)=>s.map(x=>x/scale) as XYZ;
  const a=normalized(u), b=normalized(v), c=normalized(w);
  const aa=dot(a,a), ab=dot(a,b), bb=dot(b,b), ac=dot(a,c), bc=dot(b,c);
  const det=aa*bb-ab*ab;
  if(!Number.isFinite(det) || det<=32*Number.EPSILON*aa*bb)return {...result,issue:'Ba điểm chưa xác định được mặt phẳng đủ chính xác.'};
  const s=(bb*ac-ab*bc)/det,t=(aa*bc-ab*ac)/det;
  result.foot=corners[0].map((x,i)=>x+s*u[i]+t*v[i]) as XYZ;
  if(!result.foot.every(Number.isFinite))result.issue='Tọa độ hình chiếu ngoài miền tính được.';
  if(pts.has(footName) && !near(pts.get(footName)![0],result.foot,scale))result.issue='Tọa độ chân chiếu trong nguồn mâu thuẫn với điểm và mặt phẳng.';
  return result;
}

export function planeProjectionClaimIssues(text:string,source?:PlaneProjection):string[]{
  if(!source)return [];
  const named=coordinates(text.normalize('NFC').replace(/−/g,'-'));
  if(source.issue)return named.has(source.names[0]) || /hình chiếu|chân (?:đường vuông góc|chiếu)|mặt phẳng/i.test(text) ? [source.issue] : [];
  const [name]=source.names, scale=Math.max(...source.corners.map(p=>Math.hypot(...delta(p,source.corners[0]))));
  if((named.get(name)??[]).some(p=>!near(p,source.foot,scale)))
    return ['Tọa độ '+name+' trong bài không phải chân chiếu vuông góc tính từ học liệu.'];
  return [];
}
