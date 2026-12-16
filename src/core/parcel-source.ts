export interface ParcelReference {
  areaTotal?:number;
  lotW?:number;
  lotL?:number;
  builtPct?:number;
  maxDensityPct?:number;
  frontSetbackM?:number;
  rearSetbackM?:number;
  error?:string;
}
type Quantity=Exclude<keyof ParcelReference,'error'>;

const fieldNames:Record<string,Quantity>={
  'diện tích lô (m²)':'areaTotal','diện tích lô đất (m²)':'areaTotal',
  'chiều rộng (m)':'lotW','chiều sâu (m)':'lotL','mật độ xây dựng (%)':'builtPct',
  'mật độ xây dựng thực tế (%)':'builtPct','mật độ thực tế (%)':'builtPct','mật độ tối đa (%)':'maxDensityPct',
  'mật độ xây dựng tối đa (%)':'maxDensityPct','khoảng lùi trước (m)':'frontSetbackM','khoảng lùi sau (m)':'rearSetbackM'
};
export function parcelScene(topic:string,html:string) {
  return /\bInteriorViz\s*\.\s*lotSetback\s*\(/u.test(html) ||
    /lô đất|thửa đất|mật độ xây dựng.{0,35}khoảng lùi/iu.test(topic);
}

export function parcelEngine(html:string) {
  return /\bGeoViz\s*\.\s*urbanZoning\s*\(/u.test(html) && !/\bInteriorViz\s*\.\s*lotSetback\s*\(/u.test(html)
    ? 'GeoViz.urbanZoning' : 'InteriorViz.lotSetback';
}

function readParcel(text:string):ParcelReference|undefined {
  const ref:ParcelReference={};
  const numeric='([+-]?\\d+(?:[.,]\\d+)?)';
  function add(key:Quantity,value:string) {
    const n=/^[+-]?\d+(?:[.,]\d+)?$/.test(value)?Number(value.replace(',','.')):NaN;
    const isPct=key==='builtPct'||key==='maxDensityPct';
    if(!Number.isFinite(n)||n<0||(isPct && n>100)||
      ((key==='areaTotal'||key==='lotW'||key==='lotL') && n===0)||
      (ref[key]!==undefined && ref[key]!==n)) ref.error='Dữ liệu lô đất thiếu, mâu thuẫn hoặc ngoài miền cho phép.';
    else ref[key]=n;
  }
  // Narrow the reference to just the cited parcel table when one is present.
  const lines=text.normalize('NFC').split(/\r?\n/);
  const cells=(s:string)=>s.trim().replace(/^\||\|$/g,'').split('|').map(v=>v.trim());
  const header=lines.findIndex(l=>/^(?:chỉ tiêu lô đất|thông số lô đất)$/iu.test(cells(l)[0])&&/^giá trị$/iu.test(cells(l)[1]));
  if(header>=0){
    for(const line of lines.slice(header+1)){
      if(!line.includes('|'))break;
      const [name,value='']=cells(line);
      const key=fieldNames[name.toLowerCase().replace(/m2/g,'m²')];
      if(key)add(key,value);
    }
    if(!Object.keys(ref).length)ref.error='Bảng lô đất chưa có chỉ tiêu đọc được.';
  }else{
    const descriptions:[Quantity,string,string][]=[
      ['areaTotal','diện tích (?:của )?(?:lô(?: đất)?|thửa đất)','m(?:²|2)'],
      ['lotW','chiều rộng','m(?![²2\\p{L}])'],['lotL','chiều sâu','m(?![²2\\p{L}])'],
      ['frontSetbackM','khoảng lùi (?:phía )?trước','m(?![²2\\p{L}])'],['rearSetbackM','khoảng lùi (?:phía )?sau','m(?![²2\\p{L}])'],
      ['maxDensityPct','mật độ (?:xây dựng )?(?:tối đa|giới hạn)','%'],['builtPct','mật độ (?:xây dựng thực tế|thực tế)','%']
    ];
    for(const [key,label,unit] of descriptions){
      const pattern=new RegExp(label+'\\s*(?:là|=|:)?\\s*'+numeric+'\\s*'+unit,'giu');
      for(const m of text.matchAll(pattern))add(key,m[1]);
    }
    for(const m of text.matchAll(/(?:lô(?: đất)?|thửa đất)(?:\s+(?:hình )?chữ nhật)?\s*(?:kích thước|:)?\s*(\d+(?:[.,]\d+)?)\s*m?\s*[×x]\s*(\d+(?:[.,]\d+)?)\s*m\b/giu)){
      add('lotW',m[1]);add('lotL',m[2]);
    }
  }
  if(ref.lotW!==undefined && ref.lotL!==undefined){
    const area=ref.lotW*ref.lotL;
    if(!Number.isFinite(area)||area===0 || (ref.areaTotal!==undefined && Math.abs(ref.areaTotal-area)>area*1e-8))ref.error='Kích thước lô chữ nhật khác diện tích ghi trong nguồn.';
  }
  if(ref.lotL!==undefined&&(ref.frontSetbackM??0)+(ref.rearSetbackM??0)>ref.lotL*(1+1e-10))ref.error='Tổng khoảng lùi trong nguồn vượt chiều sâu lô.';
  return Object.keys(ref).length?ref:undefined;
}
export function citedParcel(excerpt?:string,page?:string) {
  if(excerpt && (!page || page.includes(excerpt)))return readParcel(excerpt);
  return page?readParcel(page):undefined;
}

/** Check explicit claims in a title, caption or spoken sentence independently
 * of the geometry supplied to the plugin. Preserve negative/hypothetical examples. */
export function unsupportedParcelClaim(text:string,ref:ParcelReference):boolean {
  const referenceArea=ref.areaTotal??(ref.lotW!==undefined&&ref.lotL!==undefined?ref.lotW*ref.lotL:undefined);
  const close=(a:number,b:number)=>Math.abs(a-b)<=Math.max(1e-9,Math.abs(b)*1e-8);
  for(const clause of text.split(/\n+|[!?;]|\.(?!\d)/u)){
    if(/\b(?:nếu|giả sử)\b|ví dụ khác|chưa (?:biết|xác định|đủ)|không (?:phải|thể suy|xác định)/iu.test(clause))continue;
    const values=readParcel(clause);
    if(values){
      if(values.error)return true;
      for(const [key,n] of Object.entries(values)){
        const known=key==='areaTotal'?referenceArea:ref[key as Quantity];
        if(typeof n==='number' && (known===undefined||!close(n,known)))return true;
      }
    }
    const observed=ref.builtPct, limit=ref.maxDensityPct;
    const footprint='(?:diện tích (?:chiếm đất|xây dựng|xây)|phần (?:chiếm đất|xây dựng))';
    const openArea='(?:diện tích (?:còn lại|trống)|phần (?:còn lại|trống))';
    const derived:[string,number|undefined][]=[
      [footprint+' tối đa',limit],
      [openArea+' tối thiểu',limit===undefined ? undefined : 100-limit],
      ['(?:'+footprint+'(?: thực tế)?|thực xây)',observed],
      [openArea+'(?: thực tế)?',observed===undefined ? undefined : 100-observed],
    ];
    for(const [label,percentage] of derived){
      const pattern=new RegExp(label+'\\s*(?:là|bằng|=|:)?\\s*([+-]?\\d+(?:[.,]\\d+)?)\\s*m[²2]','giu');
      for(const match of clause.matchAll(pattern)){
        const value=Number(match[1].replace(',','.'));
        if(referenceArea===undefined || percentage===undefined || !close(value,referenceArea*(percentage/100)))return true;
      }
    }
  }
  return false;
}
