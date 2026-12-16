/** Named trading sessions and prices, in open/high/low/close order. */
export interface SourceCandle {
  session: string;
  prices: number[];
}

function price(field: string): number | undefined {
  const value = field.trim().replace('−','-');
  if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(value)) return;
  const n = Number(value.replace(',','.'));
  return Number.isFinite(n) ? n : undefined;
}

function sessionId(label: string): string {
  return label.trim().toLowerCase().replace(/^(?:phiên|session)\s+/,'').trim();
}

/** Only consume tables with explicit columns, or prose that states the complete column order. */
export function sourceCandles(text?: string): SourceCandle[] | undefined {
  if (!text) return;
  const lines = text.normalize('NFC').split(/\r?\n/);
  const columns = [
    ['phiên','session','ngày','date'],['o','open','mở','mở cửa'],['h','high','cao','cao nhất'],
    ['l','low','thấp','thấp nhất'],['c','close','đóng','đóng cửa'],
  ];
  const tables: SourceCandle[][] = [];
  for (let i=0;i<lines.length;i++) {
    const delimiter = lines[i].includes('|') ? '|' : lines[i].includes('\t') ? '\t' : undefined;
    if (!delimiter) continue;
    const fields = (line:string) => line.trim().replace(/^\||\|$/g,'').split(delimiter).map(s=>s.trim());
    const headers = fields(lines[i]).map(s=>s.toLowerCase());
    const indexes = columns.map(aliases=>headers.findIndex(h=>aliases.includes(h)));
    if (indexes.includes(-1)) continue;
    const rows: SourceCandle[] = [];
    for (i++; i<lines.length && lines[i].includes(delimiter); i++) {
      const cells = fields(lines[i]);
      if (cells.every(c=>/^:?-+:?$/.test(c))) continue;
      if (cells.length !== headers.length) return;
      const session = sessionId(cells[indexes[0]]);
      const prices = indexes.slice(1).map(col=>price(cells[col]));
      if (!session || prices.some(n=>n===undefined)) return;
      rows.push({session, prices:prices as number[]});
    }
    if (rows.length) tables.push(rows);
    i--;
  }
  if (tables.length > 1) return;
  let rows = tables[0];
  if (!rows) {
    const header = /(?:theo thứ tự\s+)?mở(?: cửa)?,\s*cao(?: nhất)?,\s*thấp(?: nhất)?,\s*đóng(?: cửa)?\s*:/gi;
    const headings = Array.from(text.matchAll(header));
    if (headings.length !== 1) return;
    const tail = text.slice(headings[0].index! + headings[0][0].length).trim();
    rows = [];
    // A comma followed by whitespace separates fields. A decimal comma stays inside a price.
    const row = /(?:phiên|session)\s+([\p{L}\d_-]+)\s*(?:là|:)\s*([+−-]?\d+(?:[.,]\d+)?),\s+([+−-]?\d+(?:[.,]\d+)?),\s+([+−-]?\d+(?:[.,]\d+)?),\s+([+−-]?\d+(?:[.,]\d+)?)(?=\s*(?:[.;]|$))/iyu;
    let offset = 0;
    while (offset < tail.length) {
      row.lastIndex = offset;
      const m = row.exec(tail);
      if (!m) {
        if (/^(?:phiên|session)\s/iu.test(tail.slice(offset))) return;
        break;
      }
      const prices = m.slice(2).map(price);
      if (prices.some(n=>n===undefined)) return;
      rows.push({session:sessionId(m[1]),prices:prices as number[]});
      offset = row.lastIndex + (/^[.;]?\s*/.exec(tail.slice(row.lastIndex))![0].length);
    }
  }
  if (rows.length && new Set(rows.map(r=>r.session)).size === rows.length) return rows;
}

/** Assign external source values only when the excerpt identifies an unambiguous set of sessions. */
export function scopedSourceCandles(excerpt?: string, page?: string): SourceCandle[] | undefined {
  const selected = sourceCandles(excerpt);
  if (!selected || !page) return selected;
  const all = sourceCandles(page);
  if (!all) return;
  const ids = new Set(selected.map(r=>r.session));
  // Missing requested sessions must also fail the row comparison.
  return all.filter(r=>ids.has(r.session));
}

export interface CandleExpectation {
  rows?: SourceCandle[];
  maPeriod?: number;
}

function statedMaPeriod(text: string): number | undefined {
  const words = ['một','hai','ba','bốn','năm','sáu','bảy','tám','chín','mười'];
  const periods = new Set<number>();
  const patterns = [
    /\b(?:SMA|MA)\s*\(\s*(\d+)\s*\)/gi,
    /(?:trung bình động(?: đơn giản)?\s+)(\d+|một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười)\s+(?:phiên|kỳ|giá đóng cửa)/gi,
    /\b(\d+)[- ]period\s+(?:SMA\b|simple moving average)/gi,
  ];
  for (const pattern of patterns) for (const match of text.matchAll(pattern)) {
    const n = Number(match[1]) || words.indexOf(match[1].toLowerCase())+1;
    if (Number.isSafeInteger(n) && n > 0) periods.add(n);
  }
  return periods.size===1 ? [...periods][0] : undefined;
}

export function candleExpectation(excerpt?: string, page?: string): CandleExpectation | undefined {
  const rows = scopedSourceCandles(excerpt,page);
  const maPeriod = statedMaPeriod(excerpt || '');
  const period = maPeriod && page ? statedMaPeriod(page) : maPeriod;
  return rows || period ? {rows, maPeriod:period} : undefined;
}
