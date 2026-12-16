export interface ChartObservations {
  labels: string[];
  values: (number | null)[];
  unit: string;
}

/** One explicitly labelled observation series. A blank cell is different from zero. */
export function chartObservations(text?: string): ChartObservations | undefined {
  const lines = (text || '').normalize('NFC').split(/\r?\n/);
  let table: ChartObservations | undefined;
  for (let i = 0; i < lines.length; i++) {
    const delimiter = lines[i].includes('|') ? '|' : '\t';
    if (!lines[i].includes(delimiter)) continue;
    const cells = (line: string) => {
      let trimmed = line.trim();
      if (delimiter === '|' && trimmed.startsWith('|') && trimmed.endsWith('|')) trimmed = trimmed.slice(1, -1);
      return (delimiter === '\t' ? line : trimmed).split(delimiter).map(s => s.trim());
    };
    const header = cells(lines[i]).map(s => s.toLowerCase());
    const name = header.findIndex(s => ['mốc đo','mẫu đo','sample','measurement point'].includes(s));
    const value = header.findIndex(s => ['số đo','giá trị','reading','value'].includes(s));
    const unit = header.findIndex(s => ['đơn vị','unit'].includes(s));
    if (name < 0 || value < 0) continue;
    if (table || header.length !== (unit < 0 ? 2 : 3)) return;
    table = {labels: [], values: [], unit: ''};
    for (i++; i < lines.length && lines[i].includes(delimiter); i++) {
      const row = cells(lines[i]);
      if (row.every(s => /^:?-+:?$/.test(s))) continue;
      if (row.length !== header.length || !row[name] || table.labels.includes(row[name])) return;
      const raw = row[value];
      const missing = /^(?:thiếu|chưa đo|không có số đo|n\/a|—|–|)$/i.test(raw);
      if (!missing && !/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(raw)) return;
      const n = missing ? null : Number(raw.replace(',','.'));
      if (n !== null && !Number.isFinite(n)) return;
      if (unit >= 0 && table.labels.length && table.unit !== row[unit]) return;
      table.labels.push(row[name]);
      table.values.push(n);
      table.unit = row[unit] || '';
    }
    i--;
    if (table.labels.length < 2) return;
  }
  return table;
}

export function citedChartObservations(excerpt?: string, page?: string): ChartObservations | undefined {
  const selected = chartObservations(excerpt);
  if (!selected || !page) return selected;
  const original = chartObservations(page);
  // An excerpt selects its measurement points. Values and units come from the cited page.
  if (!original || !selected.labels.every(label => original.labels.includes(label))) return {...selected, labels: [], values: []};
  const labels = original.labels.filter(label => selected.labels.includes(label));
  return {labels, values: labels.map(label => original.values[original.labels.indexOf(label)]), unit: original.unit};
}

export function usesObservationChart(html: string): boolean {
  return /\bChartViz\s*\.\s*(?:bar|line|horizontalBar|stackedBar)\s*\(/.test(html);
}
