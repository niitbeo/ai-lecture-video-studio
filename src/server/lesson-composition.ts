// Describe geometry inside the drawing, independent of the notes, template,
// theme and placement of the drawing. Runs in Chrome after seeking.
export function teachingComposition():string|undefined {
  const body=document.querySelector('.h5-body');
  if(!body)return;
  const art=body.querySelector('.board-art')||body;
  const visible=(e:Element)=>{
    const b=e.getBoundingClientRect();
    if(!b.width && !b.height)return false;
    for(let p:Element|null=e;p&&p!==art;p=p.parentElement){
      const c=getComputedStyle(p);
      if(c.display==='none'||c.visibility==='hidden'||Number(c.opacity)<.3)return false;
    }
    return true;
  };
  // Rows rendered by a plugin as HTML can repeat an earlier SVG array.
  const arrays=Array.from(art.querySelectorAll('[data-keep-columns], [role="row"], tr')).map(group=>
    Array.from(group.children).filter(visible).map(el=>({
      b:el.getBoundingClientRect(),index:/^\[(\d+)\]\s*\S+/u.exec(el.textContent?.trim()||'')?.[1],
    }))).filter(row=>row.length>=5 && row.every(({b,index},i)=>
      index!==undefined && Number(index)===Number(row[0].index)+i && Math.abs(b.top-row[0].b.top)<4));
  if(arrays.length===1)return 'cells:row:'+arrays[0].length;
  const marks=Array.from(art.querySelectorAll('svg text')).filter(visible).map(el=>el.textContent?.trim()||'');
  const vertices=marks.filter(t=>/^[A-Z][′']?$/.test(t));
  if(new Set(vertices).size>=7 && vertices.length-new Set(vertices).size>=3 && vertices.some(v=>v.length===2))
    return 'solid:with-section';
  const samples=Array.from(art.querySelectorAll('[data-wcag-specimen]')).filter(visible);
  if(samples.length>=2 && art.querySelector('.proof-samples')){
    // Two complete posters each repeat a heading above a different caption.
    // A pair of standalone text swatches cannot satisfy this geometry.
    const pages=Array.from(art.querySelectorAll('.proof-page')).filter(visible);
    if(samples.length===4&&pages.length===2&&pages.every(page=>{
      const parts=Array.from(page.querySelectorAll('[data-wcag-specimen]')).filter(visible);
      return parts.length===2&&parts[0].getBoundingClientRect().bottom<=parts[1].getBoundingClientRect().top;
    }))return 'type:poster-comparison';
    if(samples.length===2&&samples[0].parentElement?.parentElement===samples[1].parentElement?.parentElement&&
       samples[0].getBoundingClientRect().bottom<=samples[1].getBoundingClientRect().top&&
       !art.querySelector('strong,progress,.type-rule,.print-mark')&&
       getComputedStyle(samples[0].parentElement!.parentElement!).backgroundColor===getComputedStyle(samples[0]).backgroundColor)
      return 'type:single-poster';
    if(art.querySelector('.print-mark') && visible(art.querySelector('.print-mark')!))return 'type:illustrated-poster';
    if(samples.every(s=>parseFloat(getComputedStyle(s).borderTopWidth)>3))return 'type:swatches';
    if(samples.every(s=>getComputedStyle(s).borderRadius==='50%'))return 'type:loupe';
    const rules=Array.from(art.querySelectorAll('.type-rule')).filter(visible);
    if(rules.length===2 && Math.abs(rules[0].getBoundingClientRect().width-rules[1].getBoundingClientRect().width)>20 &&
      parseFloat(getComputedStyle(samples[0]).fontSize)>1.3*parseFloat(getComputedStyle(samples[1]).fontSize))return 'type:hierarchy-rulers';
    if(art.querySelectorAll('progress[max][value]').length===samples.length &&
      Array.from(art.querySelectorAll('progress')).every(visible))return 'type:contrast-scale';
    if(art.querySelector('.sample-5') && getComputedStyle(samples[0].parentElement!).display==='flex')return 'type:proof-columns';
    if(art.querySelector('.sample-0'))return 'type:poster';
    const r=samples.map(el=>el.getBoundingClientRect());
    const dx=Math.abs(r[0].x-r[1].x),dy=Math.abs(r[0].y-r[1].y);
    if(dx>20&&dy>20)return 'type:diagonal';
    if(dx>20)return r.length>2?'type:columns':'type:pair';
    return 'type:ladder';
  }
  for(const svg of art.querySelectorAll('svg')){
    if(!visible(svg)||svg.closest('defs,marker'))continue;
    const box=svg.getBoundingClientRect();
    if(box.width<innerWidth*.22||box.height<innerHeight*.12)continue;
    const text=Array.from(svg.querySelectorAll('text')).filter(visible);
    const labels=text.map(t=>t.textContent?.trim()||'');
    // Inspect the diagram, not the surrounding split pane. A repeated
    // dashboard can be embedded inside a much larger composition.
    const caption=labels.join(' ');
    const segments=Array.from(svg.querySelectorAll('line')).filter(visible).map(l=>l.getBoundingClientRect());
    const ticks=segments.filter(r=>r.width<2&&r.height>4&&r.height<box.height*.17);
    const graduations=ticks.filter(a=>ticks.filter(b=>Math.abs(b.top-a.top)<3).length>=5);
    if(graduations.some(a=>graduations.some(b=>Math.abs(b.y-a.y)>box.height*.19))&&
      /\b(?:mm|cm|m)\b/i.test(caption))return 'measurement:two-rulers';
    if(/low\s*=|đầu trái/iu.test(caption)&&/high\s*=|đầu phải/iu.test(caption)&&
      segments.some(r=>r.width>box.width*.45&&r.height<3)&&Array.from(svg.querySelectorAll('circle')).some(c=>{
        const r=c.getBoundingClientRect();
        return segments.some(l=>l.width>box.width*.45 && l.height<3 &&
          r.top+r.height/2>=l.top-3 && r.top+r.height/2<=l.top+l.height+3 &&
          r.left>l.left && r.right<l.left+l.width);
      }))return 'interval:midpoint';
    if(art.querySelector('.lesson-transfer'))return 'flow:single-transfer';
    // A second camera angle on the same eight vertices is still a bare box.
    // A section or a second drawing must contribute visible evidence.
    if(labels.length===8 && ['A','B','C','D'].every(name=>labels.includes(name) &&
      (labels.includes(name+'′')||labels.includes(name+"'"))) &&
      svg.querySelectorAll('line,path,polygon').length>=6)return 'solid:box-only';
    const vertices=labels.filter(s=>/^[A-Z]′?$/u.test(s));
    if(vertices.length===3 && new Set(vertices).size===3){
      const lengths=[...new Set(labels.flatMap(t=>t.match(/\d+(?:[,.]\d+)?\s*(?:mm|cm|km|m)(?![\p{L}²³/])/gu)??[])
        .map(s=>s.replace(/\s/g,'')))].sort((a,b)=>parseFloat(a.replace(',','.'))-parseFloat(b.replace(',','.')));
      if(lengths.length>=2){
        const plane='plane:'+vertices.sort().join('/')+':'+lengths.slice(0,2).join('/');
        // The same named vertices can be used to project a section and to
        // compare the straight distance with the two legs laid end to end.
        // Require a real, separate, equally scaled comparison, not new text.
        const flat=segments.filter(b=>b.height<2 && b.width>box.width*.08);
        const slopes=segments.filter(b=>b.height>box.height*.1 && b.width>box.width*.05);
        for(const base of flat)for(const left of flat){
          if(left.top-base.top<box.height*.09 || Math.abs(base.left-left.left)>2)continue;
          const right=flat.find(b=>Math.abs(left.right-b.left)<2 && Math.abs(left.top-b.top)<2);
          if(!right||right.right<=base.right+4)continue;
          const side=slopes.find(b=>Math.abs(b.left-base.left)<2 && Math.abs(b.bottom-base.top)<2 &&
            Math.abs(Math.hypot(b.width,b.height)-left.width)<2);
          if(side && slopes.some(b=>Math.abs(b.right-base.right)<2 && Math.abs(b.bottom-base.top)<2 &&
            Math.abs(side.right-b.left)<2 && Math.abs(side.top-b.top)<2 &&
            Math.abs(Math.hypot(b.width,b.height)-right.width)<2))return plane+':path-comparison';
        }
        return plane;
      }
    }
    // A voltage and resistance alone may be a chart. Require actual wiring
    // on both axes, or a path spanning the return loop, plus a resistor.
    if(/Ω|ohm/iu.test(caption) && /\d\s*V\b/iu.test(caption)){
      const wires=Array.from(svg.querySelectorAll('line,path,polyline')).filter(visible).map(el=>el.getBoundingClientRect());
      const scale=svg.getScreenCTM();
      const w=scale && svg.viewBox.baseVal.width ? svg.viewBox.baseVal.width*Math.hypot(scale.a,scale.b) : box.width;
      const h=scale && svg.viewBox.baseVal.height ? svg.viewBox.baseVal.height*Math.hypot(scale.c,scale.d) : box.height;
      const loads=Array.from(svg.querySelectorAll('rect')).filter(visible).map(el=>el.getBoundingClientRect())
        .filter(b=>Math.max(b.height,b.width)>w*.06 && Math.min(b.height,b.width)>5 &&
          Math.max(b.height,b.width)>1.35*Math.min(b.height,b.width) && b.width<w*.44 && Math.max(b.height,b.width)<5*Math.min(b.height,b.width));
      const loop=wires.some(b=>b.width>w*.36&&b.height>h*.30) ||
        (wires.filter(b=>b.width>w*.12&&b.height<4).length>=2 &&
          wires.filter(b=>b.height>h*.07&&b.width<4).length>=2);
      if(loop && loads.length && loads.length<=4){
        // A row of horizontal loads and a stack on a vertical branch are
        // different arrangements even with identical electrical values.
        const horizontal=loads.filter(b=>b.width>b.height).length;
        return 'circuit:loop:'+loads.length+(horizontal?':horizontal:'+horizontal:'');
      }
    }
    // Two labelled parents above a descendant, regardless of whether
    // the animation follows the cross forwards or backwards.
    if(/F[₁1]|đời con/iu.test(caption) && /alen|hoa|kiểu gen|giao tử/iu.test(caption)){
      const parents=text.filter(t=>!/F[₁1]|đời con/iu.test(t.textContent||'') && /\([a-z]{2}\)|^P\s*[:₁₂12]/iu.test(t.textContent?.trim()||''))
        .map(t=>t.getBoundingClientRect());
      if(parents.length===2 && Math.abs(parents[0].top-parents[1].top)<box.height*.09 &&
         Math.abs(parents[0].left-parents[1].left)>box.width*.18 &&
         text.some(t=>/F[₁1]|đời con/iu.test(t.textContent||'') && t.getBoundingClientRect().top>parents[0].top+box.height*.14) &&
         Array.from(svg.querySelectorAll('circle,ellipse,path,use')).filter(visible).length>=5)
        return 'branch:parent-pair';
    }
    const vendor=svg.getAttribute('data-vendor-viz');
    if(vendor && labels.length>=7 && svg.querySelector('circle,path')){
      const fixed=labels.filter(t=>t.length>4&&!/\d/.test(t)).slice(0,4);
      if(fixed.length>=3)return 'instrument:'+vendor+':'+fixed.join('|');
    }
    const years=labels.filter(l=>/^(?:1\d{3}|20\d\d)$/.test(l));
    if(years.length>=3 && labels.some(l=>/^A[.:)]\s/.test(l))&&labels.some(l=>/^B[.:)]\s/.test(l)))
      return 'timeline:choices:'+years.join(',');
    // Some array renderers group all values and indices separately, while
    // others interleave them. Count actual centres in one row, even when
    // the highlight or strikes contribute extra rects.
    const numbers=text.filter(e=>/^-?\d+$/.test(e.textContent!.trim())).map(e=>{
      const b=e.getBoundingClientRect();
      return {x:b.left+b.width/2,y:b.top+b.height/2,n:Number(e.textContent)};
    });
    // An indexed stem plot can have the same lower row of numbers as
    // an array. Require painted stems with a common baseline, varied
    // heights and dots at the actual data points before distinguishing it.
    const stems=Array.from(svg.querySelectorAll('line')).filter(visible).map(e=>e.getBoundingClientRect())
      .filter(r=>r.width<2 && r.height>10);
    if(stems.length>=3 && /chỉ số|index/iu.test(caption)){
      const dots=Array.from(svg.querySelectorAll('circle')).filter(visible).map(e=>e.getBoundingClientRect());
      for(const stem of stems){
        const aligned=stems.filter(r=>Math.abs(r.bottom-stem.bottom)<2 && dots.some(d=>
          Math.abs((d.left+d.right)/2-r.left)<3 && Math.abs((d.top+d.bottom)/2-r.top)<3));
        if(aligned.length>=3 && new Set(aligned.map(r=>Math.round(r.height/5))).size>=3)
          return 'indexed:stem-plot';
      }
    }
    if(numbers.length>=10 && numbers.length<=160 && /target|mid|left|right|chỉ số|index/iu.test(labels.join(' '))){
      for(const point of numbers.filter(p=>p.n===0||p.n===1)){
        const row=numbers.filter(p=>Math.abs(p.y-point.y)<4).sort((a,b)=>a.x-b.x);
        if(row.length>=5&&row.every((p,i)=>p.n===row[0].n+i)&&numbers.length>=2*row.length)
          return 'cells:row:'+row.length;
      }
    }
    // A Punnett square has two genotype columns in each of two rows.
    // Its row and column headers alone look like a gamete tree.
    const genotypeCells=text.filter(t=>/^([A-Za-z])\1$/i.test(t.textContent!.trim())).map(t=>t.getBoundingClientRect());
    if(genotypeCells.length>=4 && genotypeCells.length<=16 && /giao tử|kiểu gen|alen/iu.test(labels.join(' '))){
      const cx=(r:DOMRect)=>r.left+r.width/2;
      const aligned=(a:number,b:number)=>Math.abs(a-b)<4;
      if(genotypeCells.some(a=>genotypeCells.some(b=>cx(b)-cx(a)>box.width*.12&&aligned(a.y,b.y)&&
        genotypeCells.some(c=>c.y-a.y>box.height*.12&&aligned(cx(a),cx(c))&&
          genotypeCells.some(d=>aligned(cx(b),cx(d))&&aligned(c.y,d.y))))))return 'inheritance:2/2';
    }
    const alleles=text.filter(t=>/^[a-z]$/i.test(t.textContent!.trim())).map(t=>t.getBoundingClientRect());
    if(alleles.length>=2 && /(?:giao tử|kiểu gen|alen|hoa|P[12]:)/iu.test(labels.join(' ')) &&
      alleles.some(a=>alleles.some(b=>Math.abs(a.x-b.x)<box.width*.08 && Math.abs(a.y-b.y)>box.height*.15)))
      return 'branch:alleles';
    const title=document.querySelector('.h5-title')?.textContent||'';
    const rects=Array.from(svg.querySelectorAll('rect')).filter(visible).map(e=>e.getBoundingClientRect())
      .filter(r=>r.width>box.width*.032&&r.width<box.width*.24&&r.height>12);
    if(rects.length<=60){
      for(const r of rects){
        const row=rects.filter(b=>Math.abs(b.y-r.y)<4&&Math.abs(b.width-r.width)<4&&Math.abs(b.height-r.height)<4);
        if(row.length<5||row.length<rects.length*.7)continue;
        const centers=text.map(el=>el.getBoundingClientRect()).map(b=>[b.x+b.width/2,b.y+b.height/2]);
        const cells=row.filter(cell=>centers.some(([x,y])=>x>cell.left&&x<cell.right&&y>cell.top&&y<cell.bottom));
        if(cells.length>=5)return 'cells:row:'+cells.length;
      }
    }
    // Count groups of labelled objects, not decorative petals or strokes.
    // Cluster concentric/overlapping circles before counting rows.
    const dots=Array.from(svg.querySelectorAll('circle')).filter(visible).map(el=>el.getBoundingClientRect())
      .filter(r=>r.width>=box.width*.025&&r.width<box.width*.3);
    if(dots.length>=5 && dots.length<60){
      const rows:{y:number;xs:number[]}[]=[];
      for(const d of dots){
        const y=d.top+d.height/2,x=d.left+d.width/2;
        let row=rows.find(r=>Math.abs(r.y-y)<box.height*.085);
        if(!row){row={y,xs:[]};rows.push(row)}
        if(!row.xs.some(cx=>Math.abs(cx-x)<box.width*.07))row.xs.push(x);
      }
      const groups=rows.filter(r=>r.xs.length>=2).sort((a,b)=>a.y-b.y);
      if(groups.length>=2 && groups.at(-1)!.xs.length>=3)
        return 'branch:'+groups[0].xs.length+'/'+groups.at(-1)!.xs.length;
    }
    const genotypes=text.filter(t=>/^[A-Za-z]{2}$/.test(t.textContent?.trim()||'')&&
      /^([a-z])\1$/i.test(t.textContent!.trim()));
    if(genotypes.length>=5){
      const rows:number[][]=[];
      for(const el of genotypes){
        const {x,y}=el.getBoundingClientRect();
        let group=rows.find(row=>Math.abs(row[0]-y)<box.height*.10);
        if(!group)rows.push(group=[y]);
        group.push(x);
      }
      const counts=rows.sort((a,b)=>a[0]-b[0]).map(row=>row.length-1);
      if(counts.length===2)return 'inheritance:'+counts.join('/');
    }
    const all=labels.join(' ');
    if(/kN/iu.test(all) && /dầm|gối|mô.?men|phản lực|gánh tải|A[yx]|V_A/iu.test(title+' '+all)){
      // Two adjoining shares and a full-width bar on a separate row
      // describe force balance, not the support span of a beam.
      const bars=Array.from(svg.querySelectorAll('rect')).filter(visible).map(el=>el.getBoundingClientRect())
        .filter(b=>b.height>6 && b.width>b.height && b.width<box.width*.96);
      if(bars.some(a=>bars.some(b=>a!==b && Math.abs(a.top-b.top)<2 && Math.abs(a.right-b.left)<2 &&
        bars.some(total=>Math.abs(total.top-a.top)>a.height && Math.abs(total.left-a.left)<2 &&
          Math.abs(total.right-b.right)<2))))return 'beam:proportional-balance';
      if(/kN\s*[.·]\s*m/u.test(all) && bars.some(a=>bars.some(b=>a!==b &&
        Math.abs(a.top-b.top)>a.height && Math.abs(a.right-b.right)<2 && Math.abs(a.width-b.width)>3)))
        return 'beam:moment-arms';
      const span=Array.from(svg.querySelectorAll('rect,line,path')).some(e=>{
        const b=e.getBoundingClientRect();
        return b.width>box.width*.4 && b.height<box.height*.12;
      });
      if(span && /kN\s*[.·]\s*m/u.test(all))return 'beam:moment';
      // In a free-body diagram the supports have been removed and two
      // separate upward reactions terminate on the beam.
      // Compare arrow tips to the painted beam, independent of SVG padding
      // and the space set aside for the narration in the two orientations.
      const up=Array.from(svg.querySelectorAll<SVGLineElement>('line[marker-end]')).filter(l=>
        visible(l)&&l.y1.baseVal.value>l.y2.baseVal.value).map(l=>l.getBoundingClientRect());
      const beams=Array.from(svg.querySelectorAll('rect,line,path')).filter(visible)
        .map(e=>e.getBoundingClientRect()).filter(r=>r.width>box.width*.4&&r.height<box.height*.12);
      const reaction=(b:DOMRect,x:number)=>up.some(r=>Math.abs(r.x-x)<.04*b.width &&
        Math.abs(r.top-b.bottom)<.08*b.width && r.height>.12*b.width && r.width<.05*b.width);
      if(beams.some(b=>reaction(b,b.left)&&reaction(b,b.right)))return 'beam:free-body';
      if(span)return 'beam:loads';
    }
  }
}

