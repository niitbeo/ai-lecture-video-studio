import {proofDraft,typedDraft} from './proof-drawing';
import {spokenRelation} from './lesson-semantics';
import {verbPairs} from '@/core/lesson-program';
import {bindings} from '@/core/lesson-bindings';
import {reservedShot,projectRelation} from './lesson-projections';
import {relationDraft} from './lesson-relations';
import {PRIMARY_MATH_DIRECTION} from '@/core/primary-math';
import type {GenerateH5Input} from './h5-generator';
import {binarySearchReplay,lessonCalculations} from '@/core/lesson-calculations';
import {readBoxDimensions} from '@/core/box-diagonal';

// Compute reservations from the *whole* storyboard. Concurrent workers and
// single-scene regeneration see the same assignments regardless of completion order.
const actions=[
  ['đo kích thước trên vật thật',/kích thước|chiều dài|chiều rộng|bản vẽ|tỉ lệ|tỷ lệ/iu],
  ['lát cắt phẳng có nhãn cạnh',/tam giác|đường chéo|mặt cắt|vuông góc/iu],
  ['phóng một nút và theo chiều truyền',/dòng|nút|truyền|luồng|chuyển tiếp/iu],
  ['phân rã đại lượng theo cùng thang đo',/tổng|tỷ trọng|thành phần|lực|chi phí|công suất|doanh thu/iu],
  ['trục có thứ tự và mốc được đánh dấu',/thời gian|mốc|chỉ số|vị trí|thứ tự/iu],
  ['nhánh lựa chọn có điều kiện',/loại|chọn|nhánh|xác suất|khả năng/iu],
  ['đối chiếu hai kết quả bằng hình',/so sánh|đối chiếu|trước|sau|khác|hơn/iu],
  ['kiểm chứng ngược về dữ kiện ban đầu',/kết luận|kiểm (?:chứng|tra)|tổng kết|tóm tắt/iu],
] as const;
export function drawingReservations(sequence:NonNullable<GenerateH5Input['sequence']>){
  const used=new Set<string>();
  return sequence.map((beat,i)=>{
    const content=beat.title+' '+beat.narration;
    const options=actions.filter(([,re])=>re.test(content))
      .sort((a,b)=>Number(b[1].test(beat.title))-Number(a[1].test(beat.title))).map(([name])=>String(name));
    const fallback=['toàn cảnh và câu hỏi','cận cảnh một chi tiết có chú thích','các bước biến đổi trên cùng vật thể','theo dấu trên trục hoặc đường đi','tách lớp để thấy quan hệ','đối chiếu ngược với điều kiện gốc'];
    const name=options.find(n=>!used.has(n))??fallback[i%fallback.length];
    used.add(name);
    return name;
  });
}

