/** Vocabulary shared by the candidate selector and subject check. SPI by itself is also a project metric. */
export const DIGITAL_TIMING_TOPIC = /giản đồ (?:xung|thời gian)|xung số|xung (?:clock|đồng hồ)|tín hiệu (?:logic|số)|timing diagram|digital timing|\b(?:wavejson|wavedrom|i2c|uart)\b|flip[- ]flop|clock.{0,32}data|(?:bus|giao tiếp|giao thức|truyền|xung)\s+spi\b|\bspi\s+(?:bus|clock|mode|timing)/i;

export interface TimingLane {
  name: string;
  wave: string;
  data: string[];
  period: number;
}
export type TimingReference = {lanes: TimingLane[]} | {invalid: true};

function parseExample(block: string): TimingReference {
  try {
    const value = JSON.parse(block);
    const lanes = value?.signals ?? value?.signal;
    if (!Array.isArray(lanes) || !lanes.length) return {invalid:true};
    const result: TimingLane[] = [];
    for (const [index,lane] of lanes.entries()) {
      if (!lane || typeof lane.wave !== 'string' || !/^[01xzZpPnN=2-9][01xzZpPnN=2-9.]*$/.test(lane.wave)) return {invalid:true};
      const labels = typeof lane.data === 'string' ? lane.data.trim().split(/\s+/).filter(Boolean) : lane.data ?? [];
      const period = lane.period ?? 1;
      if (!Number.isFinite(period) || period <= 0 || (lane.phase ?? 0) !== 0 || !Array.isArray(labels) ||
        labels.length > (lane.wave.match(/[=2-9]/g) || []).length ||
        labels.some(v=>v != null && !['string','number','boolean'].includes(typeof v))) return {invalid:true};
      result.push({name:String(lane.name || 'SIG'+index),wave:lane.wave,period,data:labels.map(v=>String(v ?? ''))});
    }
    return {lanes:result};
  } catch { return {invalid:true}; }
}

function tabulatedSignals(text: string): TimingReference[] {
  const rows=text.normalize('NFC').split(/\r?\n/);
  const tables:TimingReference[]=[];
  for(let i=0;i<rows.length;i++) {
    const sep=rows[i].includes('|')?'|':'\t';
    const cells=(row:string)=>row.trim().replace(/^\||\|$/g,'').split(sep).map(s=>s.trim());
    const headers=cells(rows[i]).map(h=>h.toLowerCase());
    if(!/^(tín hiệu|kênh|signal|channel)$/.test(headers[0]))continue;
    const typed=/^(loại|type)$/.test(headers[1]);
    const start=typed?2:1;
    if(!/^t0$/i.test(headers[start] ?? ''))continue;
    let valid=headers.slice(start).every((h,t)=>h==='t'+t);
    const lanes:TimingLane[]=[];
    while(i+1<rows.length && rows[i+1].includes(sep)){
      const c=cells(rows[++i]);
      if(c.every(v=>/^:?-+:?$/.test(v)))continue;
      const name=c[0], kind=typed?c[1].toLowerCase():'logic';
      const bus=kind==='bus', values=c.slice(start);
      valid &&= c.length===headers.length && Boolean(name) && !lanes.some(l=>l.name===name) &&
        (bus || ['logic','logic số','clock','đồng hồ'].includes(kind));
      // Every bus cell is a separate observation. A blank cell is missing data.
      if(bus)valid &&= values.every(Boolean);
      else valid &&= values.every(v=>/^[01xXzZpPnN]$/.test(v));
      lanes.push({name,wave:bus?'='.repeat(values.length):values.join('').replace(/[XZ]/g,s=>s.toLowerCase()),period:1,data:bus?values:[]});
    }
    tables.push(valid && lanes.length ? {lanes} : {invalid:true});
  }
  return tables;
}

function examples(text=''): TimingReference[] {
  const blocks=[...text.matchAll(/^[ \t]*```wavejson[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*```[ \t]*(?=\r?\n|$)/gim)];
  return [...blocks.map(match=>parseExample(match[1])),...tabulatedSignals(text)];
}

export const SHOW_TIMING_DIAGRAM = /giản đồ (?:xung|thời gian)|timing diagram/i;

/** Explicit signal recordings only. A citation can select a lane set but cannot overwrite its samples. */
export function citedTimingReference(excerpt?: string, page?: string): TimingReference | undefined {
  const selected = examples(excerpt);
  if (!page) return selected.length > 1 ? {invalid:true} : selected[0];
  let original = examples(page);
  if (selected.length > 1) return {invalid:true};
  if (selected.length === 1) {
    const item = selected[0];
    if ('invalid' in item) return item;
    const names = item.lanes.map(lane=>lane.name);
    original = original.filter(ref=>'lanes' in ref && JSON.stringify(ref.lanes.map(l=>l.name)) === JSON.stringify(names));
    if (!original.length) return {invalid:true};
  }
  return original.length > 1 ? {invalid:true} : original[0];
}

export function sourceTimingScene(ref: TimingReference | undefined, title:string):string | undefined {
  if (!ref || 'invalid' in ref) return;
  const heading=title.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const options=JSON.stringify({signals:ref.lanes}).replaceAll('<','\\u003c');
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8">
  <style>#timing-wave{width:100%;height:56vh}</style></head><body>
  <main class="h5-stage"><header class="h5-hdr"><h1 class="h5-title">${heading}</h1></header>
  <div class="h5-body"><div id="timing-wave"></div></div></main>
  <script>const timing=WaveViz.timing("#timing-wave",${options});window.__seek=p=>timing.setProgress(p);window.__seek(0);</script></body></html>`;
}
