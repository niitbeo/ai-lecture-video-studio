import {parseVietnameseIntPhrase} from './source-grounding';
export interface ZoningReference {
  minutes:number[];
  far?:number;
  density?:number;
  maximumDensity?:boolean;
  speed?:number;
  zones?:string[];
  error?:string;
}

export function zoningScene(topic:string,html:string) {
  return /\bGeoViz\s*\.\s*urbanZoning\s*\(/u.test(html) ||
    /\bTOD\b|vòng (?:đồng thời|tiếp cận)|sơ đồ phân khu|bản đồ phân khu/iu.test(topic);
}

function parseTable(text:string):ZoningReference|undefined {
  const lines=text.split(/\r?\n/);
  const cells=(s:string)=>s.trim().replace(/^\||\|$/g,'').split('|').map(v=>v.trim());
  for(let i=0;i<lines.length;i++){
    const [field,value]=cells(lines[i]);
    if(!/^chỉ tiêu$/iu.test(field) || !/^giá trị$/iu.test(value))continue;
    const ref:ZoningReference={minutes:[]};
    const seen=new Set<string>();
    const invalid=()=>({minutes:[],error:'Bảng chỉ tiêu quy hoạch có dữ liệu thiếu, trùng hoặc không hợp lệ.'});
    let identified=false, bad=false;
    for(const line of lines.slice(i+1)){
      if(!line.includes('|'))break;
      const [rawName,rawValue='']=cells(line);
      const name=rawName.toLowerCase();
      const decimal=(s:string)=>/^[+-]?\d+(?:[.,]\d+)?$/.test(s)?Number(s.replace(',','.')):NaN;
      const read=(s:string,max=Infinity)=>{
        const n=decimal(s.trim());if(!Number.isFinite(n)||n<0||n>max)bad=true;return n;
      };
      let key:string;
      if(/^(?:mốc thời gian|vòng thời gian)\s*\(phút\)$/.test(name)){
        key='minutes';identified=true;
        ref.minutes=rawValue.split(';').map(v=>read(v));
      }else if(name==='far'||name==='hệ số sử dụng đất'){
        key='far';ref.far=read(rawValue);
      }else if(/^(?:mđxd|mật độ xây dựng)(?: tối đa)?\s*\(%\)$/.test(name)){
        key='density';ref.density=read(rawValue,100);ref.maximumDensity=name.includes('tối đa');
      }else if(/^(?:vận tốc|tốc độ) đi bộ\s*\(km\/h\)$/.test(name)){
        key='speed';ref.speed=read(rawValue);if(ref.speed===0)bad=true;
      }else if(name==='loại đất'){
        key='zones';ref.zones=rawValue.split(';').map(s=>s.trim());if(ref.zones.includes(''))bad=true;
      }else continue;
      if(seen.has(key))bad=true;
      seen.add(key);
    }
    if(identified)return bad?invalid():ref;
  }
}

export function citedZoning(excerpt?:string,page?:string):ZoningReference|undefined {
  if(excerpt && (!page || page.includes(excerpt))) {
    const ref=parseTable(excerpt);
    if(ref)return ref;
  }
  if(page)return parseTable(page);
}

export function zoningTimeAnchors(narration:string,ref:ZoningReference) {
  const max=Math.max(...ref.minutes);
  if(!(max>0))return [];
  const mentions=/(?:sau|tại mốc|ở mốc)\s+((?:[\p{L}]+\s+){0,5}[\p{L}]+?|\d+(?:[.,]\d+)?)\s+phút/giu;
  const anchors=[];
  for(const match of narration.normalize('NFC').matchAll(mentions)){
    const value=/^\d/.test(match[1])?Number(match[1].replace(',','.')):parseVietnameseIntPhrase(match[1]);
    if(value!==null && ref.minutes.includes(value))anchors.push({phrase:match[0],progress:value/max});
  }
  return anchors;
}