// A plugin with complete, independently recovered parameters needs no AI
// drawing turn. Only take notes already written by the storyboard author.
export function localSceneDraft(input:GenerateH5Input,engine:string|undefined,samples:boolean){
  if(input.referenceImageDataUrl || input.hasUploadedImages || input.groundingMode!=='open-knowledge' ||
    !input.lessonPrompt || (input.customInstruction && input.customInstruction!==PRIMARY_MATH_DIRECTION && !input.stickTotals?.length))return;
  const labels=input.beat.diagramLabels?.map(v=>v.trim()).filter(Boolean)??[];
  // Never truncate a condition or a unit to manufacture a caption.
  const steps=labels.length?labels:input.beat.narration.split(/(?<=[.!?])\s+/u).filter(Boolean);
  if(!steps.length||steps.length>3||steps.some(v=>v.length>110))return;
  const source=input.lessonPrompt, {values:v,models}=lessonCalculations(source);
  const shot=reservedShot(input);
  if(shot&&!engine){
    const output=projectRelation(input,shot.view,v,steps);
    if(output)return JSON.stringify(output);
    // Do not substitute a different relation just because it shares inputs.
    if(Object.hasOwn(bindings,shot.view)&&shot.view!=='unit-margin')return;
  }
  if(engine==='LangViz.legoSentence'&&/quá khứ đơn/iu.test(source)&&
     /nguyên mẫu/iu.test(input.beat.narration)&&/\bdid\b/iu.test(input.beat.narration)){
    // Decompose the two authored examples, retaining their original predicates.
    const negative=steps.map(s=>/^([A-Z][\p{L}]+) (didn['’]t|did not) ([a-z]+)( [^.!?]+)?\.$/u.exec(s)).find(Boolean);
    const question=steps.map(s=>/^Did ([A-Z][\p{L}]+) ([a-z]+)( [^.!?]+)?\?$/u.exec(s)).find(Boolean);
    if(negative&&question&&negative[1]===question[1]&&
       [negative[3],question[2]].every(w=>new RegExp('\\b'+w+'\\b','iu').test(input.beat.narration))){
      const block=(text:string,role:string,tone:string)=>({text,role,tone});
      const subject=block(negative[1],'Chủ ngữ','subject');
      const predicate=(verb:string,tail:string|undefined,punct:string)=>
        block(verb+(tail??'')+punct,'Động từ nguyên mẫu','verb');
      return JSON.stringify({steps,options:{
        blocks:[subject,block(negative[2],'Phủ định','aux'),predicate(negative[3],negative[4],'.')],
        afterBlocks:[block('Did','Trợ động từ','aux'),subject,predicate(question[2],question[3],'?')],
        transformLabel:'Hai ví dụ · Phủ định và câu hỏi',rule:'Sau trợ động từ did, dùng động từ nguyên mẫu.'}});
    }
  }
  if(engine==='LangViz.tenseTimeline'){
    const sentence=source.match(/\b[A-Z][a-z]+\s+(?:[a-z]+\s+){1,8}yesterday\b/u)?.[0];
    if(sentence&&input.beat.narration.includes(sentence)&&/quá khứ đơn/iu.test(source))
      return JSON.stringify({steps,options:{tenses:[{label:'Past simple',type:'point',start:.22,sentence,highlight:'yesterday',meaning:'Việc đã xảy ra trong quá khứ'}]}});
  }
  // Multiple clauses may refer to the same verb in different forms.
  // A word transformation has no geometric edge or arbitrary arrowhead.
  if(!engine&&/quá khứ đơn/iu.test(source)&&/kiểm (tra|chứng)|kết luận/iu.test(input.beat.title)&&
    /\bdid\b/iu.test(input.beat.narration)&&/nguyên mẫu/iu.test(input.beat.narration)&&/\b(?:be|could)\b/iu.test(input.beat.narration)){
    const pairs=verbPairs(input.beat.narration);
    if(pairs.length===1){
      const [past,base]=pairs[0];
      const exceptions=['be','could'].filter(w=>new RegExp('\\b'+w+'\\b','iu').test(input.beat.narration));
      return JSON.stringify({steps,layers:[
        [['text',300,44,'Động từ thường','ink',29],['line',20,94,580,94,'ink',3],
         ['text',146,157,'Khẳng định','ink',24],['text',146,228,past,'teal',37],['line',300,111,300,277,'ink',2]],
        [['text',449,157,'Có did','ink',24],['text',449,228,base,'accent',37]],
        [['text',300,346,'Ngoại lệ · '+exceptions.join(', '),'ink',28]]]});
    }
  }
  const focus=(!engine||engine==='AlgoViz.binarySearch')&&searchFocus(input);
  if(focus)return JSON.stringify({steps,layers:focus.layers,options:{values:focus.values,key:focus.key}});
  const semantic=!engine&&!samples&&spokenRelation(input,steps);
  if(semantic)return JSON.stringify(semantic);
  const plan=relationDraft(input,engine,v,steps) || measuredPlan(input,engine,v,steps) || (!engine && (recordDates(input,steps) || decadeJump(input,steps) || searchDiagram(input,v,steps) || motionDiagram(input,v,steps) || rateDiagram(input,v,steps)));
  if(plan)return JSON.stringify(plan);
  if(!samples){
    const typed=typedDraft(input,engine,v,steps);
    if(typed)return JSON.stringify(typed);
  }
  let options:Record<string,unknown>|undefined;
  if(engine==='AlgoViz.codeStepper')options=binarySearchReplay(source,input.beat.narration);
  const box=readBoxDimensions(source);
  const known=engine && (models[engine] ||
    engine==='MathViz.countingSticks' && input.stickTotals?.length ||
    engine==='MathViz.drawPolyhedron' && box ||
    engine==='MathViz.renderTex' && box && /đường chéo (?:đáy|không gian)|AC[′']/iu.test(input.beat.title) ||
    engine==='PhysicsViz.vectorDiagram' && (v.span || v.closingSpeed) ||
    engine==='MathViz.plotFunction' && (v.duration || v.breakEven));
  if(known||options||(!engine&&samples)||engine==='DesignViz.wcagContrast'&&samples ||
    !engine && (v.span && /mô.?men|cân bằng lực|tổng lực|truyền lực|phân tải|tổng phản lực|cân bằng tĩnh/iu.test(input.beat.title+' '+input.beat.narration) ||
      v.current && /quy tắc nút|dòng (?:điện )?(?:từng |ở mỗi )?nhánh/iu.test(input.beat.title)))return JSON.stringify({steps,options});
  // Subject-specific models retain the physical constraints (e.g. force
  // balance) even when the same numbers also form a generic equation.
  if(!engine&&!samples){
    const proof=proofDraft(input,steps);
    if(proof)return JSON.stringify(proof);
  }
}

// An opening with dated events and source documents is not a causal graph.
// Show the records separately. Only use labels actually stated in the voice.
function recordDates(input:GenerateH5Input,steps:string[]){
  if(input.h5Mode!=='opening-intro'||!/tư liệu|lịch sử|sử liệu/iu.test(input.lessonPrompt??''))return;
  const pairs=Array.from(input.beat.narration.matchAll(/(?:^|[:,.;]|\bvà)\s*([\p{L} ]{3,16}?)\s+([12]\d{3})\b/giu),
    m=>({name:m[1].trim(),year:m[2]}));
  const record=(p:typeof pairs[number])=>/nhật ký|hồi ký|biên bản|hồ sơ|ghi chép|báo cáo/iu.test(p.name);
  const events=pairs.filter(p=>!record(p)),docs=pairs.filter(record);
  if(events.length!==3||docs.length!==2||pairs.some(p=>!input.lessonPrompt?.includes(p.year))||
    events.some((p,i)=>i>0&&p.year<=events[i-1].year))return;
  const text=(x:number,y:number,s:string,c='ink')=>['text',x,y,s,c,24];
  const page=(i:number)=>{
    const x=52+i*268;
    return [['path','M'+x+' 242h172l41 38v96h-213Z','teal',3,'soft'],
      ['path','M'+(x+172)+' 242v38h41','teal',3,'none'],text(x+100,301,docs[i].name),text(x+100,346,docs[i].year,'teal')];
  };
  return {steps,layers:[
    [text(300,28,'Sự kiện theo thứ tự'),...page(0).slice(0,2),...page(1).slice(0,2),...events.flatMap(({year,name},i)=>[
      text(102+i*198,83,year,'accent'),text(102+i*198,126,name)])],
    [['line',45,165,555,165,'ink',2],text(300,206,'Thời điểm ghi chép'),...page(0).slice(2)],page(1).slice(2)]};
}

// Only emit a dimension diagram when a single requested scale and both
// physical dimensions can be recovered. Use one scale on both axes.
function measuredPlan(input:GenerateH5Input,engine:string|undefined,v:Record<string,number>,steps:string[]){
  const scales=Object.keys(v).filter(k=>k.startsWith('lengthCm_')).map(k=>+k.slice(9));
  const speech=input.beat.narration;
  const shown=scales.filter(k=>new RegExp('1\\s*[:/]\\s*'+k+'(?!\\d)').test(speech));
  if(!engine&&shown.length===2&&/đối chiếu|so sánh|cùng thước/iu.test(speech)&&!/diện tích/iu.test(speech)){
    const [a,b]=shown.sort((a,b)=>b-a);
    const big=v['lengthCm_'+b];
    const cm=(n:number)=>n.toLocaleString('vi-VN',{maximumSignificantDigits:8});
    const dims=shown.flatMap(k=>[v['lengthCm_'+k],v['widthCm_'+k]]);
    if(!dims.every(n=>n>0&&Number(n.toPrecision(8))===n)||Math.max(...dims)/Math.min(...dims)>6||Math.max(...dims)>big||Number((a/b).toPrecision(8))!==a/b)return;
    const row=(k:number,y:number,c:string)=>{
      const w=348*v['lengthCm_'+k]/big,h=348*v['widthCm_'+k]/big;
      return [['text',72,y+26,'1:'+k,c,24],
       ['rect',144,y,w,23,c,'none',0],['rect',144,y+43,h,16,'soft',c,1],
       ['text',149+w,y-24,cm(v['lengthCm_'+k])+' cm',c,24],
       ['text',199+h,y+51,cm(v['widthCm_'+k])+' cm',c,24]];
    };
    return {steps,layers:[
      [['line',144,49,144,275,'ink',3],...row(a,54,'ink')],
      row(b,197,'teal'),
      [['text',300,317,'Tỉ số độ dài trên giấy','ink',24],['text',300,366,a+' / '+b+' = '+cm(a/b),'teal',32]]]};
  }
  const named=scales.filter(k=>new RegExp('1\\s*(?:[:/]|phần)\\s*'+k+'(?!\\d)').test(input.beat.title));
  if(named.length!==1 || (engine && engine!=='SketchViz.drawDimensionLine') ||
    /diện tích|kiểm tra|tổng kết|kiểm chứng/iu.test(input.beat.title))return;
  const k=named[0],a=v['lengthCm_'+k],b=v['widthCm_'+k];
  if(!(a>0&&b>0&&Math.max(a/b,b/a)<3))return;
  const label=(n:number)=>n.toLocaleString('vi-VN',{maximumSignificantDigits:7})+' cm';
  const scale=Math.min(360/a,232/b);
  const w=a*scale,h=b*scale,x=246-w/2,y=183-h/2;
  const path=Array.from((input.lessonPrompt??'').matchAll(/lối đi rộng (?:đều )?(\d+(?:[.,]\d+)?)\s*m\b/giu));
  if(!engine&&path.length===1&&/lối đi/iu.test(speech)&&reservedShot(input)?.view==='scale'){
    const d=100*Number(path[0][1].replace(',','.'))/k;
    if(!(d>0&&2*d<Math.min(a,b))||[a,b,d].some(n=>Number(n.toPrecision(7))!==n))return;
    const measure=(name:string,cm:number,y:number,c:string)=>[
      ['text',300,y,name+' · '+label(cm*k)+' ÷ '+k+' = '+label(cm),c,27],
      ['line',42,y+43,42+510*cm/Math.max(a,b),y+43,c,12]];
    return {steps:['Tỷ lệ 1:'+k,'Đổi mét ra xentimét','Chia cùng mẫu số '+k],layers:[
      [...measure('Dài',a,31,'ink'),['line',42,64,42,353,'ink',3]],
      measure('Rộng',b,163,'teal'),measure('Lối đi',d,294,'accent')]};
  }
  // A countable area model must actually contain the claimed unit cells.
  // Refuse fractional or overcrowded cells rather than rounding the dimensions.
  if(/lưới|ô vuông|mỗi ô/iu.test(input.beat.narration)){
    if(!/\b1\s*cm(?:²|2| vuông)/iu.test(input.beat.narration)||
      !Number.isInteger(a)||!Number.isInteger(b)||scale<13)return;
    const divisions=(n:number)=>Array.from({length:n-1},(_,i)=>(i+1)*scale);
    return {steps,options:engine?{x1:x,y1:329,x2:x+w,y2:329,label:label(a)}:undefined,layers:[
      [['rect',x,y,w,h,'soft','ink',0],['text',246,y-33,engine?'1 : '+k:label(a),'ink',25],
       ['text',x+w+76,183,label(b),'ink',24]],
      [...divisions(a).map(u=>['line',x+u,y,x+u,y+h,'ink',2]),
       ...divisions(b).map(u=>['line',x,y+u,x+w,y+u,'ink',2])],
      [['rect',x,y,scale,scale,'teal','ink',0],['text',246,378,a+' × '+b+' = '+a*b+' cm²','ink',26]]
    ]};
  }
  // Ruler projections remain proportional, including after a scale change.
  if(!engine && reservedShot(input)?.view!=='floor'){
    const ruler=(size:number,row:number,name:string)=>{
      const width=size*390/Math.max(a,b);
      return [['text',300,row-42,name+' · '+label(size),'ink',26],
        ['rect',86,row,width,52,'soft','accent',3],
        ...Array.from({length:Math.min(Math.floor(size),24)+1},(_,i)=>{
          const t=86+width*i/size;
          return ['line',t,row,t,row+(i%5?13:25),'accent',2];
        }),['text',86,row+74,'0','ink',20],['text',86+width,row+74,label(size),'ink',21]];
    };
    if(Math.max(a,b)>24||Math.min(a,b)<1||!Number.isInteger(a)||!Number.isInteger(b))return;
    return {steps,layers:[ruler(a,70,'Cạnh dài'),ruler(b,250,'Cạnh rộng'),[['text',300,372,'1 : '+k,'teal',28]]]};
  }
  if(!engine)return {steps,layers:[
    [['rect',x,y,w,h,'soft','ink',0],['text',246,184,'1 : '+k,'ink',31]],
    [['line',x,y+h+25,x+w,y+h+25,'teal',3],['line',x,y+h+15,x,y+h+35,'teal',3],
     ['line',x+w,y+h+15,x+w,y+h+35,'teal',3],['text',246,y+h+65,label(a),'teal',25]],
    [['line',x+w+18,y,x+w+18,y+h,'accent',3],['line',x+w+10,y,x+w+26,y,'accent',3],
     ['line',x+w+10,y+h,x+w+26,y+h,'accent',3],['text',x+w+93,185,label(b),'accent',24]]
  ]};
  return {steps,options:{x1:x,y1:y+h+48,x2:x+w,y2:y+h+48,label:label(a)},layers:[
    [['rect',x,y,w,h,'soft','ink',0],['text',246,184,'1 : '+k,'ink',34]],
    [['line',x+w+18,y,x+w+18,y+h,'accent',3],
     ['line',x+w+10,y,x+w+26,y,'accent',3],['line',x+w+10,y+h,x+w+26,y+h,'accent',3],
     ['text',x+w+92,185,label(b),'ink',23]],
    [['line',x,y+h+5,x,y+h+53,'teal',2],['line',x+w,y+h+5,x+w,y+h+53,'teal',2]]
  ]};
}

// A jump over a decade is determined by the two quantities and the spoken
// increments. Do not invent intermediate steps or draw unrelated groups.
function decadeJump(input:GenerateH5Input,steps:string[]){
  const text=input.beat.narration;
  if(!/bó que|que tính/iu.test(input.lessonPrompt??'')||!/thêm/iu.test(text))return;
  const groups=[...(input.lessonPrompt??'').matchAll(/(\d)\s*bó[^.!?;]{0,130}?(\d)\s*que rời/gu)].map(m=>+m[1]*10 + +m[2]).sort((a,b)=>a-b);
  const [lo,hi]=groups,mid=10*(Math.floor(lo/10)+1);
  const added=[...text.matchAll(/thêm\s+(\d+)/giu)].map(m=>+m[1]);
  if(groups.length!==2 || !(lo<mid&&mid<hi&&hi-lo<=10) || added.length!==2 ||
    added[0]!==mid-lo || added[1]!==hi-mid || ![lo,hi,mid].every(n=>text.includes(String(n))))return;
  const x=(n:number)=>62+472*(n-lo)/(hi-lo);
  const jump=(a:number,b:number,y:number,color:string)=>[
    ['path','M'+x(a)+' 223 Q'+x((a+b)/2)+' '+(2*y-223)+' '+x(b)+' 223',color,5,'none'],
    ['text',x((a+b)/2),y-27,'+ '+(b-a),color,30],
    ['circle',x(b),232,9,color,color]];
  return {steps,layers:[
    [['line',36,232,563,232,'ink',4],...Array.from({length:hi-lo+1},(_,i)=>[
      ['line',x(lo+i),220,x(lo+i),245,'ink',3],['text',x(lo+i),272,String(lo+i),'ink',24]]).flat(),
      ['circle',x(lo),232,9,'accent','accent']],
    jump(lo,mid,84,'accent'),[...jump(mid,hi,143,'teal'),['text',300,349,lo+' + '+(hi-lo)+' = '+hi,'ink',34]]
  ]};
}

// Recover search states from the verified trace, not from coordinates or
// answers suggested by the model. Different operations need different views.
function searchDiagram(input:GenerateH5Input,v:Record<string,number>,steps:string[]){
  const targets=Object.keys(v).map(k=>/^mid_(\d+)_1$/.exec(k)).filter(Boolean).map(m=>+m![1]);
  if(!targets.length)return;
  const a=input.lessonPrompt?.match(/\[(-?\d+(?:,\s*-?\d+)+)\]/u)?.[1].split(',').map(Number);
  if(!a||a.length<3||a.length>9||a.some(n=>n<0||n>999))return;
  const {title,narration}=input.beat;
  const txt=(x:number,y:number,s:string|number,color='ink',size=24)=>['text',x,y,String(s),color,size];
  if(/kiểm (tra|chứng)|đối chiếu/iu.test(title) && /đếm từ 1/iu.test(narration)){
    const hits=targets.filter(t=>a.includes(t)&&narration.includes(String(t)));
    if(hits.length!==2)return;
    return {steps,layers:[
      [txt(95,49,'Chỉ số'),txt(290,49,'Giá trị'),txt(489,49,'Đếm từ 1'),['line',20,89,580,89,'ink',2],['line',187,18,187,380,'teal',3],['line',396,18,396,380,'teal',3]],
      ...hits.map((t,j)=>{
        const i=a.indexOf(t),y=157+j*139;
        return [txt(95,y,'A['+i+']'),['circle',290,y,52,'soft','accent'],txt(290,y,t,'accent',34),txt(489,y,'Thứ '+(i+1))];
      })]};
  }
  if(/kiểm (tra|chứng)|đối chiếu/iu.test(title)&&/lần/iu.test(narration)){
    const found=targets.filter(t=>narration.includes(String(t))&&a.includes(t));
    if(found.length===2){
      const traces=found.map(t=>Object.keys(v).filter(k=>k.startsWith('mid_'+t+'_')).map(k=>v[k]));
      if(traces.every((trace,i)=>trace.length>0&&trace.length<=4&&a[trace[trace.length-1]]===found[i])){
        const lane=(j:number)=>{
          const y=128+j*181,trace=traces[j];
          return [txt(94,y,'Tìm '+found[j]),txt(94,y+49,trace.length+' lần','teal'),
            ...trace.flatMap((index,k)=>{
              const u=208+105*k;
              return [['circle',u,y,33,k===trace.length-1?'teal':'soft','ink'],txt(u,y,a[index],k===trace.length-1?'paper':'ink'),
                txt(u,y+62,'A['+index+']')];
            })];
        };
        const [first,...aSteps]=lane(0),[second,...bSteps]=lane(1);
        return {steps,layers:[[txt(300,33,'Chỉ số cuối · '+(a.length-1)),first,second,['line',34,224,566,224,'ink',2]],aSteps,bSteps]};
      }
    }
  }
  const last=a.length-1;
  const x=(i:number)=>48+i*504/last;
  if(/low/iu.test(narration)&&/high/iu.test(narration)&&/đầu mút|mở bài/iu.test(title)){
    const y=(n:number)=>279-190*(n-a[0])/(a[last]-a[0]);
    return {steps,layers:[
      [txt(300,24,'Giá trị tăng theo chỉ số'),['line',28,310,572,310,'ink',2]],
      a.flatMap((n,i)=>[['line',x(i),309,x(i),y(n),'teal',5],['circle',x(i),y(n),7,'teal','teal'],txt(x(i),y(n)-24,n),txt(x(i),334,i,'ink',21)]),
      [txt(48,377,'low','accent'),txt(552,377,'high','accent'),txt(300,377,'Chỉ số')]]};
  }
  const matching=targets.filter(t=>new RegExp('(?:tìm|thấy)\\s+(?:số\\s+)?'+t+'(?!\\d)','iu').test(title+' '+narration));
  // An elimination explanation may state the target after a comparison
  // rather than after the verb "find". Require a unique traced search.
  if(!matching.length&&/bỏ|loại/iu.test(title+' '+narration)){
    matching.push(...targets.filter(t=>Number.isInteger(v['mid_'+t+'_2']) &&
      new RegExp('(?:nhỏ hơn|bé hơn|<)\\s*'+t+'(?!\\d)','iu').test(narration)));
  }
  if(!matching.length&&/low/iu.test(narration))
    matching.push(...targets.filter(t=>a[v['mid_'+t+'_2']]===t&&
      new RegExp('(?:khớp|bằng|=)\\s*'+t+'(?!\\d)','iu').test(narration)));
  if(matching.length!==1)return;
  const t=matching[0],mid=v['mid_'+t+'_1'],next=v['mid_'+t+'_2'];
  if(a[mid]>=t || !Number.isInteger(next))return;
  if(/bỏ|loại/iu.test(title+" "+narration) && narration.includes(String(a[mid]))){
    if(/vì sao|không có thứ tự|chưa sắp|không (?:tăng|sắp)/iu.test(title+' '+narration)&&
       !/giữ (?:lại )?(?:chỉ số|khoảng|đoạn)|khoảng còn lại/iu.test(narration)&&
       a.every((n,i)=>!i||n>a[i-1])&&mid>=1&&mid<=4){
      // Illustrate the proof of elimination rather than replaying the search.
      const staircase=a.slice(0,mid+1).flatMap((n,i)=>{
        const x=68+i*415/mid,y=204-122*(n-a[0])/(a[mid]-a[0]);
        return [['circle',x,y,10,'teal','teal'],txt(x,y-33,n,'teal',27),txt(x,264,'['+i+']')];
      });
      return {steps,layers:[
        [['line',24,236,548,236,'ink',3],...staircase],
        [txt(300,316,'A[i] ≤ '+a[mid]+' < '+t,'accent',30)],
        [txt(300,372,'Loại chỉ số 0 đến '+mid+' vì mảng tăng')]]};
    }
    const band=(start:number,end:number,y:number,label:string,c:string)=>[
      txt(300,y-44,label,c,26),['rect',x(start)-28,y-7,x(end)-x(start)+56,91,'soft',c,9],
      ...a.slice(start,end+1).flatMap((n,i)=>[txt(x(start+i),y+19,n),txt(x(start+i),y+58,'['+(start+i)+']',c,20)])];
    return {steps,layers:[band(0,mid,77,'Bỏ vì A['+mid+'] = '+a[mid]+' < '+t,'ink'),
      band(mid+1,last,255,'Tiếp tục tìm '+t,'teal'),[txt(300,376,'Chỉ số mới từ '+(mid+1)+' đến '+last)]]};
  }
  if(/giữa|làm tròn|chia 2/iu.test(narration)&&/khớp|dừng|tìm thấy/iu.test(narration)&&a[next]===t&&
    !/đổi low|dịch biên|low mới/iu.test(title+' '+narration)){
    const lo=mid+1;
    return {steps,layers:[
      [txt(300,37,'Khoảng chỉ số còn lại'),['line',80,128,520,128,'ink',4],
       txt(80,87,'low = '+lo),txt(520,87,'high = '+last)],
      [txt(300,198,'('+lo+' + '+last+') / 2 = '+((lo+last)/2).toLocaleString('vi-VN'),'ink',31),
       txt(300,266,'Làm tròn xuống → '+next,'accent',30)],
      [txt(300,352,'A['+next+'] = '+t+' · Dừng','teal',32)]]};
  }
  if(/dịch biên|(?:dời|tăng|đổi) low|cập nhật[: ]+low|low mới/iu.test(title+' '+narration)&&a[next]===t){
    const lo=mid+1;
    return {steps,layers:[
      [txt(300,36,'low = '+lo+'      high = '+last),txt(300,101,'mid = ⌊('+lo+' + '+last+') / 2⌋ = '+next,'accent',29)],
      a.slice(lo).flatMap((n,i)=>{
        const pos=300+(i-(last-lo)/2)*Math.min(112,515/(last-lo+1));
        return [['circle',pos,222,38,'soft',i+lo===next?'teal':'ink'],txt(pos,222,n),txt(pos,288,'['+(lo+i)+']')];
      }),[txt(300,357,'A['+next+'] = '+t,'teal',35)]]};
  }
}

// A road position is not a velocity. Draw positions along the road and
// aligned velocity vectors on a separate scale. No detached SVG markers.
function motionDiagram(input:GenerateH5Input,v:Record<string,number>,steps:string[]){
  const {x1,x2,v1,v2,duration,meeting}=v;
  const {title,narration}=input.beat;
  if(!(duration>0&&v1>v2&&v2>0&&x2>x1) || !/xe A.*xe B/isu.test(input.lessonPrompt??''))return;
  const label=(n:number)=>n.toLocaleString('vi-VN',{maximumSignificantDigits:7});
  const txt=(x:number,y:number,s:string,color='ink')=>['text',x,y,s,color,24];
  if(input.h5Mode==='opening-intro' && /km\/h/iu.test(narration)){
    const velocity=(y:number,speed:number,name:string,color:string)=>{
      const length=310*speed/v1;
      return [txt(320,y-40,name+' · '+label(speed)+' km/h',color),
        ['path','M120 '+y+'h'+length+'l-16 -11m16 11l-16 11',color,6,'none']];
    };
    if(v2/v1<.14)return;
    return {steps,layers:[
      [['line',80,76,520,76,'ink',4],['circle',80,76,11,'#0284c7','ink'],['circle',520,76,11,'#d97706','ink'],
       txt(80,32,'A'),txt(520,32,'B'),txt(300,32,'Δx = '+label(x2-x1)+' km'),
       txt(80,117,label(x1)+' km'),txt(520,117,label(x2)+' km'),
       ...velocity(226,v1,'A','#0284c7').slice(1),...velocity(343,v2,'B','#d97706').slice(1)],
      velocity(226,v1,'A','#0284c7').slice(0,1),velocity(343,v2,'B','#d97706').slice(0,1)]};
  }
  if(/rút ngắn|thu hẹp|tốc độ tương đối/iu.test(title)&&/cùng chiều/iu.test(narration)&&
     [v1,v2,v1-v2].every(n=>narration.includes(label(n)))){
    const lane=(y:number,n:number,name:string,color:string)=>[
      txt(300,y-42,name+' · '+label(n)+' km/h',color),
      ['rect',78,y-10,444*n/v1,20,color,color,2]];
    return {steps,layers:[lane(80,v1,'A','#0284c7'),lane(207,v2,'B','#d97706'),
      lane(334,v1-v2,'A so với B','teal')]};
  }
  if(/hệ quy chiếu|gắn mốc/iu.test(title+' '+narration)){
    const lane=(y:number,n:number,name:string,color:string)=>[
      txt(65,y,name),n===0?['circle',134,y,9,color,color]:['rect',129,y-11,243*n/v1,22,color,color,2],
      txt(481,y,label(n)+' km/h')];
    return {steps,layers:[
      [txt(300,32,'So với mặt đường'),...lane(89,v1,'A','#0284c7'),...lane(144,v2,'B','#d97706')],
      [['line',40,196,560,196,'ink',2],txt(300,236,'So với B')],
      [...lane(298,v1-v2,'A','#0284c7'),...lane(355,0,'B','#d97706')]]};
  }
  if(/kiểm (?:tra|chứng)/iu.test(title) && [meeting,duration].every(n=>narration.includes(label(n)))){
    const pos=(n:number)=>77+445*(n-x1)/(meeting-x1);
    if(pos(x2)>408)return;
    return {steps,layers:[
      [txt(300,33,'t = '+label(duration)+' giờ'),txt(180,106,'A · '+label(x1)+' km'),
       ['circle',77,158,10,'#0284c7','ink'],['line',77,158,522,158,'#0284c7',6]],
      [txt(300,233,'B · '+label(x2)+' km'),['circle',pos(x2),282,10,'#d97706','ink'],['line',pos(x2),282,522,282,'#d97706',6]],
      [['line',522,119,522,308,'teal',4],txt(300,357,'xA = xB = '+label(meeting)+' km','teal')]]};
  }
}

function rateDiagram(input:GenerateH5Input,v:Record<string,number>,steps:string[]){
  const {title,narration}=input.beat;
  const label=(n:number)=>n.toLocaleString('vi-VN',{maximumSignificantDigits:7});
  const txt=(x:number,y:number,s:string,color='ink')=>['text',x,y,s,color,24];
  const {totalRooms,soldRooms,roomRevenue,revpar,population,respondents,votes}=v;
  if(totalRooms>soldRooms&&soldRooms>0&&/kiểm (?:tra|chứng)/iu.test(title)&&
     [v.adr,revpar,roomRevenue].every(n=>Number.isInteger(n)&&n>0&&narration.includes(label(n)))&&
     v.adr*soldRooms===roomRevenue&&revpar*totalRooms===roomRevenue){
    return {steps,layers:[
      [['rect',50,260,500,110,'soft','teal',12],['line',48,120,552,120,'ink',2],
       txt(300,32,'ADR × số phòng bán'),txt(300,86,label(v.adr)+' × '+label(soldRooms),'teal')],
      [txt(300,156,'RevPAR × số phòng khả dụng'),txt(300,210,label(revpar)+' × '+label(totalRooms),'accent')],
      [txt(300,290,'Cùng doanh thu phòng'),txt(300,337,label(roomRevenue)+' đồng','teal')]]};
  }
  if(v.r1>0&&v.r2>0&&v.volts>0&&input.h5Mode==='opening-intro'&&/song song/iu.test(narration)&&
    [v.r1,v.r2,v.volts].every(n=>label(n).length<=6)){
    const branch=(x:number)=>[
      ['line',x,77,x,154,'ink',4],['rect',x-26,154,52,98,'soft','teal',0],['line',x,252,x,325,'ink',4]];
    return {steps,layers:[
      [['line',110,77,434,77,'ink',4],['line',110,325,434,325,'ink',4],
       ['line',110,77,110,188,'ink',4],['line',70,188,150,188,'accent',6],['line',97,210,123,210,'ink',6],
       ['line',110,210,110,325,'ink',4],txt(53,137,label(v.volts)+' V'),txt(44,180,'+','accent'),txt(54,220,'−'),
       ...branch(236),...branch(434),['circle',236,77,7,'ink','ink'],['circle',236,325,7,'ink','ink']],
      [txt(320,183,label(v.r1)+' Ω'),txt(518,183,label(v.r2)+' Ω')],
      [txt(318,231,'I₁ = ?','accent'),txt(516,231,'I₂ = ?','accent'),txt(170,32,'I = ?','teal'),
       ['path','M144 77H195L181 66M195 77L181 88','teal',5,'none']]]};
  }
  if(totalRooms>=soldRooms && Number.isInteger(v.occPct) && /công suất/iu.test(title) &&
     !/ADR|RevPAR/iu.test(title) && input.h5Mode!=='opening-intro'){
    return {steps,layers:[
      [txt(300,35,'Phòng đã bán'),['text',300,101,label(soldRooms),'teal',54]],
      [['line',135,154,465,154,'ink',4],['text',300,209,label(totalRooms),'ink',54],txt(300,270,'Phòng khả dụng')],
      [['rect',110,304,380,80,'soft','teal',12],['text',300,344,'Công suất · '+v.occPct+'%','ink',35]]]};
  }
  if(totalRooms>soldRooms && Number.isInteger(revpar) && /revpar/iu.test(title) && !/ADR/iu.test(title) && /khả dụng/iu.test(narration)){
    const width=480*soldRooms/totalRooms;
    return {steps,layers:[
      [txt(300,36,'Doanh thu phòng · '+label(roomRevenue)+' đ'),['line',71,78,529,78,'ink',3]],
      [txt(300,120,label(totalRooms)+' phòng khả dụng'),['rect',60,156,width,59,'teal','teal',0],
       ['rect',60+width,156,480-width,59,'soft','ink',0],txt(147,255,label(soldRooms)+' đã bán','teal'),txt(441,255,label(totalRooms-soldRooms)+' trống')],
      [txt(300,343,'RevPAR = '+label(revpar)+' đ','accent')]]};
  }
  if(population>respondents && respondents>=votes && input.h5Mode==='opening-intro' &&
    /tự nguyện/iu.test(narration) && /thích học qua video/iu.test(input.lessonPrompt??'')){
    const r=165*Math.sqrt(respondents/population),yes=165*Math.sqrt(votes/population);
    if(yes<14||r>146)return;
    const key=(y:number,count:number,what:string,color:string)=>[
      ['circle',385,y,9,color,'ink'],txt(482,y,label(count)),txt(480,y+37,what)];
    return {steps,layers:[
      [['circle',181,200,165,'soft','ink'],...key(59,population,'Sinh viên','soft')],
      [['circle',181,200,r,'#fbbf24','ink'],...key(172,respondents,'Trả lời','#fbbf24')],
      [['circle',181,200,yes,'#0d9488','ink'],...key(285,votes,'Thích video','#0d9488')]]};
  }
  if(population>respondents && /thấp nhất|cao nhất|khoảng tỷ lệ/iu.test(title+' '+narration)){
    const lo=100*votes/population,hi=100*(votes+population-respondents)/population;
    if(![lo,hi].every(n=>Number.isInteger(n)&&narration.includes(n+'%')))return;
    const bound=(n:number,y:number,s:string,c:string)=>[txt(300,y-44,s+' · '+n+'%'),
      ['rect',55,y,490,33,'soft','ink',0],['rect',55,y,4.9*n,33,c,c,0]];
    return {steps,layers:[bound(lo,80,'Thấp nhất','accent'),bound(hi,225,'Cao nhất','teal'),
      [txt(300,344,label(population-respondents)+' người chưa có dữ liệu')]]};
  }
}

// A hit at the first probe and an exhausted interval need different
// explanations. Recover both from the original array, never from screen labels.
export function searchFocus(input:GenerateH5Input){
  const source=input.lessonPrompt??'';
  if(input.groundingMode!=='open-knowledge'||!Object.keys(lessonCalculations(source).values).some(k=>k.startsWith('mid_')))return;
  const values=source.match(/\[(-?\d+(?:,\s*-?\d+)+)\]/u)?.[1].split(',').map(Number);
  if(!values||values.length<3||values.length>16||values.some(v=>Math.abs(v)>9999))return;
  const {title,narration}=input.beat;
  const closing=/điều kiện dừng|kiểm (tra|chứng)|không tìm thấy/iu.test(title);
  const key=Number((closing?narration:title).match(/tìm\s+(?:số\s+)?(-?\d+)(?!\d)/iu)?.[1]);
  if(!Number.isSafeInteger(key)||Math.abs(key)>9999)return;
  const mid=Math.floor((values.length-1)/2);
  if(!closing && (values[mid]!==key||!/giữa|làm tròn|chia 2/iu.test(narration)))return;
  if(closing && (values.includes(key)||!/không tìm thấy|vượt cuối|khoảng rỗng/iu.test(narration)))return;
  if(!closing&&input.h5Mode==='opening-intro'&&narration.includes('?'))return;
  if(!closing)return {values,key,layers:[
    [['text',300,35,'Chỉ số giữa','ink',25],['line',82,140,518,140,'ink',4],
     ['circle',82,140,8,'teal','teal'],['circle',518,140,8,'teal','teal'],
     ['text',82,95,'low = 0','ink',23],['text',518,95,'high = '+(values.length-1),'ink',23],
     ['text',300,246,'mid = ⌊(low + high) / 2⌋','ink',29]],
    [['circle',82+436*mid/(values.length-1),140,28,'soft','accent'],['text',82+436*mid/(values.length-1),140,String(mid),'accent',30],
     ['text',300,308,'⌊(0 + '+(values.length-1)+') / 2⌋ = '+mid,'ink',33]],
    [['text',300,373,'A['+mid+'] = '+key+' · Khớp','teal',32]]]};
  let lo=0,hi=values.length-1;
  const intervals=[];
  while(lo<=hi){
    const m=Math.floor((lo+hi)/2);
    intervals.push({lo,hi,m});
    if(values[m]<key)lo=m+1;else hi=m-1;
  }
  const x=(i:number)=>70+230*i/values.length;
  const rows=intervals.map(({lo,hi,m},i)=>{
    const y=85+i*222/intervals.length;
    return [['line',x(lo),y,x(hi+1),y,'teal',16],['circle',(x(m)+x(m+1))/2,y,9,'accent','ink'],
      ['text',438,y,'A['+m+'] = '+values[m]+(values[m]<key?' < ':' > ')+key,'ink',22]];
  });
  return {values,key,layers:[
    [['text',180,26,'Khoảng xét','ink',23],['text',438,26,'So với '+key,'ink',23],...rows[0]],
    rows.slice(1).flat(),[['text',300,332,'low = '+lo+' > high = '+hi,'ink',28],['text',300,377,'Không tìm thấy '+key,'accent',24]]]};
}
