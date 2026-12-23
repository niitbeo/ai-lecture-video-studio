import {relationConflicts} from './lesson-relations';
import {claimConflicts} from './lesson-claims';
import {numericLiteral,readLessonNumber,decimalPointNotation} from './lesson-number';
import {lessonCalculations} from './lesson-calculations';
import {physicalUnit} from './lesson-facts';
import {readBoxDimensions} from './box-diagonal';


const paints={'xanh lam':'#2563eb','xanh dương':'#2563eb','xanh lục':'#15803d','xanh lá':'#15803d','đỏ':'#dc2626','cam':'#ea580c','tím':'#9333ea','vàng':'#eab308'};
export function stickIdentity(total:number,source:string,spoken:readonly string[]){
  const names=Array.from(source.matchAll(/(?:^|[.!?;]\s*|\s)([\p{Lu}][\p{Ll}]+)\s+có\s+(\d)\s*bó[^.!?;]{0,130}?(\d)\s*que rời/gu))
    .filter(m=>Number(m[2])*10+Number(m[3])===total);
  if(names.length!==1)return;
  const name=names[0][1];
  const colors=new Set<string>();
  for(const sentence of [source,...spoken].flatMap(s=>s.split(/[.!?;,]/u))){
    if(!sentence.includes(name)||!/(que|bó)/iu.test(sentence))continue;
    for(const [word,hex] of Object.entries(paints)){
      if(sentence.toLowerCase().includes('màu '+word))colors.add(hex);
    }
  }
  if(colors.size>1)throw Error('Lời giảng gán nhiều màu cho nhóm que của '+name+'. Giữ một mã màu xuyên suốt.');
  return {name,color:[...colors][0]};
}

const number=(s:string)=>Number(s.replace('−','-').replace(',','.'));
const example=/giả sử|nếu |ví dụ sai|hiểu nhầm|không phải|chưa đúng|sai[: ]|tránh|không nên|giả định|incorrect|wrong|(?:^|\s)not\s/i;

// Parse only an entire numeric assertion. Never treat the tail of a sum,
// a fragment of prose or a symbolic expression as a standalone calculation.
function invalidEquation(source:string,clause:string){
  if(!clause.includes('=')||clause.length>256)return false;
  const equation=clause.trim().replace(/^[\p{L}\s]{1,30}[:=]\s*/u,'').split('=');
  if(equation.length!==2||!/[+×*÷/−-]/.test(equation[0]))return false;
  const answer=new RegExp('^\\s*([−-]?'+numericLiteral+')\\s*(%|[\\p{L}²³]+)?\\s*$','u').exec(equation[1]);
  if(!answer)return false;
  const expr=equation[0].replaceAll('−','-');
  const tokens=expr.match(new RegExp(numericLiteral+'|[()+×*÷/-]','gu'));
  if(!tokens||tokens.length>80||tokens.join('')!==expr.replace(/\s/gu,''))return false;
  const decimal=decimalPointNotation(source,[...tokens.filter(t=>/^\d/.test(t)),answer[1]]);
  let i=0;
  function factor():number {
    const token=tokens![i++];
    if(token==='('){
      const n=sum();
      if(tokens![i++]!==')')throw Error();
      return n;
    }
    if(token==='-')return -factor();
    if(!/^\d/.test(token))throw Error();
    return readLessonNumber(token,decimal);
  }
  function product(){
    let n=factor();
    while(['*','×','/','÷'].includes(tokens![i])){
      const op=tokens![i++],b=factor();
      n=op==='*'||op==='×'?n*b:n/b;
      if(!Number.isFinite(n))return NaN;
    }
    return n;
  }
  function sum(){
    let n=product();
    while(['+','-'].includes(tokens![i])){
      const op=tokens![i++];
      n+=op==='+'?product():-product();
    }
    return n;
  }
  let result:number;
  try{result=sum()}catch{return false}
  if(i!==tokens.length)return false;
  if(answer[2]==='%'){
    // 3/4 = 75%, but 3/4 × 100 = 75% is the conventional
    // classroom presentation. Other percent conventions are ambiguous.
    if(!/[÷/]/.test(expr))return false;
    if(!/[×*]\s*100\b|\b100\s*[×*]/u.test(expr))result*=100;
    if(/^\s*\d+\s*\/\s*\d+\s*$/u.test(expr)&&!/^[-−]/.test(answer[1]))return false; // checked below
  }
  const actual=readLessonNumber(answer[1],decimal);
  const fractionalDigits=answer[1].split(decimal?'.':',')[1]?.length??0;
  const tolerance=answer[2]==='%'&&!Number.isInteger(result) ? .5*10**-fractionalDigits : 0;
  return !Number.isFinite(result)||!Number.isFinite(actual)||Math.abs(result-actual)>tolerance+1e-9;
}

