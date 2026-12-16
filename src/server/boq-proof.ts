import type {Page} from 'playwright-core';
import type {BoqSource} from '@/core/boq-source';

export async function renderedBoqMatches(page:Page, source:BoqSource, narration='') {
  if(source.error) return false;
  return page.evaluate(({ref,narration})=>{
    const exactNumber=(text:string)=>/^\d{1,3}(?:\.\d{3})*(?:,\d+)?$/u.test(text)
      ? Number(text.replace(/\./g,'').replace(',','.')) : NaN;
    const close=(n:number,expected:number)=>Number.isFinite(n) &&
      Math.abs(n-expected)<=Number.EPSILON*Math.max(1,Math.abs(expected))*8;
    const visible=(e:Element|null)=>Boolean(e?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) && e.getBoundingClientRect().width);
    const unit=ref.currency??'';
    const scale=/^(?:đồng|đ|₫|vnd|vnđ)$/iu.test(unit)?1:/^(nghìn|ngàn)\s*(đồng|đ|₫|vnd|vnđ)$/iu.test(unit)?1000:/^triệu\s*(đồng|đ|₫|vnd|vnđ)$/iu.test(unit)?1000000:0;
    const money=(n:number)=>scale?Math.round((n+Number.EPSILON*n)*scale)/scale:n;
    const statements=[narration];
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      const parent=node.parentElement;
      if(parent && !parent.closest('style,script,[data-vendor-viz="boq"]') && visible(parent))statements.push(node.textContent??'');
    }
    const claims=statements.join(' ').normalize('NFC');
    function matchesClaims(subtotal:number,tax:number|undefined) {
      const amounts=/(tổng (?:cộng )?sau thuế|tổng (?:cộng )?trước thuế|tạm tính|tiền thuế(?: gtgt)?)\s*(?:[:=]|là|bằng)?\s*([+-]?[\d.]+(?:,\d+)?)\s*(nghìn đồng|ngàn đồng|triệu đồng|đồng|vnd|vnđ|₫)(?!\p{L})/giu;
      for(const [,label,raw,currency] of claims.matchAll(amounts)){
        const expected=/sau thuế/iu.test(label)?(tax===undefined?undefined:subtotal+tax):/tiền thuế/iu.test(label)?tax:subtotal;
        const factor=/^(nghìn|ngàn)/iu.test(currency)?1000:/^triệu/iu.test(currency)?1000000:1;
        if(expected===undefined || !scale || !close(exactNumber(raw)*factor,expected*scale))return false;
      }
      for(const [,raw] of claims.matchAll(/(?:thuế suất(?: gtgt)?|VAT)\s*(?:[:=]|là|bằng)?\s*([+-]?[\d.]+(?:,\d+)?)\s*%/giu)){
        if(ref.vatPct===undefined || !close(exactNumber(raw),ref.vatPct))return false;
      }
      return true;
    }
    const tables=[...document.querySelectorAll('[data-vendor-viz="boq"]')];
    return tables.length>0 && tables.every(root=>{
      const currency=root.querySelector('[data-boq-currency]');
      if(!visible(currency) || currency!.textContent!==(unit?'Đơn vị tiền · '+unit:'Chưa có đơn vị tiền trong dữ liệu'))return false;
      if(JSON.stringify([...root.querySelectorAll('thead th')].map(h=>h.textContent))!==JSON.stringify(['Mã','Hạng mục','ĐVT','Khối lượng','Đơn giá','Thành tiền']))return false;
      const rows=[...root.querySelectorAll('tbody tr')];
      if(rows.length!==ref.items.length)return false;
      let subtotal=0;
      for(let i=0;i<rows.length;i++){
        const item=ref.items[i],cells=[...rows[i].querySelectorAll('[data-boq-value]')];
        if(cells.length!==6||!visible(rows[i]))return false;
        const values=cells.map(c=>c.textContent??'');
        if(cells.some((c,j)=>values[j] && !visible(c)))return false;
        const amount=money(item.qty*item.unitPrice);
        if(values[0]!==item.code||values[1]!==item.name||values[2]!==item.unit||
            ![item.qty,item.unitPrice,amount].every((v,j)=>close(exactNumber(values[3+j]),v)))return false;
        subtotal+=amount;
      }
      const total=(key:string,value:number)=>{
        const fields=root.querySelectorAll('[data-boq-total="'+key+'"]');
        if(fields.length!==1||!visible(fields[0]))return false;
        let text=fields[0].textContent??'';
        if(unit){if(!text.endsWith(' '+unit))return false;text=text.slice(0,-1-unit.length);}
        return close(exactNumber(text),value);
      };
      if(!total('subtotal',subtotal) || !matchesClaims(subtotal,ref.vatPct===undefined?undefined:money(subtotal*ref.vatPct/100)))return false;
      if(ref.vatPct===undefined)return !root.querySelector('[data-boq-total="vat"],[data-boq-total="gross"]');
      const vat=root.querySelector('[data-boq-total="vat"]');
      const rate=vat?.parentElement?.textContent?.match(/^VAT ([\d,]+)%/u)?.[1];
      const tax=money(subtotal*ref.vatPct/100);
      return !!rate && close(exactNumber(rate),ref.vatPct) && total('vat',tax) && total('gross',subtotal+tax);
    });
  },{ref:source,narration});
}