// Give the retry a concrete teaching operation, while keeping source
// quantities, required tools and interactive controls intact.
export function alternateExplanation(pattern?:string){
  switch(pattern?.split(':')[0]){
    case 'instrument':return 'Tách một đại lượng đang giảng. Dùng thanh chia theo mẫu số hoặc kiểm chứng ngược thay cho cả bảng đồng hồ.';
    case 'cells':return 'Chuyển sang vết thay đổi biên qua từng bước hoặc cây quyết định, không vẽ lại toàn bộ hàng ô.';
    case 'circuit':return 'Phóng vào hai đầu một nhánh, dùng đường dòng tại nút hoặc kiểm tra bằng tam giác U, I, R có đơn vị. Không lặp cả vòng dây chữ nhật.';
    case 'beam':return 'Nếu đã vẽ dầm, dùng đa giác lực theo chiều đứng, hai cánh tay đòn tách rời hoặc các bước cân bằng đại lượng có đơn vị. Không lặp thanh dầm và tải trọng.';
    case 'timeline':return 'Tách nguồn, năm ghi và năm sự kiện thành bảng kiểm chứng chéo. Tránh lặp các mốc và hai nhánh lựa chọn.';
    case 'branch':return 'Dùng bảng tổ hợp hoặc phép nhân xác suất bằng diện tích, không lặp cây phân nhánh.';
    default:return 'Phóng riêng thao tác đang xét, thể hiện sự thay đổi hoặc thực hiện phép kiểm chứng ngược.';
  }
}
