import {obligations} from './lesson/obligations';
import {calculationChain} from './lesson/calculation-chain';
import {renderPlan} from './lesson/render-plan';
import {scalarStep} from './lesson-scalar';
import {relationView,solvedRelations} from './lesson-relations';
import {bindRelation} from './lesson-bindings';
import {lessonCalculations,type Quantities} from './lesson-calculations';
import {lessonFacts} from './lesson-facts';
import type {VideoBeat} from './video-dsl';

type Shot=Pick<VideoBeat,'title'|'narration'|'diagramLabels'>;
type ViewSpec={keys:string[];test:RegExp;engine?:string;variant?:string};
// A view is eligible only when all its inputs are available. The alternative
// must prove the same relation. Order is deterministic even on parallel jobs.
const views:Record<string,ViewSpec>={
  'section':{keys:['a','b','h','baseDiagonal'],test:/mặt cắt|thiết diện|tam giác vuông ACC[′’']/iu},
  'space-root':{keys:['baseDiagonal','h','spaceDiagonal'],test:/tính.*(?:chéo không gian|AC[′’'])/iu,engine:'MathViz.renderTex'},
  'load-share':{keys:['span','load','at','Ay','By'],test:/phân tải|truyền về|tỷ lệ lực/iu},
  'pivot':{keys:['span','load','at','momentA','By'],test:/quay quanh|tâm quay|mô.?men|ΣM/iu},
  'force-sum':{keys:['span','Ay','By','load'],test:/cân bằng lực|tổng lực|phương đứng|lực đứng/iu},
  'equipotential':{keys:['volts','r1','r2'],test:/điện áp|hiệu điện thế|cùng hai nút/iu},
  'substitute':{keys:['x1','v1','duration','meeting'],test:/(?:tọa độ|vị trí|mốc).*(?:gặp|bắt kịp|tới)|(?:xét|theo) xe [AB].*km/iu},
  'ledger':{keys:['quantity','cost','profit','revenue'],test:/TK\s*\d+|tài khoản chữ T|bên Nợ/iu},
  'net':{keys:['quantity','cost','profit','revenue'],test:/kết quả (?:khi bán|tại)|lợi nhuận|lãi khi bán/iu,variant:'net-check'},
  'inflection':{keys:[],test:/\bdid(?:n['’]t)?\b.*nguyên mẫu|nguyên mẫu.*\bdid\b/iu},
  'search-question':{keys:['element_0'],test:/đoán|cần (?:kiểm tra )?(?:mấy|bao nhiêu) lần/iu},
  'scale':{keys:['lengthM','widthM'],test:/1\s*[:/]\s*\d+/u,variant:'floor'},
};

export function pivotOf(s:string){
  const m=/(?:quay quanh|tâm quay (?:tại |ở |là )?|lấy mốc|(?:mô.?men|moment)\s+(?:quanh|tại|đối với))\s*(?:gối |điểm )?([AB])\b|[Σ∑]M[_ (]*([AB])\b/iu.exec(s);
  return (m?.[1]||m?.[2])?.toUpperCase();
}

function applicable(view:string,b:Shot,v:Quantities,source:string){
  const text=b.title+' '+b.narration;
  switch(view){
    case 'section':return /ACC[′’']/u.test(text)&&/vuông|mặt cắt/iu.test(b.title)&&!/tính|kiểm tra/iu.test(b.title);
    case 'space-root':return /bình phương|căn bậc|pythagore/iu.test(text);
    case 'load-share':return /t[ỉỷ] lệ|phân tải/iu.test(text)&&/phản lực|gối/iu.test(text);
    case 'pivot':return !!pivotOf(text)&&/mô.?men|ΣM/iu.test(text)&&!/kiểm tra|tổng kết/iu.test(b.title);
    case 'force-sum':return !pivotOf(text)&&/lực đứng|phương đứng|cân bằng lực/iu.test(b.title)&&/phản lực/iu.test(text);
    case 'equipotential':return /điện áp|hiệu điện thế/iu.test(b.title)&&/hai nút|cùng nối|chung/iu.test(text);
    case 'substitute':return /xe [AB]/iu.test(text)&&(!/xe A/iu.test(text)||!/xe B/iu.test(text)||/xe [AB]/iu.test(b.title)||/xét xe [AB]/iu.test(b.narration))&&/nhân|thay|thế|tích của|×/iu.test(text);
    case 'net':return text.includes(String(v.quantity))&&/doanh thu|chi phí/iu.test(text)&&!text.includes('?');
    case 'ledger':return /bên Có/iu.test(text)&&/bên Nợ/iu.test(text)&&v.profit>=0&&/doanh thu/iu.test(text);
    case 'inflection':return /quá khứ đơn/iu.test(source)&&/khẳng định/iu.test(text)&&/\bdidn['’]t\b/iu.test(text)&&!!verbPairs(text).length;
    case 'search-question':return /tìm kiếm nhị phân/iu.test(source)&&/\?/u.test(b.narration)&&/tìm (?:số )?\d+/iu.test(text);
    case 'scale':return !/kiểm tra|diện tích|lưới|so sánh/iu.test(text)&&/quy đổi|kích thước/iu.test(b.title);
    default:return false;
  }
}

export function verbPairs(s:string){
  return [['played','play'],['went','go'],['visited','visit'],['worked','work'],['studied','study'],['ate','eat'],['saw','see'],['had','have']]
    .filter(pair=>pair.every(w=>new RegExp('\\b'+w+'\\b','i').test(s)));
}

export function lessonProgram(source:string,sequence:readonly Shot[]){
  const {values,models}=lessonCalculations(source);
  const facts=lessonFacts(source,values);
  const solved=solvedRelations(source);
  // Resolve dependencies independently of episode order, then choose an equivalent layout.
  const plans=sequence.map(beat=>{
    const derived=relationView(source,beat,solved);
    if(derived)return {...renderPlan(solved,beat,derived),keys:[] as string[]};
    const binding=bindRelation(source,beat,facts);
    if(binding)return {...renderPlan(solved,beat,binding.view,binding.engine),keys:binding.keys};
    const text=beat.title+' '+beat.narration;
    const match=Object.entries(views).find(([view,spec])=>spec.test.test(text)&&
      spec.keys.every(key=>Number.isFinite(facts[key]?.value))&&applicable(view,beat,values,source));
    if(match){
      const [name,spec]=match;
      return {...renderPlan(solved,beat,name,spec.engine),keys:spec.keys,variant:spec.variant};
    }
    const chain=calculationChain(source,beat.narration);
    if(chain?.steps)return {...renderPlan(solved,beat,'calculation-chain'),steps:chain.steps,
      required:chain.steps.map(s=>s.id),keys:[] as string[]};
    const scalar=scalarStep(source,beat.narration);
    if(scalar&&!scalar.error)return {...renderPlan(solved,beat,'scalar'),keys:[] as string[]};
  });
  const used=new Set<string>();
  const shots=plans.map(plan=>{
    if(!plan)return;
    const {keys,...shot}=plan;
    const variant='variant' in plan?plan.variant:undefined;
    const view=used.has(plan.view)&&variant&&!used.has(variant)?variant:plan.view;
    used.add(view);
    return {...shot,view,inputs:keys.map(key=>({key,...facts[key]}))};
  });
  const directions=sequence.map((beat,i)=>({...obligations(beat),view:shots[i]?.view,engine:shots[i]?.engine}));
  return {shots,directions,facts,values,models};
}

// Pick unique, ordered speech anchors. When timings are unavailable the
// player retains its normalized, seekable clock.
export function speechAnchors(s:string,count:number){
  // Preserve a complete sentence when it already maps to a single step.
  // A comma inside a formula or a premise is not a separate state.
  const sentences=s.split(/(?<=[.!?])\s+/u).map(x=>x.trim()).filter(Boolean);
  const parts=sentences.length===count?sentences:
    s.split(/(?<=[.!?;])\s+|,\s+(?!\d|[A-Z](?:,|\s+phẩy))/u).map(x=>x.trim()).filter(Boolean);
  if(parts.length<count||count<2)return [];
  return Array.from({length:count},(_,i)=>parts[Math.floor(i*parts.length/count)]);
}
