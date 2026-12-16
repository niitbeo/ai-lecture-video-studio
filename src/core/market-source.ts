export const MARKET_CALL = /\bFinanceViz\s*\.\s*(?:supplyDemand|marketEquilibrium)\s*\(/;
export const MARKET_TOPIC = /cung\s*(?:và|[-–—])?\s*cầu|cân bằng thị trường|giá (?:trần|sàn)/iu;
type MarketRow = {price:number; demand:number; supply:number};
export type MarketSource = {
  schedule:MarketRow[]; priceCeiling?:number; priceFloor?:number; xLabel?:string; yLabel?:string;
} | {invalid:true};

const cells=(line:string)=>line.trim().replace(/^\||\|$/g,'').split('|').map(cell=>cell.trim());
const numeric=/^\d+(?:[.,]\d+)?$/u;

/** Only interpolate between stated observations when the source author specifies that model. */
export function marketSource(text?:string):MarketSource|undefined {
  if(!text || !/nội suy tuyến tính/iu.test(text))return;
  const lines=text.split(/\r?\n/u);
  const headers=lines.map((line,index)=>({fields:cells(line),index})).filter(({fields})=>
    fields.length===3 && fields.some(x=>/^(?:giá|P)$/iu.test(x)) && fields.some(x=>/^(?:lượng cầu|Qd)$/iu.test(x)) && fields.some(x=>/^(?:lượng cung|Qs)$/iu.test(x)));
  if(!headers.length)return;
  if(headers.length!==1 || /(?:không|cấm)\s+(?:(?:dùng|được|áp dụng|sử dụng)\s+)*nội suy tuyến tính/iu.test(text))return {invalid:true};
  const {fields,index}=headers[0];
  const keys=fields.map(s=>/^(giá|p)$/iu.test(s)?'price':/^(lượng cầu|qd)$/iu.test(s)?'demand':'supply');
  const schedule:MarketRow[]=[];
  for(const line of lines.slice(index+1)){
    if(!line.includes('|'))break;
    const values=cells(line);
    if(!schedule.length && values.every(c=>/^:?-+:?$/.test(c)))continue;
    if(values.length!==3 || values.some(c=>!numeric.test(c)))return {invalid:true};
    const row={price:0,demand:0,supply:0};
    keys.forEach((key,i)=>{row[key]=Number(values[i].replace(',','.'));});
    schedule.push(row);
  }
  if(schedule.length<2)return {invalid:true};
  const result:Exclude<MarketSource,{invalid:true}>={schedule};
  const policies=lines.filter(l=>/^\s*Giá (?:trần|sàn)\s*[:=]/iu.test(l));
  if(policies.length>1)return {invalid:true};
  if(policies.length){
    const match=/^\s*Giá (trần|sàn)\s*[:=]\s*(\d+(?:[.,]\d+)?)\s*\.?\s*$/iu.exec(policies[0]);
    if(!match)return {invalid:true};
    result[match[1].toLowerCase()==='trần'?'priceCeiling':'priceFloor']=Number(match[2].replace(',','.'));
  }
  const unit=(label:string)=>new RegExp('^\\s*Đơn vị '+label+'\\s*:\\s*(.+)$','imu').exec(text)?.[1].trim();
  const pu=unit('giá'),qu=unit('lượng');
  if(pu)result.yLabel='Giá ('+pu+')';
  if(qu)result.xLabel='Lượng ('+qu+')';
  return result;
}

export function citedMarket(excerpt?:string,page?:string) {
  if(excerpt && (!page || page.includes(excerpt))){
    const scoped=marketSource(excerpt);
    if(scoped)return scoped;
  }
  return marketSource(page);
}

export function sourceMarketScene(title:string,ref?:MarketSource) {
  if(!ref || 'invalid' in ref)return;
  const heading=title.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const options=JSON.stringify(ref).replaceAll('<','\\u003c');
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>
    .h5-stage{width:100%;height:100vh;box-sizing:border-box;display:flex;flex-direction:column;gap:2vh;padding:3vh 4vw 15vh}
    h1{margin:0;font-size:clamp(20px,4vw,38px)}#market{width:100%;flex:1;min-height:0}
    </style></head><body data-stage-mode="fixed"><main class="h5-stage"><h1>${heading}</h1><div id="market"></div></main>
    <script>const chart=FinanceViz.supplyDemand('#market',${options});window.__seek=p=>chart.setProgress(p);window.__seek(0);</script></body></html>`;
}
