import {computeNpvIrr} from './domain-validators';

export const CASHFLOW_CALL=/\bFinanceViz\s*\.\s*npvCashflow\s*\(/;
export const CASHFLOW_TOPIC=/\b(?:NPV|IRR)\b|hiện giá thuần|giá trị hiện tại ròng|chiết khấu dòng tiền/iu;
type CashflowBasis={cashflows:number[];ratePct:number;unit:string};
export type CashflowReference=(CashflowBasis & {npv:number;irrPct:number|null;pvs:number[];paybackPeriod:number|null}) | {invalid:true};
const cells=(s:string)=>s.trim().replace(/^\||\|$/g,'').split('|').map(c=>c.trim());
const numeric=/^[+−-]?\d+(?:[.,]\d+)?$/u;

/** Read consecutively numbered, end-of-period cash flows and an explicit percentage per period. */
export function cashflowSource(text?:string):CashflowReference|undefined {
  if(!text)return;
  const lines=text.split(/\r?\n/u);
  const tables=lines.map((line,index)=>({fields:cells(line),index})).filter(({fields})=>
    fields.length===2 && /^(?:Kỳ|t)$/iu.test(fields[0]) && /^(?:Dòng tiền|CF)(?:\s*\([^()]+\))?$/iu.test(fields[1]));
  if(!tables.length)return;
  const invalid={invalid:true} as const;
  if(tables.length!==1)return invalid;
  const {fields,index}=tables[0];
  const cashflows:number[]=[];
  for(const line of lines.slice(index+1)){
    if(!line.includes('|'))break;
    const values=cells(line);
    if(!cashflows.length && values.length===2 && values.every(x=>/^:?-+:?$/.test(x)))continue;
    if(values.length!==2 || !/^\d+$/.test(values[0]) || Number(values[0])!==cashflows.length || !numeric.test(values[1]))return invalid;
    cashflows.push(Number(values[1].replace('−','-').replace(',','.')));
  }
  const rates=lines.filter(l=>/^\s*(?:Lãi suất chiết khấu|Tỷ lệ chiết khấu|Suất chiết khấu|r)\s*[:=]/iu.test(l));
  if(cashflows.length<2 || rates.length!==1)return invalid;
  const rate=/[:=]\s*([+−-]?\d+(?:[.,]\d+)?)\s*%(?:\s*\/\s*kỳ|\s+mỗi kỳ)?\s*\.?\s*$/iu.exec(rates[0]);
  if(!rate)return invalid;
  const ratePct=Number(rate[1].replace('−','-').replace(',','.'));
  const unit=/\(([^()]+)\)/u.exec(fields[1])?.[1].trim()??'';
  try{
    const {npv,irrPct,discountedCashflows}=computeNpvIrr(cashflows,ratePct);
    let balance=0;
    const period=cashflows.findIndex((cf,t)=>{balance+=cf;return t>0 && cashflows[0]<0 && balance>=0;});
    return {cashflows,ratePct,unit,npv,irrPct,pvs:discountedCashflows,paybackPeriod:period<0?null:period};
  }catch{return invalid;}
}
export function citedCashflow(excerpt?:string,page?:string){
  if(excerpt && (!page || page.includes(excerpt))){
    const ref=cashflowSource(excerpt);
    if(ref && (!('invalid' in ref) || !page))return ref;
  }
  return cashflowSource(page)??(excerpt && (!page||page.includes(excerpt))?cashflowSource(excerpt):undefined);
}

export function sourceCashflowScene(title:string,ref?:CashflowReference){
  if(!ref || 'invalid' in ref)return;
  const heading=title.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const options=JSON.stringify({cashflows:ref.cashflows,ratePct:ref.ratePct,unit:ref.unit}).replaceAll('<','\\u003c');
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>
    .h5-stage{width:100%;height:100vh;box-sizing:border-box;display:flex;flex-direction:column;gap:2vh;padding:3vh 4vw 14vh}
    h1{margin:0;font-size:clamp(20px,4vw,38px)}#cash{width:100%;flex:1;min-height:0}
    </style></head><body data-stage-mode="fixed"><main class="h5-stage"><h1>${heading}</h1><div id="cash"></div></main>
    <script>const chart=FinanceViz.npvCashflow('#cash',${options});window.__seek=p=>chart.setProgress(p);window.__seek(0);</script></body></html>`;
}
