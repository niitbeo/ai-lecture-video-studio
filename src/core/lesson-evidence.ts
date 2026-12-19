import {lessonCalculations} from './lesson-calculations';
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

// Only compare explicit assertions with independently identified quantities.
export function factConflicts(source:string,lines:readonly string[]){
  const {values:v}=lessonCalculations(source);
  const unit=readBoxDimensions(source)?.unit;
  const errors=new Set<string>();
  const checks:[string,string,string][]=[
    ['tỷ lệ (?:tham gia|phản hồi|trả lời)(?: trong toàn khoa)?','responsePct','%|phần trăm'],
    ['I[₁1]','i1','A'],['I[₂2]','i2','A'],['(?:I|dòng điện) (?:tổng|toàn mạch)','current','A'],
    ['R(?:ₜđ|tđ)|điện trở tương đương','resistance','Ω|ôm'],
    ['A[_ ]?y|V[_ ]?A','Ay','kN'],['B[_ ]?y|V[_ ]?B','By','kN'],
    ['tốc độ thu hẹp','closingSpeed','km/h'],
    ['diện tích (?:thực tế|thật)','areaM2','m²|m2'],['công suất phòng','occPct','%'],
    ['điểm h[oò][aà] vốn','breakEven','sản phẩm'],
  ];
  if(unit)checks.push(['đường chéo đáy|AC','baseDiagonal',unit],['đường chéo không gian|AC[′\']','spaceDiagonal',unit]);
  for(const line of lines)for(const clause of line.normalize('NFC').split(/(?:[!;\n]|\.(?!\d))/)){
    if(example.test(clause)||clause.includes('?')||clause.trim().endsWith('sai'))continue;
    if(/tương phản|sRGB|#[a-f0-9]{6}|WCAG/iu.test(source) &&
      /phản xạ\s+(?:khoảng |tới |đến |gần |được )*\d+(?:[,.]\d+)?\s*(?:%|phần trăm)\s*(?:lượng )?ánh sáng/iu.test(clause) &&
      !/không (?:có nghĩa là |thể nói )?phản xạ|hệ số phản xạ|đo thực nghiệm/i.test(clause))
      errors.add('Độ chói tương đối sRGB không cho biết phần trăm ánh sáng phản xạ của vật liệu.');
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
      const matches=clause.matchAll(new RegExp('(?<![\\p{L}\\d])(?:'+term+')\\s*(?:=|là|bằng|đạt|:)\\s*([−-]?\\d+(?:[.,]\\d+)?)\\s*(?:'+suffix+')(?![\\p{L}\\d/])','giu'));
      for(const m of matches){
        // The RHS belongs to the entire expression, not its last operand.
        if(/(?:[+\-−×*/]| cộng| trừ| nhân| chia)\s*$/iu.test(clause.slice(0,m.index)))continue;
        const x=number(m[1]),precision=m[1].split(/[.,]/)[1]?.length??0;
        if(Math.abs(v[key]-x)>.5*10**-precision+1e-9)
          errors.add(m[0]+' khác kết quả tính từ đề ('+Number(v[key].toPrecision(7))+'). Kiểm tra đối tượng và đơn vị.');
      }
    }
    const match=clause.match(/^\s*(?:[\p{L}\s]{0,30}[:=]\s*)?(-?\d+(?:[.,]\d+)?)\s*([+×*÷−-])\s*(-?\d+(?:[.,]\d+)?)\s*=\s*(-?\d+(?:[.,]\d+)?)\s*(?:[%\p{L}²³]+)?\s*$/u);
    if(match){
      const a=number(match[1]),b=number(match[3]),c=number(match[4]);
      const result=match[2]==='+'?a+b:/[×*]/.test(match[2])?a*b:match[2]==='÷'?a/b:a-b;
      if(!Number.isFinite(result)||Math.abs(result-c)>1e-9*Math.max(1,Math.abs(result)))
        errors.add('Đẳng thức không đúng: '+match[0].trim()+'. Tính lại trước khi hiển thị.');
    }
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
