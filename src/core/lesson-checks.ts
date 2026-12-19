// Capture the actual grid after plug-ins and scripts have created the cells.
// Keep differently sized grids and different SVG groups separate.
export function mountedGridCounts(){
  const counts:number[][]=[];
  for(const parent of document.querySelectorAll('.h5-body svg, .h5-body svg g')){
    const bySize=new Map<string,Map<string,number>>();
    for(const cell of parent.querySelectorAll(':scope > rect')){
      if(cell.closest('defs,clipPath,mask')||!cell.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))continue;
      const {width,height}=cell.getBoundingClientRect();
      if(width<1||height<1)continue;
      // A highlight may be scaled independently by an animation.
      const box=(cell as SVGRectElement).getBBox();
      const size=box.width+'x'+box.height;
      const color=getComputedStyle(cell).fill;
      const colors=bySize.get(size)??new Map<string,number>();
      colors.set(color,(colors.get(color)??0)+1);
      bySize.set(size,colors);
    }
    for(const colors of bySize.values())if(colors.size===2)counts.push([...colors.values()]);
  }
  return counts;
}

// These are prompts for subject review. Do not rewrite narration or count a
// matching answer alone as proof of the explanation.
export function scopeWarnings(narration:string){
  const warnings:string[]=[];
  if(/(?:hễ|cứ|mọi câu|bất kỳ câu)[^.!?]{0,38}\bdid\b[^.!?]{0,70}nguyên mẫu/iu.test(narration)&&
     !/trợ động từ/iu.test(narration))warnings.push('auxiliary-scope');
  if(/phân tầng[^.!?]{0,100}(?:đo đúng|đo chính xác|đảm bảo|bảo đảm)[^.!?]{0,30}tỷ lệ phản hồi/iu.test(narration)&&
     !/(?:^|[^\p{L}])(?:nếu|khi|không)(?!\p{L})|theo dõi|ghi nhận|ghi lại/iu.test(narration))warnings.push('response-denominator');
  return warnings;
}

// Static SVGs with an explicit tie across a bundle. Count distinct stick
// coordinates, excluding the arrows and loose sticks outside the tie.
export function incompleteTen(svg:string){
  if(/\btransform\s*=/.test(svg))return false;
  function coord(tag:string,key:string){
    return Number(tag.match(new RegExp('\\s'+key+'=["\']([0-9.+-]+)["\']'))?.[1]);
  }
  const lines=[...svg.matchAll(/<line\s[^>]*>/gu)].filter(([tag])=>!tag.includes('marker-'))
    .map(([tag])=>({x:coord(tag,'x1'),y:coord(tag,'y1'),end:coord(tag,'x2'),bottom:coord(tag,'y2')}));
  for(const [box] of svg.matchAll(/<rect\s[^>]*>/gu)){
    const x=coord(box,'x'),y=coord(box,'y'),w=coord(box,'width'),h=coord(box,'height');
    if(!lines.some(l=>l.x===x && l.end===x+w && l.y===l.bottom && Math.abs(l.y-y-h/2)<h*.12))continue;
    const count=new Set(lines.filter(l=>l.x===l.end && l.x>x && l.x<x+w &&
      Math.abs(l.y-y)<h*.2 && Math.abs(l.bottom-y-h)<h*.2).map(l=>l.x)).size;
    if(count>1 && count!==10)return true;
  }
  return false;
}


type Label={text?:string};
export function gridMismatch(labels?:Label[],grids:number[][]=[]){
      const text=labels?.map(l=>l.text).join(' ')??'';
      for(const [a,c] of grids){
        const total=a+c;
        if(total<10||!new RegExp('(?:^|\\D)'+total+'\\s*ô(?!\\p{L})','iu').test(text))continue;
        for(const m of text.matchAll(/(\d+)\s*ô\s*[·(=:–-]\s*(\d+(?:[.,]\d+)?)\s*%/giu)){
          const n=Number(m[1]);
          if(Math.abs(n/total*100-Number(m[2].replace(',','.')))<.01 && n!==a && n!==c)
            return true;
        }
      }
  return false;
}

export function contradictsUncertainty(narration:string,labels?:Label[]){
      // A possible value that has not been established is not thereby false.
      // Qualify the claim being rejected, e.g. "suy rộng ...", not the value.
      for(const {text} of labels??[]){
        const pct=text?.trim().match(/^(\d+(?:[.,]\d+)?)\s*%\s*[:–-]?\s*\(?sai\)?[.!]?$/iu);
        if(!pct)continue;
        const uncertain=narration.matchAll(/(?:chưa thể|không thể|chưa đủ (?:dữ liệu|bằng chứng) để)\s+(?:kết luận|khẳng định|suy ra)[^\d.!?]{0,45}(\d+(?:[.,]\d+)?)\s*%/giu);
        if([...uncertain].some(m=>m[1].replace(',','.')===pct[1].replace(',','.')))
          return true;
      }
  return false;
}

export function scopeErrors(lines:string[]){
  return lines.flatMap((line,i)=>scopeWarnings(line).map(key=>'Cảnh '+(i+1)+'. '+(key==='auxiliary-scope'
    ?'Chỉ áp dụng quy tắc nguyên mẫu khi did là trợ động từ của động từ đang xét.'
    :'Phân tầng không tự xác định tỷ lệ phản hồi. Nêu rõ mẫu số mời và việc theo dõi phản hồi.')));
}
