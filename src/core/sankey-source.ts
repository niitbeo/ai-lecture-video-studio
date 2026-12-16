export interface SankeyRow { from: string; to: string; value: number; unit?: string }

/** Recognise one explicit transfer table; unrelated prose or an ambiguous table cannot establish amounts. */
function transferTable(text?: string): SankeyRow[] | undefined {
  const lines = (text || '').normalize('NFC').split(/\r?\n/);
  let result: SankeyRow[] | undefined;
  for (let i=0; i<lines.length; i++) {
    const delimiter = lines[i].includes('|') ? '|' : lines[i].includes('\t') ? '\t' : undefined;
    if (!delimiter) continue;
    const fields = (line:string) => line.trim().replace(/^\||\|$/g,'').split(delimiter).map(s=>s.trim());
    const headers = fields(lines[i]).map(s=>s.toLowerCase());
    const from = headers.findIndex(s=>['nguồn','từ','from','source'].includes(s));
    const to = headers.findIndex(s=>['đích','đến','nơi nhận','destination','target','to'].includes(s));
    const value = headers.findIndex(s=>['giá trị','số lượng','value','amount','weight'].includes(s));
    const unit = headers.findIndex(s=>['đơn vị','unit'].includes(s));
    if (Math.min(from,to,value)<0) continue;
    if (result) return;
    result = [];
    for (i++; i<lines.length && lines[i].includes(delimiter); i++) {
      const cells = fields(lines[i]);
      if (cells.every(cell=>/^:?-+:?$/.test(cell))) continue;
      if (cells.length !== headers.length || !cells[from] || !cells[to]) return;
      if (!/^[+]?\d+(?:[.,]\d+)?(?:e[+-]?\d+)?$/i.test(cells[value])) return;
      const amount = Number(cells[value].replace(',','.'));
      if (!Number.isFinite(amount)) return;
      result.push({from:cells[from],to:cells[to],value:amount,unit:cells[unit] || undefined});
    }
    i--;
  }
  return result?.length ? result : undefined;
}

export function sankeySource(excerpt?:string, page?:string): SankeyRow[] | undefined {
  const selected = transferTable(excerpt);
  if (!selected || !page) return selected;
  const rows = transferTable(page);
  if (!rows) return;
  const key = (row:SankeyRow) => JSON.stringify([row.from.toLowerCase(),row.to.toLowerCase()]);
  const pairs = new Set(selected.map(key));
  return rows.filter(row=>pairs.has(key(row)));
}
