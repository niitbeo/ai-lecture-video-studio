import type {VideoBeat} from './video-dsl';
import type {LessonFact} from './lesson-facts';

type Speech=Pick<VideoBeat,'title'|'narration'>;
type Rule={keys:string; match:(s:string,title:string,source:string)=>boolean};
// The lesson, not its domain name or the order of a scene, determines which
// quantities are available. Each relation owns a projection with named inputs.
export const bindings={
  'scale-comparison':{keys:'lengthM widthM',match:(s,t)=>new Set([...s.slice(t.length).matchAll(/1\s*[:/]\s*(\d+)/gu)].map(m=>m[1])).size===2&&/đối chiếu|so sánh|cùng thước/iu.test(s)&&!/diện tích|\?/iu.test(s)},
  'scale-inverse':{keys:'lengthM widthM areaM2',match:(s,t)=>/kiểm.*ngược|từ (?:bản vẽ|giấy).*thật|quy (?:về|ngược)/iu.test(s)&&/1\s*[:/]\s*\d+/u.test(s.slice(t.length))&&(/cm/iu.test(s)||/nhân.*chia (?:cho )?100/iu.test(s))&&!/\?/u.test(s)},
  'sampling-process':{keys:'population respondents',match:s=>/mời ngẫu nhiên|chọn ngẫu nhiên/iu.test(s)&&/được mời/iu.test(s)&&/phản hồi/iu.test(s)&&/nhắc|rà soát|liên hệ lại/iu.test(s)&&!/không (?:nên )?(?:mời|chọn|lưu)/iu.test(s)},
  'margin-proof':{keys:'quantity margin fixed breakEven profit',match:(s,t)=>/kiểm|ngược/iu.test(t)&&/nhân|×/iu.test(s)&&/đảm phí|lãi góp/iu.test(s)&&!/doanh thu|tổng chi phí/iu.test(s)},
  'order-comparison':{keys:'breakEven price quantity revenue cost profit',match:(s,t)=>/hòa vốn|hoà vốn/iu.test(s)&&/so sánh|cạnh nhau|đối chiếu/iu.test(s)&&/doanh thu/iu.test(s)&&/chi phí/iu.test(s)&&!/kiểm (tra|chứng)/iu.test(t)},
  'parallel-reduction':{keys:'r1 r2 volts resistance',match:(s,t)=>/tương đương|một vòng|thay thế/iu.test(t)&&/tích|nhân|×/iu.test(s)&&/chia|tổng|\+/iu.test(s)&&!/\?/u.test(s)},
  'ohm-check':{keys:'r1 r2 i1 i2 volts current resistance',match:(s,t)=>/kiểm (tra|chứng)|đối chiếu/iu.test(t)&&/định luật [ôo]m|chia|U\s*\/\s*I/iu.test(s)&&/nhánh|dòng/iu.test(s)&&!/I₁\s*\+|cộng|tổng hai/iu.test(s)},
  'base-plane':{keys:'a b baseDiagonal',match:(s,t)=>/ABCD|mặt đáy|tam giác ABC/iu.test(s)&&/vuông|góc|mặt đáy/iu.test(t)&&!/bình phương|không gian|ACC[′’']/iu.test(s)},
  'section':{keys:'a b h baseDiagonal',match:(s,t)=>/ACC[′’']|mặt (?:phẳng )?chéo|mặt cắt/iu.test(s)&&/vuông góc|vuông tại/iu.test(s)&&!/tính độ dài|bình phương/iu.test(t)},
  'support-distance':{keys:'span at load Ay By',match:(s,t)=>/gối|tải/iu.test(t)&&/cách|khoảng cách|gần lực/iu.test(s)&&/lớn hơn|nhỏ hơn|gánh/iu.test(s)&&!/mô.?men/iu.test(t)},
  'vertical-equilibrium':{keys:'span at load Ay By',match:(s,t)=>/cân bằng đứng/iu.test(t)&&/trừ|−/iu.test(s)&&/Ay/iu.test(s)&&/By/iu.test(s)},
  'reaction':{keys:'load span at Ay By',match:(s,t)=>/gối|dầm|phản lực/iu.test(s)&&/ngang|Ax|A_x/iu.test(s)&&/tách|phản lực|vật thể tự do/iu.test(t)&&!/mô.?men|tổng lực|cân bằng lực/iu.test(t)},
  'pivot-check':{keys:'load span at Ay momentB',match:s=>/(?:quanh|tại|đối với)\s*(?:gối |điểm )?(?:con lăn )?B\b/iu.test(s)&&/kiểm (?:tra|chứng)|đối chiếu/iu.test(s)&&/mô.?men|nhân|kN.m/iu.test(s)},
  'branch-sum':{keys:'current i1 i2',match:(s,t)=>/quy tắc nút|tách.*nhánh|chia.*nhánh|tại nút/iu.test(s)&&/nút|dòng tổng|tổng dòng/iu.test(t)&&!/tương đương/iu.test(t)},
  'branch-scale':{keys:'current i1 i2',match:s=>/trục tung|chiều cao cột|biểu đồ cột|độ cao/iu.test(s)&&/dòng|ampe|I[₁1]/iu.test(s)},
  'relative-velocity':{keys:'v1 v2 closingSpeed',match:(s,t,source)=>/cùng chiều/iu.test(source)&&/hệ quy chiếu|vận tốc tương đối|so với xe/iu.test(s)&&!/thời gian|vị trí gặp|kiểm (?:tra|chứng)/iu.test(t)&&!/dự đoán|mở đầu/iu.test(t)},
  'parent-cross':{keys:'homoDominant heterozygous homoRecessive',match:(s,t,source)=>/\?/u.test(s)&&/lai|bố mẹ/iu.test(s)&&/\b([A-Z])([a-z])\s*[×x*]\s*\1\2\b/u.test(source)&&!/kiểm (tra|chứng)|kết luận/iu.test(t)},
  'phenotype':{keys:'homoDominant heterozygous homoRecessive dominantPct recessivePct',match:(s,t)=>/kiểu hình|trội hoàn toàn/iu.test(s)&&/tỷ lệ|tỉ lệ|%|phần trăm/iu.test(s)&&!/kiểm|kết luận|quan sát/iu.test(t)&&!/\?/u.test(s)},
  'sample-rate':{keys:'votes respondents samplePct',match:(s,t)=>/tỷ lệ|tỉ lệ|mẫu số|%/iu.test(s)&&/trả lời/iu.test(s)&&!/thuộc khoa|toàn khoa|tổng thể|đại diện|so sánh|suy rộng|khảo sát nào|\?/iu.test(s)&&!/đối chiếu/iu.test(t)},
  'comparison-count':{keys:'element_0',match:(s,t)=>/tuần tự|tuyến tính/iu.test(s)&&/nhị phân/iu.test(s)&&/so sánh|số lần|đếm/iu.test(t)},
  'unit-margin':{keys:'price variable margin',match:(s,t)=>/đảm phí|lãi góp|lợi nhuận góp/iu.test(t)&&/giá bán|biến phí/iu.test(s)&&!/đồ thị|kiểm (?:tra|chứng)/iu.test(t)},
  'sold-rate':{keys:'roomRevenue soldRooms adr',match:(s,t)=>/\bADR\b/iu.test(t)&&!/RevPAR|công suất/iu.test(s)&&/phòng bán|phòng đã bán/iu.test(s)},
  'available-rate':{keys:'roomRevenue totalRooms revpar soldRooms',match:(s,t)=>/\bRevPAR\b/iu.test(t)&&!/ADR/iu.test(s)&&/khả dụng/iu.test(s)},
  'physical-room':{keys:'lengthM widthM',match:(s,t)=>/phòng|thông thủy/iu.test(t)&&/dài/iu.test(s)&&/rộng/iu.test(s)&&/\?/u.test(s)},
} satisfies Record<string,Rule>;
export type Binding=keyof typeof bindings;

export function bindRelation(source:string,beat:Speech,facts:Record<string,LessonFact>){
  const speech=beat.title+' '+beat.narration;
  for(const [view,spec] of Object.entries<Rule>(bindings)){
    const keys=spec.keys.split(' ');
    if(keys.every(key=>Number.isFinite(facts[key]?.value))&&spec.match(speech,beat.title,source))
      return {view:view as Binding,keys,engine:'custom-svg-metaphor'};
  }
}

// Dimensions are a relation, not a bag of numbers. Only accept an unambiguous
// nearby annotation; perspective and oblique projections use different scales.
export function checkDimensionLabels(rows:unknown[][],speech:string){
  const labels=rows.filter(r=>r[0]==='text').map(r=>({x:Number(r[1]),y:Number(r[2]),text:String(r[3]).trim()}));
  for(const [,a,b,size,unit] of speech.matchAll(/\b([A-Z])([A-Z])\s*(?:dài|bằng|=|là)\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|dm|m)\b/g)){
    const vertex=(s:string)=>labels.filter(l=>l.text===s);
    const [p]=vertex(a),[q]=vertex(b);
    if(!p||!q||vertex(a).length!==1||vertex(b).length!==1)continue;
    const dx=q.x-p.x,dy=q.y-p.y,len=dx*dx+dy*dy;
    if(!len||Math.min(Math.abs(dx),Math.abs(dy))>.01*Math.sqrt(len))continue;
    const near=labels.filter(l=>{
      const x=l.x-p.x,y=l.y-p.y;
      return /^\d+(?:[.,]\d+)?\s*(?:mm|cm|dm|m)$/.test(l.text)&&l.text.replace(/[\d.,\s]/g,'')===unit&&
        Math.abs((x*dx+y*dy)/len-.5)<.18&&Math.abs(x*dy-y*dx)/len<.4;
    });
    if(near.length===1&&parseFloat(near[0].text.replace(',','.'))!==Number(size.replace(',','.')))
      throw Error('Sai nhãn cạnh '+a+b+' trên hình. Lời giảng nêu '+size+' '+unit+', hình ghi '+near[0].text);
  }
}
