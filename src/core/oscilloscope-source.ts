export interface ScopeSignal {
  name:string;
  shape:'sin'|'cos'|'pwm';
  hz:number;
  amplitude:number;
  offset:number;
  degrees:number;
  duty?:number;
}
export interface ScopeTable { signals:ScopeSignal[]; seconds?:number; issue?:string }

/** A time-domain voltage table. Frequency and amplitude columns must explicitly carry units. */
export function oscilloscopeSource(text?:string):ScopeTable|undefined {
  const lines=(text??'').normalize('NFC').split(/\r?\n/);
  const bad=(issue:string):ScopeTable=>({signals:[],issue});
  const parse=(s?:string)=>s && /^[+-]?\d+(?:[.,]\d+)?$/.test(s)?Number(s.replace(',','.')):NaN;
  let table:ScopeTable|undefined;
  for(let i=0;i<lines.length;i++){
    const separator=lines[i].includes('|')?'|':'\t';
    const framed=separator==='|' && lines[i].trimStart().startsWith('|');
    const cells=(s:string)=>(framed?s.trim().replace(/^\||\|$/g,''):s).split(separator).map(s=>s.trim());
    const headers=cells(lines[i]).map(s=>s.toLowerCase());
    const name=headers.findIndex(h=>/^(kênh|channel)$/.test(h));
    const shape=headers.findIndex(h=>/^(dạng|dạng sóng|waveform)$/.test(h));
    const freq=headers.findIndex(h=>/^(tần số|frequency)\s*\((k?hz)\)$/.test(h));
    const amp=headers.findIndex(h=>/^(biên độ|amplitude)\s*\((m?v)\)$/.test(h));
    if([name,shape,freq,amp].some(i=>i<0))continue;
    if(table || new Set(headers).size!==headers.length)return bad('Có nhiều bảng hoặc cột tín hiệu trùng nhau trong nguồn.');
    const offset=headers.findIndex(h=>/^(độ lệch|offset)\s*\((m?v)\)$/.test(h));
    const phase=headers.findIndex(h=>/^(pha|phase)\s*\((°|độ|deg)\)$/.test(h));
    const duty=headers.findIndex(h=>/^(duty|hệ số lấp đầy|d)\s*\(%\)$/.test(h));
    if(headers.some(h=>/^(offset|độ lệch)\b/.test(h)) && offset<0 || headers.some(h=>/^(pha|phase)\b/.test(h)) && phase<0)
      return bad('Đơn vị độ lệch hoặc pha chưa được hỗ trợ trong bảng tín hiệu.');
    const signals:ScopeSignal[]=[];
    while(i+1<lines.length && lines[i+1].includes(separator)){
      const c=cells(lines[++i]);if(c.every(s=>/^:?-+:?$/.test(s)))continue;
      const kind=c[shape]?.toLowerCase();
      if(!['sin','sine','cos','cosine','pwm'].includes(kind))return bad('Dạng sóng của bảng chưa được kiểm chứng.');
      const signal:ScopeSignal={name:c[name],shape:kind==='pwm'?'pwm':kind.startsWith('cos')?'cos':'sin',
        hz:parse(c[freq])*(headers[freq].includes('khz')?1000:1),amplitude:parse(c[amp])*(headers[amp].includes('mv')?.001:1),
        offset:offset<0?0:parse(c[offset])*(headers[offset].includes('mv')?.001:1),degrees:phase<0?0:parse(c[phase])};
      if(kind==='pwm')signal.duty=parse(c[duty]);
      if(c.length!==headers.length || !signal.name || signals.some(s=>s.name===signal.name) ||
          ![signal.hz,signal.amplitude,signal.degrees,signal.offset,signal.duty??0].every(Number.isFinite) ||
          signal.hz<0 || signal.amplitude<0 || (signal.duty!==undefined && (signal.duty<0 || signal.duty>100)))
        return bad('Bảng máy hiện sóng có kênh trùng, thiếu hoặc sai thông số.');
      signals.push(signal);
    }
    if(!signals.length)return bad('Bảng máy hiện sóng chưa có kênh.');
    table={signals};
  }
  const span=text?.match(/(?:cửa sổ thời gian|time window)\s*[:=]\s*([+-]?\d+(?:[.,]\d+)?)\s*(ms|s|giây)(?![\p{L}])/iu);
  if(table && span){table.seconds=parse(span[1])*(span[2]==='ms'?.001:1);if(!(table.seconds>0))return bad('Cửa sổ thời gian phải dương.');}
  return table;
}

/** Check an absolute duty claim when the source identifies exactly one PWM signal. */
export function oscilloscopeClaimIssues(text:string,table?:ScopeTable):string[] {
  if(!table || table.issue)return [];
  const pwm=table.signals.filter(s=>s.shape==='pwm');
  if(pwm.length!==1)return [];
  const duty=pwm[0].duty;
  const claims=/(?:\bDuty(?:\s+cycle)?|hệ số lấp đầy|\bD\s*(?==))\s*(?:=|:|là|bằng)?\s*(\d+(?:[.,]\d+)?)\s*%/giu;
  for(const match of text.matchAll(claims)){
    // A proposed setting, offset or worked counterexample is not the source's operating point.
    const prior=text.slice(0,match.index).split(/[.!?;\n]/).pop()??'';
    if(/(?:nếu|giả sử|thử|điều chỉnh|tăng|giảm|ví dụ sai|không phải|instead|if)\s+[^.!?;]{0,60}$/iu.test(prior+' '))continue;
    if(Math.abs(Number(match[1].replace(',','.'))-duty!)>1e-8)
      return ['Hệ số lấp đầy ghi '+match[1]+'% khác '+duty+'% của kênh '+pwm[0].name+' trong bảng tín hiệu.'];
  }
  return [];
}
