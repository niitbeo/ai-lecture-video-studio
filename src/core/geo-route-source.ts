export const GEO_MOUNT = /\bGeoViz\s*\.\s*mount\s*\(/;
// A cited coordinate table can also support a plain table lesson. Require a
// map only when the scene actually requests a route or already mounts one.
export function usesGeographicRoute(topic:string, html:string):boolean {
  return GEO_MOUNT.test(html) || /bản đồ (?:hành trình|tuyến|lộ trình)|(?:hành trình|tuyến đường|lộ trình) trên bản đồ|(?:route|itinerary) map|map (?:the |this )?(?:route|itinerary)/iu.test(topic);
}
type Stop = {label:string; lat:number; lon:number};
export type RouteTable = {stops:Stop[]; error?:string};

function columns(line:string) {
  return line.trim().replace(/^\||\|$/g,'').split('|').map(s=>s.trim());
}

function readRouteTable(text:string):RouteTable|undefined {
  const lines=text.split(/\r?\n/);
  for (const [i,line] of lines.entries()) {
    const header=columns(line).map(s=>s.toLowerCase());
    const label=header.findIndex(s=>/^(điểm dừng|điểm|địa điểm|stop|location)$/.test(s));
    const lat=header.findIndex(s=>/^(vĩ độ|lat|latitude)$/.test(s));
    const lon=header.findIndex(s=>/^(kinh độ|lon|lng|longitude)$/.test(s));
    if (label<0 || lat<0 || lon<0) continue;
    const stops:Stop[]=[];
    for(const row of lines.slice(i+1)) {
      if(!row.includes('|'))break;
      const cells=columns(row);
      if(cells.every(v=>/^:?-{2,}:?$/.test(v)))continue;
      const decimal=(v:string|undefined)=>v && /^[+-]?\d+(?:[.,]\d+)?$/.test(v)?Number(v.replace(',','.')):NaN;
      const a=decimal(cells[lat]), b=decimal(cells[lon]);
      if(!cells[label] || !Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a)>90 || Math.abs(b)>180) {
        return {stops:[],error:'Bảng tuyến trong học liệu thiếu địa điểm hoặc có tọa độ không hợp lệ.'};
      }
      stops.push({label:cells[label],lat:a,lon:b});
    }
    if (stops.length) return {stops};
  }
}

export function citedRouteTable(excerpt?:string,page?:string):RouteTable|undefined {
  if (excerpt && (!page || page.includes(excerpt))) {
    const table=readRouteTable(excerpt);
    if(table)return table;
  }
  return page ? readRouteTable(page) : undefined;
}
