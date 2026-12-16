export interface BoqSource {
  items: {code: string; name: string; unit: string; qty: number; unitPrice: number}[];
  currency?: string;
  vatPct?: number;
  error?: string;
}

export function isBoqScene(topic: string, html = '') {
  return /\bBOQ\b|bảng dự toán|bóc tách khối lượng/iu.test(topic) || /\bProjectViz\s*\.\s*boqTable\s*\(/u.test(html);
}

/** Read one explicitly labelled source table. Decimal commas are accepted.
 * Dot groups are deliberately not guessed as decimals or thousands in Vietnamese prose. */
export function citedBoq(excerpt?: string, page?: string): BoqSource | undefined {
  const source = excerpt && (!page || page.includes(excerpt)) ? excerpt : page;
  if (!source) return;
  const lines = source.normalize('NFC').split(/\r?\n/);
  const cells = (line:string) => line.trim().replace(/^\||\|$/g,'').split(/\||\t/).map(s=>s.trim());
  const number = (s:string) => /^\d+(?:,\d+)?$/.test(s) ? Number(s.replace(',','.')) : NaN;
  let result: BoqSource | undefined;
  for (let i=0;i<lines.length;i++) {
    const header=cells(lines[i]).map(s=>s.toLowerCase());
    const name=header.findIndex(h=>['hạng mục','tên hạng mục','danh mục công việc'].includes(h));
    const price=header.findIndex(h=>/^đơn giá(?:\s*\([^)]+\))?$/.test(h));
    if(name<0 || price<0) continue;
    if(result) return {...result,error:'Có nhiều bảng dự toán trong trích đoạn. Cần xác định bảng của cảnh.'};
    result={items:[]};
    const qty=header.indexOf('khối lượng'), unit=header.findIndex(h=>['đvt','đơn vị tính'].includes(h));
    const code=header.findIndex(h=>['mã','mã hiệu'].includes(h));
    const money=cells(lines[i])[price].match(/\(([^)]+)\)/)?.[1]?.trim();
    if(money) result.currency=money;
    if(qty<0 || new Set(header).size!==header.length) return {...result,error:'Bảng dự toán thiếu cột khối lượng hoặc trùng tiêu đề.'};
    while(i+1<lines.length && /[|\t]/.test(lines[i+1])) {
      const row=cells(lines[++i]);
      if(row.every(x=>/^:?-+:?$/.test(x))) continue;
      const quantity=number(row[qty]), unitPrice=number(row[price]);
      if(row.length!==header.length || !row[name] || !Number.isFinite(quantity) || !Number.isFinite(unitPrice))
        return {...result,error:'Hạng mục thiếu dữ liệu hoặc số liệu có dấu phân cách chưa xác định.'};
      result.items.push({name:row[name],code:row[code]??'',unit:row[unit]??'',qty:quantity,unitPrice});
    }
    if(!result.items.length) return {...result,error:'Bảng học liệu chưa có hạng mục.'};
  }
  if(!result) return;
  for(const line of lines) {
    const vat=line.trim().match(/^(?:vat|thuế suất(?: gtgt)?|thuế gtgt)\s*[:=]\s*(.*?)\s*%\s*\.?$/iu);
    if(!vat && /^(?:vat|thuế suất(?: gtgt)?|thuế gtgt)\s*[:=]/iu.test(line.trim())) return {...result,error:'Cần đối chiếu lại thuế suất ghi trong bảng nguồn.'};
    if(vat) {
      const value=number(vat[1].trim());
      if(!Number.isFinite(value)||value>100||(result.vatPct!==undefined&&result.vatPct!==value)) return {...result,error:'Thuế suất trong nguồn không hợp lệ hoặc mâu thuẫn.'};
      result.vatPct=value;
    }
    const currency=line.trim().match(/^đơn vị tiền\s*:\s*(.+?)\s*$/iu)?.[1];
    if(currency) {
      if(result.currency && result.currency.toLowerCase()!==currency.toLowerCase()) return {...result,error:'Đơn vị tiền trong nguồn mâu thuẫn.'};
      result.currency=currency;
    }
  }
  return result;
}
