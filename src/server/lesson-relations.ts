import {computeRelativeLuminance,parseHexColor,computeWcagContrast} from '@/core/domain-validators';
import type {GenerateH5Input} from './h5-generator';

type Row=(number|string)[];
const text=(x:number,y:number,s:string,color='ink',size=25):Row=>['text',x,y,s,color,size];
const line=(x:number,y:number,u:number,v:number,c='ink',width=3):Row=>['line',x,y,u,v,c,width];
const fmt=(n:number)=>n.toLocaleString('vi-VN',{maximumSignificantDigits:6});
const number=(n:number)=>n.toLocaleString('vi-VN',{maximumFractionDigits:3});

// A teaching operation, not the topic or the order of the slide, selects
// the projection. Only use values recovered independently from the brief.
export function relationDraft(input:GenerateH5Input,engine:string|undefined,v:Record<string,number>,steps:string[]){
  const {title,narration:s}=input.beat;
  const task=title+' '+s;
  const names=(n:number)=>[String(n),fmt(n)].some(x=>new RegExp('(?<![0-9])'+x.replaceAll('.','\\.')+'(?![0-9])').test(s));
  if(!engine && /độ chói|luminance/iu.test(task) && /trục|khoảng cách|cách #/iu.test(task)){
    const codes=[...new Set(s.toUpperCase().match(/#[\dA-F]{6}\b/g)??[])];
    if(codes.length===1&&/nền trắng/iu.test(input.lessonPrompt??''))codes.push('#FFFFFF');
    if(codes.length!==2)return;
    const [a,b]=codes.map(hex=>({hex,L:computeRelativeLuminance(parseHexColor(hex)!)})).sort((a,b)=>a.L-b.L);
    const x=(n:number)=>52+496*n,lo=x(a.L),hi=x(b.L);
    if(hi-lo<64)return;
    const mark=(p:typeof a,top:boolean)=>{
      const t=x(p.L),u=Math.max(146,Math.min(454,t)),y=top?78:267;
      return [line(t,185,t,top?111:237,'teal'),['circle',t,185,9,'teal','ink'],
        text(u,y,p.hex+' · '+number(p.L),'ink',24)];
    };
    return {steps,layers:[
      [line(52,185,548,185),...Array.from({length:11},(_,i)=>line(x(i/10),179,x(i/10),193,'ink',2)),
        text(51,216,'0'),text(549,216,'1'),text(300,28,'Độ chói tương đối')],
      [...mark(a,true),...mark(b,false),line(lo,135,hi,135,'accent',6),line(hi,127,hi,143,'accent'),
        text((lo+hi)/2,107,'ΔL ≈ '+number(b.L-a.L),'accent',21)],
      [text(300,327,'('+number(b.L)+' + 0,05) / ('+number(a.L)+' + 0,05)'),
        text(300,375,'Tương phản ≈ '+computeWcagContrast(a.hex,b.hex).ratio.toLocaleString('vi-VN',{maximumFractionDigits:2})+' : 1','teal',28)]]};
  }
  if((!engine||engine==='SketchViz.drawDimensionLine') && v.at>0&&v.span>v.at && v.load>0 &&
    /tỷ lệ|tỉ lệ|phân tải|truyền về/iu.test(task)&&[v.Ay,v.By,v.load].every(names)){
    const t=64+472*v.at/v.span;
    if(t<110||t>490)return;
    return {steps,options:engine?{x1:64,y1:42,x2:536,y2:42,label:fmt(v.span)+' m'}:undefined,layers:[
      [text(110,97,'Cách A'),text(490,97,'Cách B'),line(64,137,t,137,'accent',12),line(t,137,536,137,'teal',12),
       line(t,114,t,157),text(105,181,fmt(v.at)+' m'),text(495,181,fmt(v.span-v.at)+' m')],
      [text(300,229,'Phần tải theo tay đòn đối diện','ink',23),
       ['rect',64,265,536-t,42,'teal','ink',0],['rect',600-t,265,t-64,42,'accent','ink',0]],
      [text(152,356,'A · '+fmt(v.Ay)+' / '+fmt(v.load),'teal',27),text(448,356,'B · '+fmt(v.By)+' / '+fmt(v.load),'accent',27)]]};
  }
  if(engine)return;
  // Visualize the two substitutions independently. A current through one
  // branch is not the total, so don't substitute an equivalent circuit.
  if([v.volts,v.r1,v.r2,v.i1,v.i2].every(n=>n>0&&n<10000&&names(n)&&Number(n.toPrecision(6))===n)
    && /định luật [ôo]m|I[₁1].*I[₂2]/iu.test(task) && !/kiểm (?:tra|chứng)|tổng dòng/iu.test(title)){
    const branch=(x:number,r:number,i:number,c:string)=>[
      line(300,79,x,140,c),text(x,177,fmt(r)+' Ω',c,29),
      text(x,239,fmt(v.volts)+' V / '+fmt(r)+' Ω','ink',24),
      line(x-92,278,x+92,278,c),text(x,335,fmt(i)+' A',c,36)];
    return {steps,layers:[[text(300,41,'U = '+fmt(v.volts)+' V','ink',32)],
      branch(146,v.r1,v.i1,'teal'),branch(454,v.r2,v.i2,'accent')]};
  }
  // Pythagorean dissection in squared units, after the angle has
  // already been established. Only show exact integer equalities.
  if([v.a,v.b,v.h,v.baseDiagonal,v.spaceDiagonal].every(n=>Number.isInteger(n)&&n>0&&n<=999)
    && /bình phương|căn bậc hai/iu.test(s)&&!/trừ|kiểm chứng/iu.test(task)
    && /đường chéo|tam giác/iu.test(task)){
    const space=/không gian|AC[′’']|AC phẩy/iu.test(task);
    const [a,b,d]=space?[v.baseDiagonal,v.h,v.spaceDiagonal]:[v.a,v.b,v.baseDiagonal];
    if([a,b,d].every(names)&&a*a+b*b===d*d){
      const parts=[a,b].map((n,i)=>{
        const x=i?452:148,w=177*n/Math.max(a,b),color=i?'teal':'accent';
        return [['rect',x-w/2,124-w/2,w,w,'soft',color,0],
         text(x,252,fmt(n)+'² = '+fmt(n*n),color,25)];
      });
      return {steps,layers:[parts[0],[text(300,125,'+','ink',34),...parts[1]],
        [line(50,294,550,294),text(300,350,'√('+fmt(a*a)+' + '+fmt(b*b)+') = '+fmt(d),'ink',31)]]};
    }
  }
  if(!engine&&input.h5Mode==='opening-intro'&&/h[oò][aà] vốn/iu.test(s)&&/giá|bán/iu.test(s)&&
     /đồng/iu.test(s)&&/tháng/iu.test(s)&&v.price>v.variable&&v.fixed>0&&v.quantity>0&&
     [v.price,v.variable,v.fixed,v.quantity].every(n=>Number.isInteger(n)&&names(n))){
    return {steps,layers:[
      [text(298,42,'Một sản phẩm'),line(302,102,302,215),text(145,120,'Giá bán'),text(145,182,number(v.price)+' đ','teal',32),
       text(452,120,'Biến phí'),text(452,182,number(v.variable)+' đ','accent',32)],
      [line(48,239,552,239),text(300,288,'Định phí · '+number(v.fixed)+' đ/tháng')],
      [text(300,365,'Bán '+number(v.quantity)+' sản phẩm thì sao?','teal',29)]]};
  }
  if(!engine&&v.totalRooms>v.soldRooms&&v.soldRooms>0&&v.roomRevenue>0&&
     [v.soldRooms,v.totalRooms,v.roomRevenue].every(names)&&/phòng/iu.test(s)){
    if(input.h5Mode==='opening-intro'&&v.totalRooms<=100&&Number.isInteger(v.totalRooms)&&Number.isInteger(v.soldRooms)){
      const ideal=Math.ceil(Math.sqrt(v.totalRooms*1.7));
      const cols=[ideal,ideal-1,ideal+1,ideal-2].find(n=>n>=2&&v.totalRooms%n===0)??ideal;
      const rows=Math.ceil(v.totalRooms/cols);
      const w=Math.min(55,493/cols),h=Math.min(48,222/rows);
      return {steps,layers:[
        [text(300,32,fmt(v.totalRooms)+' phòng khả dụng'),...Array.from({length:v.totalRooms},(_,i)=>
          ['rect',300-cols*w/2+i%cols*w,184-rows*h/2+Math.floor(i/cols)*h,w-5,h-5,i<v.soldRooms?'teal':'soft','ink',3])],
        [['rect',128,312,24,24,'teal','ink',3],text(318,324,fmt(v.soldRooms)+' phòng đã bán')],
        [text(300,377,'Doanh thu · '+number(v.roomRevenue)+' đ')]]};
    }
    if(/ADR/iu.test(s)&&/RevPAR/iu.test(s)&&/chia|mẫu số/iu.test(s)&&
       [v.adr,v.revpar].every(n=>Number.isInteger(n)&&names(n))&&
       v.adr*v.soldRooms===v.roomRevenue&&v.revpar*v.totalRooms===v.roomRevenue){
      const branch=(x:number,n:number,k:string,rate:number,name:string,c:string)=>[
        line(300,86,x,144,c,4),text(x,185,'÷ '+fmt(n)+' phòng'),text(x,225,name),text(x,282,k,c,30),text(x,347,number(rate)+' đ',c,29)];
      return {steps,layers:[[text(300,40,'Doanh thu · '+number(v.roomRevenue)+' đ','ink',31),...branch(142,v.soldRooms,'ADR',v.adr,'đã bán','teal')],
        branch(458,v.totalRooms,'RevPAR',v.revpar,'khả dụng','accent')]};
    }
  }
  // Compare fractions on their own denominators. Keep the full fraction
  // outside the track to avoid truncating a potentially significant digit.
  if(v.votes>0&&v.votes<=v.respondents&&v.respondents<v.population&&
    [v.votes,v.respondents,v.population].every(names)&&/tỷ lệ|tỉ lệ|mẫu số|%/iu.test(task)&&!s.includes('?')){
    if(!/video/iu.test(input.lessonPrompt??'')||!/khoa/iu.test(input.lessonPrompt??''))return;
    if(/chưa thể kết luận|thiếu căn cứ|chưa đủ (?:căn cứ|dữ liệu)/iu.test(s)&&/toàn khoa/iu.test(s)&&
       Number.isInteger(v.samplePct)&&names(v.samplePct)){
      const part=fmt(v.votes)+' / '+fmt(v.respondents)+' = '+fmt(v.samplePct)+'%';
      if(/kiểm (?:tra|chứng)|kết luận|tổng kết/iu.test(title)&&Number.isInteger(v.respondentSharePct)&&names(v.respondentSharePct)){
        return {steps,layers:[
          [text(300,34,'Trong nhóm trả lời'),text(300,91,part,'teal',32),line(70,139,530,139),text(300,192,'Người tham gia / toàn khoa'),text(300,250,fmt(v.respondents)+' / '+fmt(v.population),'accent',29)],
          [text(300,300,'= '+fmt(v.respondentSharePct)+'%','accent',30)],
          [text(300,346,'Chưa biết tỷ lệ thích video toàn khoa')]]};
      }
      return {steps,layers:[
        [line(297,46,297,313),text(148,63,'Nhóm trả lời'),text(148,138,fmt(v.votes)+' / '+fmt(v.respondents)),text(148,236,fmt(v.samplePct)+'%','teal',46)],
        [text(450,63,'Toàn khoa'),text(450,138,'? / '+fmt(v.population)),text(450,236,'?','accent',46)],
        [text(300,357,'Chưa đủ căn cứ để suy rộng')]]};
    }
    const fraction=(name:string,y:number,n:number,d:number,c:string)=>[
      text(300,y,name),['rect',44,y+32,512,38,'soft','ink',4],
      ['rect',44,y+32,512*n/d,38,c,'none',3],
      text(300,y+109,fmt(n)+' / '+fmt(d)+(Number.isInteger(100*n/d)?'   =   ':'   ≈   ')+fmt(100*n/d)+'%',c,28)];
    return {steps,layers:[fraction('Thích video / người trả lời',32,v.votes,v.respondents,'teal'),
      fraction('Trả lời / toàn khoa',212,v.respondents,v.population,'accent'),
      [text(300,378,'Hai mẫu số khác nhau','ink',23)]]};
  }
  if(/đồng|VND|đ\//iu.test(input.lessonPrompt??'')&&v.price>v.variable&&v.variable>0&&v.margin>0&&[v.price,v.variable,v.margin].every(names) &&
    /đảm phí|biến phí|lãi góp/iu.test(task)&&!s.includes('?')){
    const end=46+508*v.variable/v.price;
    return {steps,layers:[
      [text(300,36,'Giá bán mỗi sản phẩm'),text(300,91,fmt(v.price)+' đ','ink',36),
        ['rect',46,139,508,65,'paper','ink',6]],
      [['rect',46,139,end-46,65,'accent','none',4],text(152,270,'Biến phí'),text(152,329,fmt(v.variable)+' đ','accent',28)],
      [['rect',end,139,554-end,65,'teal','none',4],text(450,270,'Số dư đảm phí'),text(450,329,fmt(v.margin)+' đ','teal',28)]]};
  }
  if(/Aa\s*[×x*]\s*Aa/u.test(input.lessonPrompt??'')&&v.homoDominant===1&&v.heterozygous===2&&v.homoRecessive===1&&
      /giao tử/iu.test(task)&&/Aa/u.test(s)&&/1\s*(?:trên|phần|\/)\s*2|50%|một phần hai/iu.test(s)&&!/AA|aa/u.test(s)){
    if(/cán cân|đĩa cân/iu.test(s)&&/xác suất/iu.test(s)){
      const pan=(x:number,allele:string,c:string)=>[
        line(x,119,x-85,261,c),line(x,119,x+85,261,c),line(x-92,261,x+92,261,c,8),
        text(x,224,allele,c,35),text(x,305,'1 / 2',c,28)];
      return {steps,layers:[
        [text(300,34,'Aa · Xác suất giao tử'),line(300,118,300,292),line(234,292,366,292),
         line(123,118,477,118,'ink',8),['circle',300,118,12,'soft','ink']],
        [...pan(123,'A','teal'),...pan(477,'a','accent')],
        [text(300,367,'Minh họa xác suất, không đo khối lượng','ink',23)]]};
    }
    return {steps,layers:[
      [text(300,27,'Mỗi cơ thể bố mẹ'),['circle',300,102,46,'soft','ink'],text(300,102,'Aa','ink',34)],
      [line(267,136,146,228,'accent',4),line(333,136,454,228,'teal',4),
       ...[118,482].flatMap((x,i)=>[['circle',x,268,46,'paper',i?'teal':'accent'],text(x,268,i?'a':'A',i?'teal':'accent',38)])],
      [text(118,365,'1 / 2'),text(482,365,'1 / 2'),text(300,268,'Giao tử')]]};
  }
  if([v.i1,v.i2,v.current,v.resistance].every(n=>n>0&&Number(n.toPrecision(6))===n)&&v.volts>0&&v.r1>0&&v.r2>0&&[v.volts,v.current,v.i1,v.i2].every(names)&&
    /kiểm (?:chứng|tra)|đối chiếu|khớp|tổng kết/iu.test(task)&&!s.includes('?')){
    const branch=(y:number,i:number)=>{
      const amps=i?v.i2:v.i1,ohms=i?v.r2:v.r1;
      const color=i?'teal':'accent';
      return [text(121,y,fmt(ohms)+' Ω'),line(228,y,228+228*amps/Math.max(v.i1,v.i2),y,color,14),text(528,y,fmt(amps)+' A',color)];
    };
    return {steps,layers:[[text(300,32,'Cùng điện áp '+fmt(v.volts)+' V'),...branch(104,0)],
      [...branch(182,1),line(47,234,553,234)],
      [text(300,289,fmt(v.i1)+' A + '+fmt(v.i2)+' A = '+fmt(v.current)+' A','teal',30),
       text(300,362,fmt(v.volts)+' V / '+fmt(v.resistance)+(Number.isInteger(v.resistance)&&Number.isInteger(v.current)?' Ω = ':' Ω ≈ ')+fmt(v.current)+' A')]]};
  }
}
