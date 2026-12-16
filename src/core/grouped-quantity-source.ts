export type GroupedQuantity =
  | {method:'isotypeGrid'; groups:{label:string; count:number|null; unit:string}[]}
  | {method:'agentSim'; groups:{label:string; startPct:number; endPct:number}[]};

export function groupedQuantitySource(text = ''): GroupedQuantity | undefined {
  const lines = text.normalize('NFC').split(/\r?\n/);
  let table: GroupedQuantity | undefined;
  const number = (v:string) => /^[+]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(v)
    ? Number(v.replace(',','.')) : NaN;
  for (let i=0;i<lines.length;i++) {
    const sep = lines[i].includes('|') ? '|' : '\t';
    if (!lines[i].includes(sep)) continue;
    const cells = (line:string) => (sep==='|' ? line.trim().replace(/^\||\|$/g,'') : line).split(sep).map(s=>s.trim());
    const header = cells(lines[i]).map(s=>s.toLowerCase());
    const col = (...names:string[]) => header.findIndex(s=>names.includes(s));
    const name = col('nhóm','group','category'), count = col('số lượng','count','quantity');
    const start = col('đầu kỳ (%)','ban đầu (%)','start (%)'), end = col('cuối kỳ (%)','kết thúc (%)','end (%)');
    const unit = col('đơn vị','unit');
    if (name<0 || (count<0 && (start<0 || end<0))) continue;
    if (table || new Set(header).size!==header.length || (count>=0 && (start>=0 || end>=0))) return;
    table = count>=0 ? {method:'isotypeGrid',groups:[]} : {method:'agentSim',groups:[]};
    for(i++;i<lines.length && lines[i].includes(sep);i++){
      const row = cells(lines[i]);
      if(row.every(c=>/^:?-+:?$/.test(c))) continue;
      if(row.length!==header.length || !row[name]) return;
      const label = row[name];
      if(table.method==='agentSim'){
        const startPct=number(row[start].replace(/%$/,'').trim()), endPct=number(row[end].replace(/%$/,'').trim());
        if (![startPct,endPct].every(v=>Number.isFinite(v) && v>=0 && v<=100)) return;
        table.groups.push({label,startPct,endPct});
      }else{
        const value = /^(?:—|–|n\/a|chưa có số liệu|)$/i.test(row[count]) ? null : number(row[count]);
        if(value!==null && !Number.isFinite(value)) return;
        table.groups.push({label,count:value,unit:row[unit] || ''});
      }
    }
    i--;
    if(!table.groups.length) return;
    if(table.method==='agentSim') {
      const groups=table.groups;
      if(groups.length>4 || (['startPct','endPct'] as const).some(k=>
        Math.abs(groups.reduce((sum,r)=>sum+r[k],0)-100)>1e-8)) return;
    }
  }
  return table;
}

export function groupEngineForScene(topic:string, html:string, table?:GroupedQuantity) {
  if (!table) return;
  const call = 'SimViz.' + table.method;
  const asked = table.method==='isotypeGrid' ? /isotype|lưới (?:đếm|biểu tượng)|đếm (?:trực quan|bằng biểu tượng)/i
    : /agent.?sim|(?:mô phỏng|phân bố) tác tử|chuyển dịch (?:tỷ lệ|phân bố)/i;
  if (html.includes(call) || asked.test(topic)) return call;
}
