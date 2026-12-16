export interface EvmTable {
  unit: string;
  periods: string[];
  pv: Array<number|null>;
  ac: Array<number|null>;
  ev: Array<number|null>;
}

/** A single, explicitly labelled table. Missing observations stay missing. */
export function sourceEvmTable(text?: string): EvmTable | undefined {
  const lines = (text ?? '').normalize('NFC').split(/\r?\n/);
  let table: EvmTable | undefined;
  for (let i=0; i<lines.length; i++) {
    const separator = lines[i].includes('|') ? '|' : '\t';
    const fields = (line:string) => line.trim().replace(/^\||\|$/g,'').split(separator).map(s=>s.trim());
    const headers = fields(lines[i]).map(s=>s.toLowerCase());
    const period = headers.findIndex(h=>['kỳ','kì','period','tháng','month'].includes(h));
    const series = ['pv','ac','ev'] as const;
    if (period<0 || !series.every(k=>headers.includes(k))) continue;
    if (table || new Set(headers).size!==headers.length) return;
    const unit = headers.findIndex(h=>h==='đơn vị' || h==='unit');
    table = {periods:[],pv:[],ac:[],ev:[],unit:''};
    while (i+1<lines.length && lines[i+1].includes(separator)) {
      const row = fields(lines[++i]);
      if (row.every(c=>/^:?-+:?$/.test(c))) continue;
      if (row.length!==headers.length || !row[period] || table.periods.includes(row[period])) return;
      const rowUnit = row[unit] ?? '';
      if (table.periods.length && table.unit!==rowUnit) return;
      table.unit=rowUnit; table.periods.push(row[period]);
      for (const key of series) {
        const raw = row[headers.indexOf(key)];
        if (/^(?:|—|–|-|n\/a|chưa có)$/i.test(raw)) {table[key].push(null); continue;}
        if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(raw)) return;
        const number=Number(raw.replace(',','.'));
        if (!Number.isFinite(number)) return;
        table[key].push(number);
      }
    }
    if (!table.periods.length) return;
  }
  return table;
}

/** Check explicit scalar answers. A general statement may describe any documented period. */
export function evmClaimIssues(text: string, table?: EvmTable): string[] {
  if (!table) return [];
  const issues = new Set<string>();
  const scalar = /\b(CPI|SPI)\s*(?:\(\s*([^()\n]{1,40})\s*\))?\s*(?:=|bằng\s+|là\s+)\s*([+-]?\d+(?:[.,]\d+)?)(?![\d.,]\d|\d)(\s*%)?(?!\s*[/*÷×+^]|\s*[-−]\s*\d)/giu;
  for (const match of text.matchAll(scalar)) {
    const name=match[1].toUpperCase();
    const qualifier=(match[2] ?? '').trim().toLowerCase();
    const periodName=qualifier.replace(/^(?:kỳ|kì|period)\s+/,'');
    const restrictPeriod = table.periods.some(p=>p.toLowerCase()===qualifier || p.toLowerCase()===periodName) ||
      /^(?:kỳ|kì|period|tháng)\s|^(?:[ktq]\d+|\d{4}[-/])/i.test(qualifier);
    const token=match[3].replace(',','.');
    const answer=Number(token);
    const places=token.split('.')[1]?.length ?? 0;
    const denominators=name==='CPI'?table.ac:table.pv;
    const valid=table.ev.some((value,i)=>{
      const period=table.periods[i].toLowerCase();
      if (restrictPeriod && qualifier!==period && periodName!==period) return false;
      const denom=denominators[i];
      if(value===null || denom===null || denom===0) return false;
      const ratio=value/denom*(match[4]?100:1);
      // Whole-number claims are exact. Decimal answers may be rounded at their stated precision.
      return Math.abs(answer-ratio)<1e-12 || (places>0 && Number(ratio.toFixed(Math.min(places,100)))===answer);
    });
    if(!valid) issues.add('Chỉ số '+name+(qualifier?' ('+match[2]+')':'')+' bằng '+match[3]+' không khớp EV và mẫu số cùng kỳ trong bảng nguồn.');
  }
  return [...issues];
}
