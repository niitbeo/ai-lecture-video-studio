/** A single labelled measurement table. Discard ambiguous tables and incomplete rows. */
export interface MetricChartTable {
  method: 'gauge' | 'radar' | 'funnel';
  unit: string;
  rows: {name: string; value: number; min?: number; max?: number}[];
}

export function metricChartTable(text?: string): MetricChartTable | undefined {
  const lines = (text || '').normalize('NFC').split(/\r?\n/);
  let result: MetricChartTable | undefined;
  for (let i = 0; i < lines.length; i++) {
    const separator = lines[i].includes('|') ? '|' : '\t';
    const split = (line: string) => line.trim().replace(/^\||\|$/g,'').split(separator).map(s=>s.trim());
    const headers = split(lines[i]).map(s=>s.toLowerCase());
    const column = (...aliases: string[]) => headers.findIndex(h=>aliases.includes(h));
    const value = column('giá trị','số lượng','value','amount');
    const identities = [
      {method:'gauge',index:column('chỉ số','chỉ tiêu','indicator','metric')},
      {method:'funnel',index:column('giai đoạn','stage')},
      {method:'radar',index:column('trục','tiêu chí','axis','criterion')},
    ] as const;
    const kinds = identities.filter(item=>item.index >= 0);
    if (value < 0 || !kinds.length) continue;
    if (result || kinds.length !== 1 || new Set(headers).size !== headers.length) return;
    const {method,index} = kinds[0];
    const min = column('tối thiểu','min'), max = column('tối đa','max'), unit = column('đơn vị','unit');
    if ((method === 'gauge' && min < 0) || (method !== 'funnel' && max < 0)) return;
    const number = (s?:string) => s && /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(s) ? Number(s.replace(',','.')) : NaN;
    result = {method,rows:[],unit:''};
    for (i++; i < lines.length && lines[i].includes(separator); i++) {
      const cells = split(lines[i]);
      if (cells.every(c=>/^:?-+:?$/.test(c))) continue;
      const amount = number(cells[value]), low = min >= 0 ? number(cells[min]) : 0;
      const high = max >= 0 ? number(cells[max]) : undefined;
      if (cells.length !== headers.length || !cells[index] || !Number.isFinite(amount) || !Number.isFinite(low) ||
          amount < low || (method === 'funnel' && amount < 0) ||
          (high !== undefined && (!Number.isFinite(high) || high <= low || amount > high))) return;
      const rowUnit = cells[unit] || '';
      if (result.rows.length && result.unit !== rowUnit) return;
      result.unit = rowUnit;
      result.rows.push({name:cells[index], value:amount, ...(method === 'funnel' ? {} : {min:low,max:high})});
    }
    i--;
    if (!result.rows.length || (method === 'gauge' && result.rows.length !== 1) || (method === 'radar' && result.rows.length < 3)) return;
  }
  return result;
}

export function metricRescueOptions(engine: string, table?: MetricChartTable) {
  if (!table) return;
  const {method,rows,unit} = table;
  if (engine === 'MetaphorViz.gaugeMeter' && method === 'gauge' && rows[0].min === 0 && rows[0].max === 100 && unit === '%')
    return {endValue:rows[0].value, title:rows[0].name, statusText:rows[0].value+'%'};
  if (engine !== 'EChartsViz.' + method) return;
  if (method === 'gauge') return {...rows[0],title:rows[0].name,unit};
  if (method === 'funnel') return {stages:rows,unit};
  return {axes:rows,unit};
}

/** The excerpt selects rows. Only values and units from the cited page establish the answer. */
export function scopedMetricChart(excerpt?: string, page?: string): MetricChartTable | undefined {
  const selected = metricChartTable(excerpt);
  if (!page) return selected;
  const blocks = page.normalize('NFC').split(/\r?\n/);
  const tables: MetricChartTable[] = [];
  for (let start = 0; start < blocks.length; start++) {
    if (!/[|\t]/.test(blocks[start])) continue;
    let end = start + 1;
    while (end < blocks.length && /[|\t]/.test(blocks[end])) end++;
    const table = metricChartTable(blocks.slice(start,end).join('\n'));
    if (table) tables.push(table);
    start = end - 1;
  }
  if (!selected) {
    const words = excerpt?.normalize('NFC').toLowerCase();
    const matches = tables.filter(t=>words && t.rows.every(row=>words.includes(row.name.toLowerCase())));
    return matches.length === 1 ? matches[0] : undefined;
  }
  const names = new Set(selected.rows.map(row=>row.name.toLowerCase()));
  const candidates = tables.filter(t=>t.method === selected.method && [...names].every(name=>t.rows.some(row=>row.name.toLowerCase() === name)));
  // The excerpt explicitly claims tabular evidence. An absent or ambiguous citation must fail comparison.
  if (candidates.length !== 1) return {...selected,rows:[]};
  const source = candidates[0];
  return {...source,rows:source.rows.filter(row=>names.has(row.name.toLowerCase()))};
}
