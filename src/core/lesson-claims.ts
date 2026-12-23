import type {Quantities} from './lesson-calculations';
import {lessonFacts,formatFact} from './lesson-facts';
import {computeWcagContrast} from './domain-validators';

import {numericLiteral as number,readLessonNumber as read,decimalPointNotation,grouped} from './lesson-number';

function wrong(actual:string,expected:number,decimalPoint=false){
  const decimals=actual.split(',')[1]?.length??(!decimalPoint&&grouped.test(actual)?0:actual.split('.')[1]?.length??0);
  const tolerance=Number.isInteger(expected)?1e-9:0.5*10**-decimals+1e-9;
  return !Number.isFinite(expected)||Math.abs(read(actual,decimalPoint)-expected)>tolerance;
}
const explicit=new RegExp('(?<![\\d.,#])('+number+')\\s*(cộng|trừ|nhân(?: với)?|chia(?: cho)?|÷)\\s*('+number+')(?:\\s+(?:người(?: trả lời)?|phòng(?: bán| khả dụng)?|phiếu|sinh viên|que(?: tính)?))?\\s*,?\\s*(?:=|là|(?:cũng )?bằng|được|ra|(?:cho )?kết quả(?: là)?)\\s*([−-]?'+number+')(?!\\d|[.,]\\d)\\s*(%|phần trăm)?','giu');
const named=[
  ['(?:lợi nhuận|(?:còn |thu )?lãi)','profit','đồng|VND|đ'],
  ['doanh thu','revenue','đồng|VND|đ'],['tổng chi phí','cost','đồng|VND|đ'],
  ['phản lực đứng (?:tại |ở )?(?:gối )?A','Ay','kN'],['phản lực đứng (?:tại |ở )?(?:gối )?B','By','kN'],
  ['A[_ ]?y hướng lên','Ay','kN'],['B[_ ]?y hướng lên','By','kN'],
  ['(?:thời gian (?:gặp|đuổi kịp|bắt kịp)(?: nhau)?|gặp nhau sau)','duration','giờ|h'],
  ['(?:vị trí|tọa độ|vị trí điểm) gặp(?: nhau)?','meeting','km'],
] as const;
const patterns=named.map(([label,k,unit])=>({
  k,re:new RegExp('(?<![\\p{L}\\d])(?:'+label+')\\s*(?:(?:là|bằng|=|:|đạt|khoảng)\\s*)?([−-]?'+number+')\\s*(?:'+unit+')(?![\\p{L}\\d/])','giu')
}));

