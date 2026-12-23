import {readBoxDimensions} from './box-diagonal';
import {decimalPointNotation,numericLiteral,readLessonNumber} from './lesson-number';
// Model-proposed operations are data. Only these operations run in Studio.
// Intermediate values stay numeric. Formatting happens only on output.
export type Quantities = Record<string,number>;
function finite(n:number) {
  if(!Number.isFinite(n) || Math.abs(n)>Number.MAX_SAFE_INTEGER)throw Error('Giá trị ngoài miền tính toán.');
  return n;
}
type UnitLedger=Readonly<Record<string,{unit:string}>>;
// Only the caller's ledger can type an operand. A literal or a presentation
// index is untyped: its value alone cannot identify the quantity it denotes.
function resultUnit(op:string,a?:string,b?:string){
  if(op==='parallel'&&[a,b].some(unit=>unit&&unit!=='Ω'))
    throw Error('Phép ghép điện trở song song cần hai điện trở tính bằng Ω.');
  if(!a||!b)return;
  if(['+','-','%','hypot','parallel'].includes(op)){
    if(a!==b)throw Error('Khác đơn vị '+a+' và '+b+'. Cần quy đổi trước khi tính.');
    return op==='%'?'%':a;
  }
  if(op==='/'){
    if(a===b)return '1';
    if(b==='1')return a;
    if(a==='V'&&b==='Ω')return 'A';
    if(a==='V'&&b==='A')return 'Ω';
    if(a==='kN·m'&&b==='m')return 'kN';
    if(a==='km'&&b==='km/h')return 'giờ';
    if(a==='đồng'&&b==='đồng/sp')return 'sp';
    if(a==='đồng'&&b==='sp')return 'đồng/sp';
    if(a===b+'²')return b;
  }
  if(op==='*'){
    if(a===b&&['cm','m','km'].includes(a))return a+'²';
    if(a==='1')return b;
    if(b==='1')return a;
    if((a==='km/h'&&b==='giờ')||(b==='km/h'&&a==='giờ'))return 'km';
    if((a==='kN'&&b==='m')||(b==='kN'&&a==='m'))return 'kN·m';
    if((a==='đồng/sp'&&b==='sp')||(b==='đồng/sp'&&a==='sp'))return 'đồng';
  }
}
export function calculateSteps(initial:Quantities, steps:unknown, evidence:string,ledger:UnitLedger={}){
  const values=new Map(Object.entries(initial));
  if(!Array.isArray(steps)||steps.length>32)throw Error('Cần mảng phép tính, tối đa 32 bước.');
  const units=new Map(Object.entries(ledger).filter(([key])=>values.has(key)).map(([key,f])=>[key,f.unit]));
  // Never authorize fragments of a grouped amount, a hex colour or an
  // identifier as operands. Equality checks use the same number reader.
  const tokens=evidence.match(new RegExp('(?<![\\p{L}\\d.#,−-])[-−]?'+numericLiteral+'(?!\\d|[.,]\\d)','gu'))??[];
  const numbers=new Set(tokens.map(s=>readLessonNumber(s,decimalPointNotation(evidence,[s]))));
  for(const value of values.values())numbers.add(value);
  const operand=(key:unknown)=>{
    if(typeof key==='string' && values.has(key))return finite(values.get(key)!);
    if(typeof key==='number' && (numbers.has(key)||[0,1,2,10,100,1000].includes(key)))return finite(key);
    throw Error('Toán hạng thiếu căn cứ trong đề hoặc lời giảng: '+String(key).slice(0,32));
  };
  for(const row of steps){
    if(!Array.isArray(row)||row.length!==4)throw Error('Dùng [tên, phép, a, b].');
    const [id,op,left,right]=row;
    if(typeof id!=='string'|| !/^[a-zA-Z][a-zA-Z0-9_]{0,35}$/.test(id)||values.has(id))throw Error('Tên biến không hợp lệ hoặc trùng.');
    const a=operand(left),b=operand(right);
    const unit=resultUnit(op,units.get(left),units.get(right));
    let v:number;
    switch(op){
      case '+':v=a+b;break;
      case '-':v=a-b;break;
      case '*':v=a*b;break;
      case '/':v=a/b;break;
      case '%':v=100*a/b;break;
      case 'hypot':v=Math.hypot(a,b);break;
      case 'parallel':v=a>0&&b>0?1/(1/a+1/b):NaN;break;
      default:throw Error('Phép tính không hỗ trợ.');
    }
    values.set(id,finite(v));
    if(unit)units.set(id,unit);
  }
  return Object.fromEntries(values) as Quantities;
}

