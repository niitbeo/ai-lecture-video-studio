import { computeTourCosting, type TourCostItemInput } from './domain-validators';

export interface TourCostReference {
  pax: number;
  foc: number;
  markup: number;
  unit: string;
  items: TourCostItemInput[];
}

export const TOUR_COST_CALL = /\bHospitalityViz\s*\.\s*tourCosting\s*\(/;

function readTourTable(text: string): TourCostReference | undefined {
  const lines = text.normalize('NFC').split(/\r?\n/).map(line => line.trim());
  const cells = (line: string) => line.replace(/^\||\|$/g, '').split(/[|\t]/).map(s => s.trim());
  const tables = lines.flatMap((line, i) =>
    /^(hạng mục|khoản chi)\|(cách tính|loại chi phí)\|(số tiền|chi phí)$/i.test(cells(line).join('|')) ? [i] : []);
  if (tables.length !== 1) return;
  const field = (pattern: RegExp) => {
    const matches = lines.flatMap(line => line.match(pattern)?.slice(1) ?? []);
    return matches.length === 1 ? matches[0] : undefined;
  };
  const pax = Number(field(/^Khách trả tiền\s*:\s*(\d+)$/i));
  const foc = Number(field(/^Khách miễn phí\s*:\s*(\d+)$/i));
  const markup = Number(field(/^(?:Tỷ lệ )?Cộng trên giá vốn\s*:\s*(\d+(?:[.,]\d+)?)\s*%$/i)?.replace(',', '.'));
  const unit = field(/^Đơn vị\s*:\s*(VND|đồng|đ|₫)$/i);
  if (!Number.isSafeInteger(pax) || pax <= 0 || !Number.isSafeInteger(foc) || !Number.isFinite(markup) || !unit) return;
  const items: TourCostItemInput[] = [];
  for (const line of lines.slice(tables[0] + 1)) {
    if (!/[|\t]/.test(line)) break;
    const row = cells(line);
    if (row.every(c => /^:?-+:?$/.test(c))) continue;
    if (row.length !== 3 || !row[0] || !/^\d+$/.test(row[2])) return;
    const mode = /^(cố định|theo đoàn|fixed)$/i.test(row[1]) ? 'fixed'
      : /^(theo khách|mỗi khách|biến đổi|per-pax)$/i.test(row[1]) ? 'per-pax' : undefined;
    const cost = Number(row[2]);
    if (!mode || !Number.isSafeInteger(cost)) return;
    items.push({name:row[0], mode, cost});
  }
  if (!items.length) return;
  return {pax, foc, markup, unit, items};
}

export function tourCostForScene(topic: string, excerpt?: string, html = '', page?: string): TourCostReference | undefined {
  if (!TOUR_COST_CALL.test(html) && !/giá tour|chi phí tour|chiết tính tour|tour costing/i.test(topic)) return;
  if (!page) return readTourTable(excerpt || '');
  // A complete verbatim excerpt can select one table in a longer chapter.
  const selected = excerpt?.trim();
  if (selected && page.includes(selected)) {
    const table = readTourTable(selected);
    if (table) return table;
  }
  return readTourTable(page);
}

export function tourCostDisplay(source: TourCostReference) {
  const {pax, foc, markup, unit, items} = source;
  const metrics = computeTourCosting(pax, foc, markup, items);
  const fmt = new Intl.NumberFormat('vi-VN', {maximumFractionDigits:6});
  const money = (n: number) => fmt.format(n) + ' ' + unit;
  const total = items.reduce((sum, row) => sum + row.cost * (row.mode === 'fixed' ? 1 : pax + foc), 0);
  return {
    facts: pax+' khách trả tiền · '+foc+' khách miễn phí · Cộng '+fmt.format(markup)+'% trên giá vốn',
    rows: items.map(row => [row.name, money(row.cost)+(row.mode === 'fixed' ? '/đoàn' : '/người đi')]),
    results: [
      ['Chi phí đoàn',money(total)], ['Giá vốn / khách trả tiền',money(metrics.netPerPax)],
      ['Giá bán / khách trả tiền',money(metrics.grossPerPax)], ['Lãi đoàn',money(metrics.totalProfit)],
      ['Hòa vốn tại giá bán này',metrics.breakEvenPax === null ? 'Không đạt' : metrics.breakEvenPax+' khách trả tiền'],
    ],
  };
}