// Also check the drawing brief. It can contain directions or camera
// coordinates which are not themselves lesson quantities.
export function visualMeaningIssues(lines:readonly string[]){
  const errors=new Set<string>();
  if(lines.some(raw=>/giao tử/iu.test(raw.normalize("NFC")))){
    for(const line of lines.flatMap(raw=>raw.normalize('NFC').split(/[.!?;\n]/))){
      if(/không (?:được |gọi |dùng |vẽ |phải |nên )|tránh /iu.test(line))continue;
      if(/(?:hai|2) (?:ô )?giao tử (?:đều )?mang (?:alen )?[a-z]\b[^.;]{0,40}của mỗi (?:cây|bên|cơ thể)/iu.test(line))
        errors.add('Phân biệt hai giao tử tạo hợp tử với một giao tử đóng góp từ mỗi bên.');
      if(/hạt giao tử|giao tử(?: mang alen)?\s*[a-z]?\s*[(=:]\s*hạt\s|giao tử\s+[a-z]\s+(?:là )?hạt\s/iu.test(line))
        errors.add('Giao tử mang alen. Phân biệt tế bào giao tử với hạt và kiểu hình của đời con.');
    }
  }
  return [...errors];
}

// Free text is a compatibility path. Only check a stated result when its
// operands or its source binding are unambiguous. No eval or model code.
export function claimConflicts(source:string,lines:readonly string[],values:Quantities){
  const facts=lessonFacts(source,values),errors=new Set<string>();
  for(const issue of visualMeaningIssues(lines))errors.add(issue);
  const check=(key:string,actual:string,label:string)=>{
    const fact=facts[key];
    if(fact&&wrong(actual,fact.value))errors.add(label+' không khớp đề. '+fact.basis+' → '+formatFact(fact)+' '+fact.unit+'.');
  };
  for(const raw of lines){
    const text=raw.normalize('NFC');
    const contextYears=[...new Set(text.match(/\b[12]\d{3}\b/g)??[])].sort();
    let color='';
    let scope='';
    for(const line of text.split(/(?<=[.!?;])(?:\s+|$)|\n/)){
      if(!line||line.includes('?')||/ví dụ sai|giả sử|nếu |hiểu nhầm|không phải|chưa đúng|sai[: ]|tránh|không nên|incorrect|wrong|không bằng|sai[.!]?$/iu.test(line))continue;
      if(facts.respondents&&/tự nguyện/iu.test(source)&&
        !/mẫu (?:tự chọn|tự nguyện)|tự đăng ký|mời|đường (?:link|dẫn) công khai|đăng công khai/iu.test(source)&&
        /(?:là|thuộc|theo|dùng|lấy|chọn)\s+(?:một )?mẫu tự chọn/iu.test(line)&&
        !/có thể|nguy cơ|không|chưa|khả năng|chẳng/iu.test(line))
        errors.add('Chưa biết cách chọn người được mời. Tự nguyện trả lời chưa chứng minh đây là mẫu tự chọn.');
      const arithmetic=line.replace(/chia (\d+(?:[.,]\d+)?) cho (?=\d)/giu,'$1 chia cho ');
      for(const m of arithmetic.matchAll(explicit)){
        const left=arithmetic.slice(0,m.index);
        if(/(?:tổng|hiệu|tích|thương|cộng|trừ|nhân|chia(?: cho)?|[+×*/−-])\s*$/iu.test(left)||
           /^(?:\s*(?:cộng|trừ|nhân|chia|phần |trên |[+×*/²³]))/iu.test(arithmetic.slice(m.index+m[0].length)))continue;
        const decimal=decimalPointNotation(source,[m[1],m[3],m[4]]);
        const a=read(m[1],decimal),b=read(m[3],decimal);
        const op=m[2].toLowerCase();
        const result=op==='cộng'?a+b:op==='trừ'?a-b:op.startsWith('nhân')?a*b:a/b;
        if(m[5]&&!/chia|÷/.test(op))continue;
        const expected=m[5]?result*100:result;
        if(wrong(m[4],expected,decimal))errors.add('Sai phép tính “'+m[0].trim()+'”. '+(Number.isFinite(expected)?'Kết quả là '+Number(expected.toPrecision(9))+(m[5]?'%':'')+'.':'Không thể chia cho 0.'));
      }
      // Use the same currency and denominator for both graphic labels and speech.
      if(values.adr!=null&&!/nhầm|thay đổi/iu.test(line)){
        for(const m of line.matchAll(/\b(ADR|RevPAR)\s*(?:là|bằng|=|:|đạt)?\s*(\d{1,3}(?:[. ]\d{3})+|\d+(?:[.,]\d+)?)\s*(nghìn|ngàn|triệu)?\s*(?:đồng|VND|đ)(?!\p{L})/giu)){
          if(/(?:[+×*/−-]|cộng|trừ|nhân|chia)\s*$/iu.test(line.slice(0,m.index)))continue;
          const expected=values[m[1].toLowerCase()];
          const stated=read(m[2].replace(/ /g,''))*(m[3]?/triệu/iu.test(m[3])?1e6:1000:1);
          const division=/^\s*(?:chia(?: cho)?|\/|÷)\s*(\d+)\s*(?:phòng(?: khả dụng| bán| đã bán)?)?\s*(?:(?:=|bằng|được|là)\s*([\d.,]+))?/iu.exec(line.slice(m.index!+m[0].length));
          if(division){
            const denominator=values[m[1].toLowerCase()==='adr'?'soldRooms':'totalRooms'];
            if(stated!==values.roomRevenue||Number(division[1])!==denominator||
               division[2]&&Math.round(read(division[2].replace(/[.,]$/,'')))!==Math.round(expected))
              errors.add('Sai doanh thu, mẫu số hoặc kết quả của '+m[1]+'.');
            continue;
          }
          if(Number.isFinite(expected)&&Math.round(expected)!==Math.round(stated))
            errors.add(m[1]+' không khớp mẫu số của đề. Kết quả tính theo đồng là '+expected+'.');
        }
      }
      for(const {k,re} of patterns)if(facts[k])for(const m of line.matchAll(re)){
        if(/(?:[+×*/−-]|cộng|trừ|nhân|chia)\s*$/iu.test(line.slice(0,m.index)))continue;
        if(facts.breakEven&&['profit','cost','revenue'].includes(k)){
          const before=line.slice(0,m.index);
          const nearest=Array.from(before.matchAll(/(\d+)\s*(?:sản phẩm|sp\b)|h[oò][aà] vốn/giu)).at(-1);
          const next=/^\s*(?:khi bán|ở|tại|với)\s+(\d+)\s*(?:sản phẩm|sp\b)/iu.exec(line.slice(m.index+m[0].length));
          const q=next?+next[1]:nearest?nearest[1]?+nearest[1]:values.breakEven:undefined;
          if(q!=null)scope=q===values.breakEven?'breakEven_':q===values.quantity?'order_':'';
          if(q!=null&&q!==values.breakEven&&q!==values.quantity){
            const expected=k==='profit'?q*values.margin-values.fixed:k==='revenue'?q*values.price:values.fixed+q*values.variable;
            if(wrong(m[1],expected))errors.add(m[0]+' không đúng tại sản lượng '+q+'.');
          }else check(scope+k,m[1],m[0]);
        }else check(k,m[1],m[0]);
      }
      for(const m of line.matchAll(/(?:phần tử (?:tại )?chỉ số\s*(\d+)|\b[Aa]\[(\d+)\])\s*(?:=|bằng|là|có giá trị)\s*(-?\d+)(?![.,]\d|\d)/giu))
        check('element_'+(m[1]??m[2]),m[3],m[0]);
      // Index notation is often spoken as "ô ... chứa ..." rather than A[i].
      if(facts.element_0)for(const m of line.matchAll(/(?<!\p{L})ô\s+(?:giữa\s+)?(\d+)\s+(?:chứa|có|là|bằng)\s*(-?\d+)(?!\d|[.,]\d)/giu))
        check('element_'+m[1],m[2],m[0]);
      if(facts.duration&&/thời gian (?:gặp|đuổi kịp|bắt kịp)/iu.test(line)){
        const result=line.match(/(?:được|ra|=)\s*(\d+(?:[.,]\d+)?)\s*(?:giờ|h\b)/iu);
        if(result)check('duration',result[1],result[0]);
      }
      if(contextYears.length===2&&/hồi ký|nhật ký|năm ghi|sự kiện/iu.test(text))
        for(const m of line.matchAll(/(?:cách|sau)\s+([1-9]\d{0,3})\s+năm/giu))
          check('years_'+contextYears.join('_'),m[1],m[0]);
      if(facts.homoRecessive){
        if(/giao tử (?:xung khắc|bất tương hợp)|giao tử [a-z] (?:xung khắc|bất tương hợp) với/iu.test(line)&&
          !/không (?:hề )?(?:xung khắc|bất tương hợp)/iu.test(line))
          errors.add('Giả thiết là kết hợp độc lập. Không suy ra tính bất tương hợp giữa các loại giao tử.');
        if(/(?:mỗi |các )?hạt (?:tự |được )?thụ phấn/iu.test(line))
          errors.add('Phân biệt sự thụ phấn ở hoa và hạt hình thành sau thụ tinh. Nêu riêng giả thiết độc lập giữa các lần thử nếu cần.');
        if(!/thực tế|quan sát|mẫu |trong số|đếm được|ví dụ/iu.test(line)){
          const ratio=String.raw`\s*(?:là|đạt|chiếm|=|:)\s*(\d+(?:[.,]\d+)?)\s*(?:%|phần trăm|(?:phần|trên|/)\s*(\d+))`;
          const compare=(label:string,expected:number,m:RegExpMatchArray)=>{
            if(m[2]?Number(m[2])===0||100*read(m[1])!==+m[2]*expected:wrong(m[1],expected))
              errors.add('Tỷ lệ lý thuyết của '+label+' là '+expected+'% theo bốn tổ hợp giao tử.');
          };
          if(facts.recessivePct)for(const key of ['dominantPct','recessivePct']){
            const f=facts[key];
            for(const m of line.matchAll(new RegExp('(?:hoa|kiểu hình) '+f.basis+ratio,'giu')))compare(f.basis,f.value,m);
          }
          const symbol=source.match(/\b([A-Za-z])[A-Za-z]\s*[×x]\s*[A-Za-z]{2}\b/u)?.[1];
          if(symbol){
            const a=symbol.toLowerCase(),A=symbol.toUpperCase();
            for(const gene of [a+a,A+A,A+a,a+A]){
              const expected=25*(gene===A+A?values.homoDominant:gene===a+a?values.homoRecessive:values.heterozygous);
              for(const m of line.matchAll(new RegExp('\\b'+gene+ratio,'gu')))compare(gene,expected,m);
            }
          }
        }
      }
      if(/quá khứ đơn|simple past/iu.test(source)&&
        /\bdid(?:n't| not) (?:went|visited|saw|took|wrote|ate|played|worked|studied)\b/iu.test(line)&&
        !/sai|lỗi|không dùng|không viết|không nói|thay vì|sửa|lỗi|tránh/iu.test(text))
        errors.add('Sau did not cần dạng nguyên mẫu của động từ chính.');
      if(/quá khứ đơn|simple past/iu.test(source)&&/\bdid(?:n't)?\b/iu.test(text)&&
         /động từ chính\s+(?:phải |vẫn )?(?:chia (?:ở |theo )?(?:thì )?quá khứ|thêm (?:đuôi )?-?ed|dùng dạng quá khứ)/iu.test(line)&&
         !/không (?:có|dùng) did|khẳng định|không kèm did/iu.test(line))
        errors.add('Với trợ động từ did trong câu hỏi hoặc phủ định, động từ chính ở dạng nguyên mẫu.');
      if(/nền trắng|nền #fff(?:fff)?\b/iu.test(source)&&!/thay nền|đổi nền|nhiều nền|hai nền/iu.test(source)){
        const codes=[...line.matchAll(/#[\da-f]{6}\b/giu)].map(m=>m[0].toUpperCase()).filter(c=>c!=='#FFFFFF');
        if(codes.length)color=codes.length===1?codes[0]:'';
        if(/chữ đen|màu đen|chữ trắng|ngưỡng|yêu cầu|tối thiểu|cần đạt/iu.test(line))color='';
        const ratio=line.match(/(?:tỷ lệ|tỉ lệ|tương phản)(?: đo được)?\s*(?:bằng|là|đạt|=|:)\s*(\d+(?:[.,]\d+)?)\s*(?:trên|:)\s*1\b/iu);
        if(color&&ratio&&wrong(ratio[1],computeWcagContrast(color,'#FFFFFF').ratio))
          errors.add('Tỷ lệ tương phản '+color+' trên trắng là '+computeWcagContrast(color,'#FFFFFF').ratio.toFixed(2)+':1.');
      }
    }
  }
  return [...errors];
}

// Inspect each label independently. A matching number elsewhere cannot
// restore a dropped qualifier or reverse an agent/patient swap.
export function visualClaimDrift(speech:string,labels:readonly string[],context=''){
  const errors=new Set<string>();
  for(const raw of labels){
    const line=raw.trim();
    // The arithmetic or the document count may be valid even when an inference is not.
    if(/trung bình cộng|t[ỉỷ] lệ gộp|tổng hiển thị/iu.test(speech)&&
       /^(?:TB|trung bình(?: cộng)?)\s*[:=]?\s*[\d.,]+\s*%\s*[(·—:-]*\s*sai\b/iu.test(line))
      errors.add('Nêu rõ sai khi dùng trung bình cộng thay tỷ lệ gộp. Không phủ định giá trị trung bình đúng.');
    if(/cùng gốc|không độc lập/iu.test(speech)&&/^(?:2|hai)\s+(?:nguồn|tài liệu)\s*[(·—:-]*\s*sai\b/iu.test(line))
      errors.add('Phân biệt số tài liệu với số nguồn độc lập.');
    if(/(?:bậc dinh dưỡng|bậc tiêu thụ)/iu.test(speech+' '+context)&&
       /^(?:(?:toàn bộ )?phần còn lại\s*[:=]?\s*)?(?:mất nhiệt|tỏa nhiệt)(?:$|\s*[:=]?\s*\d)/iu.test(line)&&
       !/mất nhiệt\s*(?:là|bằng|:)\s*\d/iu.test(speech))
      errors.add('Không gán toàn bộ năng lượng không chuyển bậc cho nhiệt khi chưa có dữ kiện.');
    if(/(?:mấy|bao nhiêu) (?:lần|bước) so sánh/iu.test(speech)&&/chỉ số giữa[^?]{0,28}\?/iu.test(line)
       &&!/chỉ số giữa (?:là (?:mấy|bao nhiêu)|đầu tiên)\?/iu.test(speech))
      errors.add('Lời hỏi số lần so sánh. Không thay bằng câu hỏi về chỉ số giữa.');
    if(/người được mời/iu.test(speech)&&/người mời(?!\p{L})/iu.test(line)&&!/người mời(?!\p{L})/iu.test(speech))
      errors.add('Phân biệt người được mời và người gửi lời mời.');
    if(/làm tròn xuống/iu.test(speech)&&/làm tròn(?!\s+xuống)/iu.test(line)&&!/[⌊⌋]|floor/iu.test(line))
      errors.add('Ghi đủ quy tắc làm tròn xuống.');
    if(/chưa (?:biết|rõ|chắc|thể khẳng định)[^.?!]{0,60}độc lập/iu.test(context+' '+speech)&&
      /(?:^|:\s*)(?:chưa độc lập|không độc lập|độc lập)[.!]?$/iu.test(line))
      errors.add('Chưa xác định tính độc lập. Không đổi điều chưa biết thành kết luận.');
    if(/chưa đủ (?:dữ liệu|căn cứ|bằng chứng)/iu.test(speech)&&
       /^(?:đã chứng minh|chắc chắn|đủ (?:dữ liệu|căn cứ|bằng chứng))/iu.test(line))
      errors.add('Hình khẳng định vượt quá bằng chứng trong lời giảng.');
  }
  return [...errors];
}
