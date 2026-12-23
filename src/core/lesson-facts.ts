import {solvedRelations} from './lesson-relations';
import {stickGroups} from './subject-models';
import {lessonCalculations,type Quantities} from './lesson-calculations';
import {computeWcagContrast} from './domain-validators';
import {readBoxDimensions} from './box-diagonal';

// Only the application creates values. The model can refer to keys, never
// submit a replacement ledger. Do not infer missing quantities as zero.
export interface LessonFact {
  value:number;
  unit:string;
  basis:string;
}
type Ledger=Record<string,LessonFact>;
const units:Record<string,string>={
  current:'A',i1:'A',i2:'A',volts:'V',r1:'Ω',r2:'Ω',resistance:'Ω',
  span:'m',at:'m',load:'kN',Ay:'kN',By:'kN',momentA:'kN·m',momentB:'kN·m',
  adr:'đồng/phòng bán',revpar:'đồng/phòng khả dụng',roomRevenue:'đồng',occPct:'%',
  totalRooms:'phòng',soldRooms:'phòng',price:'đồng/sp',variable:'đồng/sp',fixed:'đồng',
  margin:'đồng/sp',quantity:'sp',profit:'đồng',cost:'đồng',revenue:'đồng',breakEven:'sp',
  duration:'giờ',meeting:'km',x1:'km',x2:'km',v1:'km/h',v2:'km/h',closingSpeed:'km/h',
  population:'người',votes:'người',respondents:'người',samplePct:'%',respondentSharePct:'%',
  lengthM:'m',widthM:'m',areaM2:'m²',homoDominant:'ô/4',heterozygous:'ô/4',homoRecessive:'ô/4',
};
const basis:Record<string,string>={
  adr:'roomRevenue / soldRooms', revpar:'roomRevenue / totalRooms',occPct:'100 × soldRooms / totalRooms',
  samplePct:'100 × votes / respondents',respondentSharePct:'100 × respondents / population',
  margin:'price − variable',profit:'quantity × margin − fixed',breakEven:'fixed / margin',
  revenue:'quantity × price',cost:'fixed + variable × quantity',
  resistance:'r1 × r2 / (r1 + r2)',current:'i1 + i2',i1:'volts / r1',i2:'volts / r2',
  Ay:'load − By',By:'load × at / span',momentA:'load × at',momentB:'load × (span − at)',
  duration:'(x2 − x1) / (v1 − v2)',meeting:'x1 + v1 × duration',closingSpeed:'|v1 − v2|',
  baseDiagonal:'hypot(a,b)',spaceDiagonal:'hypot(a,b,h)',areaM2:'lengthM × widthM',
};
export function lessonFacts(raw:string, values:Quantities=lessonCalculations(raw).values):Ledger {
  const out:Ledger=Object.create(null);
  const source=raw.normalize('NFC');
  if(!source||source.length>8000)return out;
  const put=(name:string,value:number,unit:string,why:string)=>{
    if(Number.isFinite(value)&&Math.abs(value)<=Number.MAX_SAFE_INTEGER)out[name]={value,unit,basis:why};
  };
  const box=readBoxDimensions(source);
  for(const [name,value] of Object.entries(values)){
    const scale=/^(length|width|area)Cm2?_(\d+)$/.exec(name);
    if(scale)put(name,value,scale[1]==='area'?'cm²':'cm','1:'+scale[2]);
    else if(name.startsWith('mid_'))put(name,value,'chỉ số','floor((low+high)/2)');
    else if(box&&['a','b','h','baseDiagonal','spaceDiagonal'].includes(name))put(name,value,box.unit,basis[name]??'đề');
    else if(units[name])put(name,value,units[name],basis[name]??(/^(homo|hetero)/.test(name)?'4 tổ hợp đồng xác suất':'đề'));
  }
  if(values.margin>0&&Number.isFinite(values.breakEven)){
    for(const [scope,q] of [['breakEven',values.breakEven],['order',values.quantity]] as const){
      if(!Number.isFinite(q))continue;
      put(scope+'_revenue',q*values.price,'đồng',scope+' × price');
      put(scope+'_cost',values.fixed+q*values.variable,'đồng','fixed + '+scope+' × variable');
      put(scope+'_profit',scope==='breakEven'?0:q*values.margin-values.fixed,'đồng',scope+' × margin − fixed');
    }
  }
  if(/mỗi bó (?:gồm |có )?10 que/iu.test(source)){
    const groups=stickGroups(source,source);
    groups.forEach((total,i)=>put('sticks_'+(i+1),total,'que','nhóm '+(i+1)+' theo thứ tự đề'));
    if(groups.length===2)put('stickDifference',Math.abs(groups[0]-groups[1]),'que','|sticks_1 − sticks_2|');
  }
  const arrays=[...source.matchAll(/\[\s*(-?\d+(?:\s*,\s*-?\d+)+)\s*\]/gu)];
  if(arrays.length===1&&/chỉ số (?:bắt đầu )?từ 0|zero.based/iu.test(source)){
    const a=arrays[0][1].split(',').map(Number);
    if(a.length<=64&&!/hoán đổi|sắp xếp lại|đổi chỗ/iu.test(source))
      a.forEach((x,i)=>put('element_'+i,x,'','A['+i+']'));
  }
  if(/nền trắng|nền #fff(?:fff)?\b/iu.test(source)&&!/đổi nền|thay nền|nhiều nền|hai nền/iu.test(source)){
    for(const [color] of source.matchAll(/#[\da-f]{6}\b/giu)){
      if(color.toUpperCase()!=='#FFFFFF')put('contrast_'+color.slice(1).toUpperCase(),computeWcagContrast(color,'#ffffff').ratio,':1',color+' / #FFFFFF');
    }
  }
  const traits=/\b([A-Z]) quy định (?:hoa )?([\p{L}]+) trội hoàn toàn so với ([a-z]) quy định (?:hoa )?([\p{L}]+)/u.exec(source);
  if(traits&&traits[1].toLowerCase()===traits[3]&&source.match(/\b([A-Za-z]{2})\s*[×x]\s*([A-Za-z]{2})\b/u)?.[1][0].toUpperCase()===traits[1]&&values.homoRecessive!=null){
    put('recessivePct',25*values.homoRecessive,'%',traits[4]);
    put('dominantPct',100-25*values.homoRecessive,'%',traits[2]);
  }
  const years=[...new Set(Array.from(source.matchAll(/\b[12]\d{3}\b/g),m=>+m[0]))];
  if(/tư liệu|sử liệu|lịch sử|hồi ký/iu.test(source)&&years.length<=8&&/năm/iu.test(source)){
    years.sort((a,b)=>a-b);
    for(const [i,y] of years.entries())for(const z of years.slice(i+1))
      put('years_'+y+'_'+z,z-y,'năm',z+' − '+y);
  }
  const {slab,pool,circuit,triangle,regroup}=solvedRelations(source);
  if(slab){
    put('netArea',slab.area,'m²','Diện tích sàn trừ lỗ xuyên');
    put('netVolume',slab.volume,'m³','Diện tích thuần nhân chiều dày đã đổi về mét');
  }
  if(circuit){
    put('seriesResistance',circuit.r,'Ω','R₁ + R₂');
    put('seriesCurrent',circuit.i,'A','U / (R₁ + R₂)');
  }
  if(pool){
    put('pooledRate',pool.combined,'%','Tổng lượt tương tác / tổng lượt hiển thị × 100');
    put('meanRate',pool.mean,'%','Trung bình cộng hai tỷ lệ');
  }
  if(triangle)put('dotABAC',triangle.dot,'','AB · AC');
  if(regroup)put('remainder',regroup.start-regroup.remove,regroup.unit,'Số ban đầu trừ số lấy đi');
  return out;
}

export function factInstructions(facts:Ledger){
  const entries=Object.entries(facts);
  if(!entries.length)return '';
  return '\nDữ kiện đã tính từ đề, chỉ dùng cho đúng đại lượng và phạm vi. Trong narration, diagramLabels, visualConcept và animationAction hãy tham chiếu kết quả bằng {{tên}} thay vì tự tính. Chỉ thay số, ghi đơn vị bên ngoài. Không đọc tên biến. Không thêm biến khác.\n'+
    entries.map(([k,f])=>'{{'+k+'}} = '+formatFact(f)+' '+f.unit+' ('+f.basis+')').join('\n')+
    '\nTên, ký hiệu, đơn vị và đối tượng trên hình phải cùng nghĩa với lời. Chỉ dùng ẩn dụ nếu đã chỉ rõ giới hạn. Không tự thêm bước, giả thiết, cơ chế hoặc quan hệ nhân quả để minh họa.'+
    (facts.breakEven?'\nPhân biệt đúng mức hòa vốn (breakEven) và sản lượng bán đề cho (order). Gắn sản lượng ngay cạnh mỗi kết quả. Không thêm bút toán hoặc tài khoản kế toán nếu đề không yêu cầu.':'')+
    (facts.homoRecessive?'\nPhân biệt alen, giao tử mang alen, hợp tử và kiểu hình. Trong mọi trường mô tả hình, dùng ký hiệu alen trong ô giao tử trung tính. Không tô kiểu hình của đời con lên giao tử hoặc hạt. Ô phối hợp là khả năng, không đại diện cho các cá thể đã sinh.':'')+
    (facts.respondents?'\nPhân biệt tổng thể, người được mời và người trả lời. Nếu cách mời hoặc số được mời chưa cho thì nêu rõ chưa biết, không vẽ thêm. Không gọi tỷ số người trả lời trên tổng thể là tỷ lệ phản hồi trong số người được mời. Tự nguyện không tự xác định phương pháp chọn mẫu.':'');
}

export function formatFact(f:LessonFact){
  return f.value.toLocaleString('vi-VN',f.unit===':1'?{maximumFractionDigits:2}:{maximumSignificantDigits:10});
}

// Recognise only complete units. Never replace an unknown symbol by a
// convenient unit. Ratios, indices and expressions use separate checks.
const metricUnits:Record<string,[dimension:string,factor:number]>={
  mm:['length',.001],cm:['length',.01],dm:['length',.1],m:['length',1],km:['length',1000],
  'cm²':['area',.0001],'m²':['area',1],'km²':['area',1e6],
  'm/s':['speed',1],'km/h':['speed',1/3.6],
  'giờ':['time',3600],h:['time',3600],'phút':['time',60],'giây':['time',1],
  A:['current',1],mA:['current',.001],V:['voltage',1],mV:['voltage',.001],
  Ω:['resistance',1],'ôm':['resistance',1],kΩ:['resistance',1000],
  N:['force',1],kN:['force',1000],'N·m':['moment',1],'kN·m':['moment',1000],
  W:['power',1],kW:['power',1000],kg:['mass',1],g:['mass',.001],
};
const suffix=new RegExp('^\\s*('+Object.keys(metricUnits).sort((a,b)=>b.length-a.length).join('|')+')(?![\\p{L}\\p{N}/²³·])','u');
export function physicalUnit(text:string){
  const symbol=suffix.exec(text)?.[1];
  if(!symbol)return;
  const [dimension,factor]=metricUnits[symbol];
  return {symbol,dimension,factor};
}

// Resolve both channels before review, sanitization, narration and rendering.
// Preserve unrelated code examples containing braces.
export function bindLessonFacts<T extends object>(beat:T,facts:Ledger) {
  const missing=new Set<string>(),used=new Set<string>();
  const issues=new Set<string>();
  const bind=(s:string)=>s.replace(/\{\{\s*([a-zA-Z][\w]{0,40})\s*\}\}/g,(raw,k:string,index:number)=>{
    if(!Object.hasOwn(facts,k)){missing.add(k);return raw}
    const expected=physicalUnit(facts[k].unit);
    if(expected&&!/[+×*/÷−-]\s*$/u.test(s.slice(0,index))){
      const actual=physicalUnit(s.slice(index+raw.length));
      if(actual&&(actual.dimension!==expected.dimension||actual.factor!==expected.factor))
        issues.add('Dữ kiện '+k+' tính bằng '+expected.symbol+'. Không gắn trực tiếp đơn vị '+actual.symbol+' khi chưa quy đổi.');
    }
    used.add(k);
    return formatFact(facts[k]);
  });
  const copy:Record<string,unknown>={...beat} as Record<string,unknown>;
  for(const key of ['title','narration','visualConcept','animationAction','keyTakeaway','diagramLabels']){
    const v=copy[key];
    if(typeof v==='string')copy[key]=bind(v);
    else if(Array.isArray(v))copy[key]=v.map(x=>typeof x==='string'?bind(x):x);
  }
  return {beat:copy as T,used:[...used],missing:[...missing],issues:[...issues]};
}