// Recognize only complete, unambiguous single-model inputs. All subjects
// can additionally use the checked operations above, independent of routing.
export function lessonCalculations(raw:string){
  const source=raw.normalize('NFC');
  const values:Quantities={};
  const models:Record<string,Record<string,unknown>>={};
  if(!source || source.length>8000)return {values,models};
  const number=(re:RegExp)=>{
    const hits=Array.from(source.matchAll(re));
    return hits.length===1?Number(hits[0][1].replace(',','.')):NaN;
  };
  // A single explicit quantity per role. Never splice the end of a
  // decimal into a count and never select one of two conflicting examples.
  const count=(prefix:string,suffix:string)=>{
    const re=new RegExp('(?<![\\p{L}\\d.,−-])(?:'+prefix+')(\\d{1,3}(?:[. \\u00a0\\u202f]\\d{3})+|\\d+)\\s*(?:'+suffix+')(?!\\p{L})','giu');
    const hits=[...source.matchAll(re)];
    if(hits.length!==1)return NaN;
    const n=Number(hits[0][1].replace(/[.\s]/gu,''));
    return Number.isSafeInteger(n)?n:NaN;
  };
  const amount=(role:string,tail='')=>count('(?:'+role+')\\s*(?:(?:là|bằng|:|=)\\s*)?', '(?:đồng|VND)'+tail);
  const positive=(...a:number[])=>a.every(v=>v>0 && Number.isFinite(v) && v<1e12);
  const add=(q:Quantities)=>{
    if(Object.values(q).every(v=>Number.isFinite(v)&&Math.abs(v)<=Number.MAX_SAFE_INTEGER))Object.assign(values,q);
  };
  const resistors=[...source.matchAll(/(?<![\d.,-])(\d+(?:[.,]\d+)?)\s*(?:Ω|ôm)(?![\p{L}·])/giu)];
  const ohms=resistors.map(m=>Number(m[1].replace(',','.')));
  const roles=resistors.map(m=>source.slice(0,m.index).match(/\bR[_ ]?([12₁₂])\s*(?:=|:|là|bằng)?\s*$/iu)?.[1]?.replace('₁','1').replace('₂','2'));
  if(roles[0]==='2'&&roles[1]==='1')ohms.reverse();
  const volts=number(/(?<![\d.,-])(\d+(?:[.,]\d+)?)\s*(?:V\b|vôn)/giu);
  const consistentRoles=roles.every(r=>!r)||new Set(roles.filter(Boolean)).size===2;
  if(consistentRoles&&/song song|parallel/iu.test(source)&&!/nối tiếp|hỗn hợp|xoay chiều|điện trở trong/iu.test(source)&&ohms.length===2&&positive(...ohms,volts)){
    const [r1,r2]=ohms, i1=volts/r1,i2=volts/r2;
    add({volts,r1,r2,i1,i2,current:i1+i2,resistance:1/(1/r1+1/r2)});
    models['PhysicsViz.parallelCircuit']={volts,r1,r2};
  }
  const span=number(/(?:dài|nhịp)\s*(\d+(?:[.,]\d+)?)\s*m\b/giu);
  const load=number(/(?<![\d.,-])(\d+(?:[.,]\d+)?)\s*kN\b/giu);
  const at=number(/cách\s+(?:gối\s+)?A\s*(\d+(?:[.,]\d+)?)\s*m\b/giu);
  if(/dầm/iu.test(source)&&/gối khớp A/iu.test(source)&&/con lăn B/iu.test(source)&&/hướng xuống/iu.test(source)&&
     !/phân bố|ngàm|xiên/iu.test(source)&&positive(span,load,at)&&at<span){
    const By=load*at/span;
    add({span,load,at,By,Ay:load-By,momentA:load*at,momentB:load*(span-at)});
    models['CivilViz.pointLoadBeam']={length:span,load,at};
  }
  const price=amount('giá bán');
  const variable=amount('biến phí|chi phí biến đổi');
  const fixed=amount('định phí|chi phí cố định');
  const quantity=count('bán\\s+','sản phẩm');
  if(positive(price,variable,fixed)&&price>variable&&!/đa sản phẩm|nhiều loại|phi tuyến/iu.test(source)){
    const margin=price-variable;
    add({price,variable,fixed,margin,breakEven:fixed/margin});
    if(positive(quantity)){
      add({quantity,revenue:quantity*price,cost:fixed+quantity*variable,profit:quantity*margin-fixed});
      models['FinanceViz.breakEven']={price,variable,fixed,quantity,unit:'đồng'};
    }
  }
  const totalRooms=count('','phòng khả dụng'),soldRooms=count('bán (?:được )?','phòng');
  const roomRevenue=amount('thu',' tiền phòng');
  if(/một đêm|1 đêm/iu.test(source)&&positive(totalRooms,soldRooms,roomRevenue)&&soldRooms<=totalRooms){
    add({totalRooms,soldRooms,roomRevenue,occPct:100*soldRooms/totalRooms,adr:roomRevenue/soldRooms,revpar:roomRevenue/totalRooms});
    models['HospitalityViz.revparKpi']={totalRooms,soldRooms,roomRevenue,unit:'đồng'};
  }
  const vehicles=Array.from(source.matchAll(/mốc\s*(-?\d+(?:[.,]\d+)?)\s*km\b[^.!?;]{0,32}?chạy\s*(\d+(?:[.,]\d+)?)\s*km\/h/giu),
    m=>[Number(m[1].replace(',','.')),Number(m[2].replace(',','.'))]);
  if(vehicles.length===2&&/cùng chiều/iu.test(source)&&/thẳng đều/iu.test(source)&&!/gia tốc|ngược chiều|xuất phát sau|khởi hành sau/iu.test(source)){
    const [[x1,v1],[x2,v2]]=vehicles,duration=(x2-x1)/(v1-v2);
    if(positive(duration,v1,v2)){
      add({x1,x2,v1,v2,duration,meeting:x1+duration*v1,closingSpeed:Math.abs(v1-v2)});
      models['PhysicsViz.linearMotion']={x1,x2,v1,v2,duration,distanceUnit:'km',timeUnit:'giờ'};
    }
  }
  const box=readBoxDimensions(source);
  if(box){
    const [a,b,h]=box.edges;
    add({a,b,h,baseDiagonal:Math.hypot(a,b),spaceDiagonal:Math.hypot(a,b,h)});
  }
  const lengthM=number(/dài\s*(\d+(?:[.,]\d+)?)\s*m\b/giu),widthM=number(/rộng\s*(\d+(?:[.,]\d+)?)\s*m\b/giu);
  if(/chữ nhật/iu.test(source)&&/bản vẽ/iu.test(source)&&positive(lengthM,widthM)){
    add({lengthM,widthM,areaM2:lengthM*widthM});
    for(const m of source.matchAll(/\b1\s*:\s*([1-9]\d{0,6})(?!\d|[.,]\d)/gu)){
      const k=Number(m[1]),l=100*lengthM/k,w=100*widthM/k;
      add({['lengthCm_'+k]:l,['widthCm_'+k]:w,['areaCm2_'+k]:l*w});
    }
  }
  if(/tìm kiếm nhị phân/iu.test(source)&&/chỉ số từ 0/iu.test(source)&&/làm tròn xuống/iu.test(source)&&/bao gồm cả hai đầu/iu.test(source)){
    const arrays=[...source.matchAll(/\[(-?\d+(?:,\s*-?\d+)+)\]/gu)];
    if(arrays.length===1){
      const a=arrays[0][1].split(',').map(Number);
      if(a.every((v,i)=>Number.isSafeInteger(v)&&(!i||v>a[i-1])))for(const m of source.matchAll(/tìm\s+(?:số\s+)?(\d+)\b/giu)){
        let lo=0,hi=a.length-1,step=0;
        while(lo<=hi){
          const mid=Math.floor((lo+hi)/2);
          add({['mid_'+m[1]+'_'+(++step)]:mid});
          if(a[mid]===+m[1])break;
          if(a[mid]<+m[1])lo=mid+1;else hi=mid-1;
        }
      }
    }
  }
  const respondents=count('','(?:người|sinh viên) (?:tự nguyện |đã )?trả lời');
  const population=count('có (?:tất cả |tổng cộng )?','sinh viên(?! (?:tự nguyện |đã )?trả lời)');
  const votes=count('','(?:người|sinh viên) (?:cho biết )?thích');
  if(positive(population,respondents,votes)&&votes<=respondents&&respondents<=population)
    add({respondents,population,votes,samplePct:100*votes/respondents,respondentSharePct:100*respondents/population});
  const parents=source.match(/\b([A-Za-z]{2})\s*[×x]\s*([A-Za-z]{2})\b/u);
  if(parents&&/giao tử/iu.test(source)&&/xác suất bằng nhau/iu.test(source)&&/độc lập/iu.test(source)&&
    !/không độc lập|liên kết giới tính/iu.test(source)&&new Set((parents[1]+parents[2]).toLowerCase()).size===1){
    const offspring=[...parents[1]].flatMap(x=>[...parents[2]].map(y=>x+y));
    const dominant=parents[1][0].toUpperCase();
    add({homoDominant:offspring.filter(x=>x===dominant.repeat(2)).length,
      heterozygous:offspring.filter(x=>x[0]!==x[1]).length,homoRecessive:offspring.filter(x=>x===dominant.toLowerCase().repeat(2)).length});
    models['BioMedViz.punnettSquare']={parents:parents.slice(1)};
  }
  return {values,models};
}