// Only compare explicit assertions with independently identified quantities.
export function factConflicts(source:string,lines:readonly string[]){
  // A named diagonal can be requested in the narration, even when
  // the source supplies only the dimensions of the rectangular box.
  const context=lines.some(l=>/đường chéo|\bAC[′']/iu.test(l))?source+' Đường chéo.':source;
  const {values:v}=lessonCalculations(context);
  const unit=readBoxDimensions(context)?.unit;
  const errors=new Set<string>([...claimConflicts(source,lines,v),...relationConflicts(source,lines)]);
  const checks:[string,string,string][]=[
    ['tỷ lệ (?:tham gia|trả lời) trong toàn khoa','respondentSharePct','%|phần trăm'],
    ['I[₁1]','i1','A'],['I[₂2]','i2','A'],['(?:I|dòng điện) (?:tổng|toàn mạch)','current','A'],
    ['R(?:ₜđ|tđ)|điện trở tương đương','resistance','Ω|ôm'],
    ['A[_ ]?y|V[_ ]?A','Ay','kN'],['B[_ ]?y|V[_ ]?B','By','kN'],
    ['I|I_?tổng|dòng tổng','current','A'],
    ['U[₁1₂2]|điện áp|hiệu điện thế','volts','V'],
    ['R[₁1]','r1','Ω'],['R[₂2]','r2','Ω'],
    ['tốc độ thu hẹp','closingSpeed','km/h'],
    ['diện tích (?:thực tế|thật)','areaM2','m²|m2'],['công suất phòng','occPct','%'],
    ['điểm h[oò][aà] vốn','breakEven','sản phẩm'],
  ];
  if(unit)checks.push(['đường chéo đáy|AC','baseDiagonal',unit],['đường chéo không gian|AC[′\']','spaceDiagonal',unit]);
  for(const line of lines)for(const part of line.normalize('NFC').split(/(?:[!;\n]|\.(?!\d))/)){
    // In "U₁ trên R₁ = …", R₁ is the object of the measurement, not
    // the quantity asserted. Validate the named voltage/current instead.
    const clause=part.replace(/(U[₁1₂2]|I[₁1₂2]|điện áp|hiệu điện thế)\s+(?:trên|qua|hai đầu|ở hai đầu)\s+R([₁1₂2])(?=\s*(?:[=:]|là|bằng|đạt))/giu,
      (_,term:string,index:string)=>{
        if(/^I/iu.test(term)&&/[1₁]/u.test(term)!==/[1₁]/u.test(index))
          errors.add('Ký hiệu dòng điện không cùng nhánh với điện trở.');
        return term;
      });
    if(example.test(clause)||clause.includes('?')||clause.trim().endsWith('sai'))continue;
    if(/tương phản|sRGB|#[a-f0-9]{6}|WCAG/iu.test(source) &&
      /phản xạ\s+(?:khoảng |tới |đến |gần |được )*\d+(?:[,.]\d+)?\s*(?:%|phần trăm)\s*(?:lượng )?ánh sáng/iu.test(clause) &&
      !/không (?:có nghĩa là |thể nói )?phản xạ|hệ số phản xạ|đo thực nghiệm/i.test(clause))
      errors.add('Độ chói tương đối sRGB không cho biết phần trăm ánh sáng phản xạ của vật liệu.');
    if(v.respondents && /t[ỷỉ] lệ (?:phản hồi|trả lời)\s*(?:=|:|là|đạt|bằng)?\s*\d+(?:[.,]\d+)?\s*(?:%|phần trăm)/iu.test(clause) &&
      !/(?:mời|gửi cho)\s+(?:(?:toàn bộ|cả)\s+)?\d+|\d+\s+(?:sinh viên|người) (?:được|nhận lời) mời/iu.test(source) &&
      !/không (?:thể |được )?(?:gọi|nói|tính|kết luận)|chưa (?:thể|biết)/iu.test(clause))
      errors.add('Thiếu số người được mời để tính tỷ lệ phản hồi. Chỉ biết phần người trả lời trong toàn bộ nhóm.');
    if(v.respondents&&!/không (?:thể|được|có nghĩa|suy|kết luận)|chưa (?:thể|biết|đủ|có)|sai khi|thiếu (?:dữ liệu|căn cứ)|không suy rộng/iu.test(clause)){
      for(const m of clause.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:%|phần trăm)\s*(?:số |trong (?:số |nhóm )?)?(người (?:đã )?trả lời|(?:sinh viên )?(?:toàn khoa|cả khoa))\s+(?:cho biết )?thích/giu)){
        const scope=m[2];
        if(!/^người/iu.test(scope)&&v.respondents!==v.population)
          errors.add('Không suy rộng sở thích của người trả lời ra toàn khoa khi chưa có dữ liệu cho cả khoa.');
        else if(Math.abs(number(m[1])-v.samplePct)>.5*10**-(m[1].split(/[.,]/)[1]?.length??0)+1e-9)
          errors.add('Tỷ lệ sở thích phải lấy số người thích chia cho số người trả lời.');
      }
    }
    // Keep the numerator and denominator together. Two percentages
    // can both occur in the source but refer to different populations.
    for(const m of clause.matchAll(/(?<![\d.,])(\d+)\s*(?:\/|trên|chia cho)\s*(\d+)(?:\s+(?:người|phiếu|sinh viên|phòng|mẫu))?\s*(?:[=:→]|(?:chỉ )?(?:đạt|bằng|là|chiếm|tương ứng|phản ánh|được|ra|cho kết quả))\s*(?:với\s*)?(\d+(?:[.,]\d+)?)\s*(?:%|phần trăm)/giu)){
      const expected=100*Number(m[1])/Number(m[2]);
      const precision=m[3].split(/[.,]/)[1]?.length??0;
      if(!Number.isFinite(expected)||Math.abs(expected-number(m[3]))>.5*10**-precision+1e-9)
        errors.add('Sai tỷ lệ hoặc gắn nhầm mẫu số trong “'+m[0]+'”. Tách từng nhóm, nêu rõ tử số, mẫu số và phần trăm tương ứng.');
    }
    if(v.span && /\d+\s+trừ (?:đi )?(?:By|Ay|V[_ ]?[AB])\s+bằng\s+\d+/iu.test(clause))
      errors.add('Phép trừ mơ hồ. Nêu giá trị phản lực đã biết trước, thay số rồi đọc kết quả riêng.');
    if(/khảo sát|chọn mẫu|điều tra/iu.test(source) &&
      /tự nguyện[^.!?;]{0,48}(?:không|chẳng|khó)(?: thể)? (?:kiểm soát|xác định|biết|chọn)(?: được)? (?:ai (?:được|nhận) |danh sách (?:người )?(?:được )?|người được )(?:lời )?mời/iu.test(clause) &&
      !/(?:không có nghĩa|không đồng nghĩa|không thể kết luận|sai khi|không suy ra)/iu.test(clause) &&
      !/không (?:có )?danh sách mời|đường (?:link|dẫn) công khai|đăng công khai/iu.test(source))
      errors.add('Tự nguyện trả lời không quyết định cách chọn người được mời. Chỉ kết luận về danh sách mời khi đề cho thông tin đó.');
    if(Number.isFinite(v.Ay)&&Number.isFinite(v.By)){
      const pair=/(A[_ ]?y|B[_ ]?y|V[_ ]?[AB])\s*(\+|cộng|−|-|trừ)\s*(A[_ ]?y|B[_ ]?y|V[_ ]?[AB])\s*(?:=|bằng|là)\s*([−-]?\d+(?:[.,]\d+)?)\s*kN/giu;
      const force=(name:string)=>/a/i.test(name)?v.Ay:v.By;
      for(const m of clause.matchAll(pair)){
        const expected=force(m[1])+(/^\+|cộng/iu.test(m[2])?1:-1)*force(m[3]);
        const precision=m[4].split(/[.,]/)[1]?.length??0;
        if(Math.abs(expected-number(m[4]))>.5*10**-precision+1e-9)
          errors.add('Kiểm tra tổng hoặc hiệu phản lực trong '+m[0]+'. Theo đề, kết quả là '+expected+' kN.');
      }
    }
    for(const [term,key,suffix] of checks){
      if(!Number.isFinite(v[key]))continue;
      const expected=physicalUnit(suffix.split('|')[0]);
      if(expected){
        const named=new RegExp('(?<![\\p{L}\\d])(?:'+term+')\\s*(?:=|là|bằng|đạt|dài|:)\\s*([−-]?'+numericLiteral+')(?!\\d|[.,]\\d)','giu');
        for(const m of clause.matchAll(named)){
          const tail=clause.slice(m.index+m[0].length).trimStart();
          const actual=physicalUnit(tail);
          if(!actual||actual.symbol===expected.symbol||/[+\-−×*/÷]\s*$/u.test(clause.slice(0,m.index)))continue;
          if(/^\s*(?:[+×/*÷−-]|cộng|trừ|nhân|chia)/iu.test(tail.slice(actual.symbol.length)))continue;
          const converted=v[key]*expected.factor/actual.factor;
          const decimal=decimalPointNotation(source,[m[1]]);
          const digits=m[1].split(decimal?'.':',')[1]?.length??0;
          const limit=Number.isInteger(converted)?1e-9:.5*10**-digits+1e-9;
          if(actual.dimension!==expected.dimension||Math.abs(readLessonNumber(m[1],decimal)-converted)>limit)
            errors.add(m[0].trim()+' '+actual.symbol+' không khớp đại lượng từ đề. Kiểm tra đơn vị và phép quy đổi từ '+v[key]+' '+expected.symbol+'.');
        }
      }
      const matches=clause.matchAll(new RegExp('(?<![\\p{L}\\d])(?:'+term+')\\s*(?:=|là|bằng|đạt|dài|:)\\s*([−-]?\\d+(?:[.,]\\d+)?)\\s*(?:'+suffix+')(?![\\p{L}\\d/])','giu'));
      for(const m of matches){
        // The RHS belongs to the entire expression, not its last operand.
        if(/(?:[+\-−×*/]| cộng| trừ| nhân| chia)\s*$/iu.test(clause.slice(0,m.index)))continue;
        if(/^\s*(?:[+×/*÷−-]|cộng|trừ|nhân|chia)/iu.test(clause.slice(m.index+m[0].length)))continue;
        const x=number(m[1]),precision=m[1].split(/[.,]/)[1]?.length??0;
        if(Math.abs(v[key]-x)>.5*10**-precision+1e-9)
          errors.add(m[0]+' khác kết quả tính từ đề ('+Number(v[key].toPrecision(7))+'). Kiểm tra đối tượng và đơn vị.');
      }
    }
    if(invalidEquation(source,clause))
      errors.add('Đẳng thức không đúng: '+clause.trim()+'. Tính lại trước khi hiển thị.');
  }
  return [...errors];
}

// Match nearby labels to real line endpoints. Perspective projections and
// ambiguous vertex assignments cannot prove a right angle on screen.
export function checkPlaneAngles(description:string,rows:unknown[][]){
  if(/phối cảnh|hình chiếu|không theo t[ỉỷ] lệ|hình khối|không vuông|chưa vuông/iu.test(description))return;
  const joints=new Map<string,number[]>();
  const lines=rows.filter(r=>r[0]==='line' && r.slice(1,5).every(Number.isFinite));
  for(const row of lines)for(const i of [1,3]){
    const pt=[Number(row[i]),Number(row[i+1])];
    joints.set(pt.join(),pt);
  }
  const distance=(p:number[],q:number[])=>Math.hypot(p[0]-q[0],p[1]-q[1]);
  const vertex=(key:string)=>{
    const labels=rows.filter(r=>r[0]==='text'&&String(r[3]).trim()===key);
    if(labels.length!==1)return;
    const p=[Number(labels[0][1]),Number(labels[0][2])];
    const near=[...joints.values()].filter(t=>distance(t,p)<36).sort((a,b)=>distance(p,a)-distance(p,b));
    if(near.length===1 || (near.length>1&&distance(p,near[1])-distance(p,near[0])>10))return near[0];
  };
  for(const m of description.matchAll(/(?:[Tt]am giác\s+|[Gg]óc\s+)([A-Z])([A-Z])([A-Z])\s+(?:là\s+)?(?:góc\s+)?vuông(?:\s+(?:tại|ở)\s+([A-Z]))?|([A-Z])([A-Z])\s*(?:⊥|vuông góc(?: với)?)\s*\6([A-Z])/gu)){
    if(m[1]&&!m[4]&&!/^[Gg]óc/.test(m[0]))continue;
    const center=m[4]||m[2]||m[6],ends=(m[1]?m.slice(1,4):m.slice(5,8)).filter(k=>k!==center);
    if(ends.length!==2)continue;
    const [a,b,c]=[ends[0],center,ends[1]].map(vertex);
    if(!a||!b||!c)continue;
    const connected=(x:number[],y:number[])=>lines.some(r=>{
      const p=[Number(r[1]),Number(r[2])],q=[Number(r[3]),Number(r[4])];
      return (distance(p,x)<2&&distance(q,y)<2)||(distance(p,y)<2&&distance(q,x)<2);
    });
    if(!connected(a,b)||!connected(b,c))continue;
    const cosine=((a[0]-b[0])*(c[0]-b[0])+(a[1]-b[1])*(c[1]-b[1]))/(distance(a,b)*distance(b,c));
    if(Math.abs(cosine)>.035)throw Error('Góc tại '+center+' không vuông như lời giảng. Dựng hai cạnh vuông góc bằng cùng một đỉnh.');
  }
}

// An equation may be split into individual SVG captions. Join only adjacent
// centred tokens on the same baseline, never unrelated columns or axes.
export function visualEquations(rows:unknown[][]) {
  const labels=rows.filter(r=>r[0]==='text'&&Number.isFinite(r[1])&&Number.isFinite(r[2]));
  const equations:string[]=[];
  for(const mark of labels.filter(t=>String(t[3]).trim()==='=')){
    const line=labels.filter(t=>Math.abs(Number(t[2])-Number(mark[2]))<5)
      .sort((a,b)=>Number(a[1])-Number(b[1]));
    const j=line.indexOf(mark);
    if(j!==3||line.length!==5)continue;
    const words=line.map(t=>String(t[3]).trim());
    if(!/^[+−×÷*-]$/u.test(words[1])||!/^\d+(?:[.,]\d+)?$/u.test(words[0])||
       !/^\d+(?:[.,]\d+)?$/u.test(words[2])||!/^\d+(?:[.,]\d+)?(?:\s*\p{L}+)?$/u.test(words[4]))continue;
    equations.push(words.join(' '));
  }
  return equations;
}