export function calculationBrief(source:string) {
  const {values}=lessonCalculations(source);
  return Object.keys(values).length?'\nKết quả tính từ đề bằng chương trình. Giữ đúng đơn vị gốc. Chỉ dùng dữ kiện phù hợp với bước hiện tại, không tiết lộ đáp án sớm. '+JSON.stringify(values):'';
}

// Reconstruct the trace only for the stated, inclusive, zero-based model.
// Do not execute supplied code or replace examples copied from courseware.
export function binarySearchReplay(source:string,narration:string){
  if(/\bdef\s|\bfunction\s|\breturn\b|\b(?:Java|JavaScript|TypeScript|Rust|C\+\+)\b|mã giả|đệ quy/iu.test(source))return;
  const {values}=lessonCalculations(source);
  const arr=source.match(/\[(-?\d+(?:,\s*-?\d+)+)\]/u)?.[1].split(',').map(Number);
  if(!arr)return;
  const keys=Object.keys(values).filter(k=>/^mid_\d+_1$/.test(k));
  const targets=keys.map(k=>Number(k.split('_')[1])).filter(n=>Number.isSafeInteger(n)&&narration.match(/-?\d+/g)?.includes(String(n)));
  if(!targets.length||targets.length>4)return;
  const lines=[
    'def binary_search(a, x):',
    '  low, high = 0, len(a)-1',
    '  while low <= high:',
    '    mid = (low+high)//2',
    '    if a[mid] == x: return mid',
    '    if a[mid] < x: low = mid+1',
    '    else: high = mid-1',
    '  return -1',
  ];
  const steps:{line:number;vars:Record<string,number>}[]=[];
  for(const x of targets){
    let low=0,high=arr.length-1;
    steps.push({line:1,vars:{x,low,high}});
    for(let i=1;low<=high;i++){
      const mid=values['mid_'+x+'_'+i];
      if(mid!==Math.floor((low+high)/2))return;
      steps.push({line:3,vars:{x,low,high,mid}});
      if(arr[mid]===x){
        steps.push({line:4,vars:{x,mid,return:mid}});
        break;
      }
      const right=arr[mid]<x;
      if(right)low=mid+1;else high=mid-1;
      steps.push({line:right?5:6,vars:{x,low,high}});
    }
    if(low>high)steps.push({line:7,vars:{x,return:-1}});
  }
  return {title:'Python · binary_search',lines,steps};
}
