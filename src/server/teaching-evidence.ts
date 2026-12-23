// Run in the same document as the teaching artwork. Read the rendered geometry,
// including script-mounted widgets, without executing any authored JS in Node.
export function inspectTeachingEvidence(narration: string): string[] {
  const root = document.querySelector('.h5-body') || document.body;
  const issues = new Set<string>();
  function visible(e: Element) {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    for (let p: Element|null = e; p && p !== root; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity < .3) return false;
    }
    return true;
  }
  const heading = document.querySelector('.h5-title');
  const title = heading?.textContent || '';
  // A section ABC only proves the base diagonal. Look at the current
  // painted vertices, not hidden slides, narration, or prose beside it.
  const task=title+' '+narration;
  if (/đường chéo không gian|AC[′’']|AC phẩy|(?:kiểm tra|kiểm chứng).*trên (?:hình )?hộp/iu.test(task)
      && !/chỉ (?:xét|tính|vẽ) (?:mặt |đường chéo )?đáy/iu.test(task)) {
    const vertices=new Set(Array.from(root.querySelectorAll('svg text'))
      .filter(el=>!el.closest('defs,marker') && visible(el))
      .map(el=>el.textContent?.trim().replace(/['’]/gu,'′')));
    if (vertices.has('A') && vertices.has('B') && vertices.has('C') &&
        !vertices.has('C′') && !vertices.has('C1') && !vertices.has('C₁') &&
        (vertices.size<=6 || /AC[′’']|AC phẩy|ba cạnh vuông góc|trên (?:hình )?hộp/iu.test(task)) &&
        !['E','F','G','H'].every(x=>vertices.has(x)))
      issues.add('Đang kiểm tra đường chéo không gian nhưng hình chỉ có đáy ABC. Giữ hình hộp có đoạn AC′ hoặc mặt cắt ACC′ với đúng đỉnh C′.');
  }
  if (heading && title.trim() && visible(heading)) {
    const range = document.createRange();
    range.selectNodeContents(heading);
    for (const r of range.getClientRects()) {
      if (r.width<20 || r.height<6) continue;
      let blocked=0;
      for(const at of [.2,.35,.5,.65,.8]) {
        const stack=document.elementsFromPoint(r.left+r.width*at,r.top+r.height*.55);
        const front: Element | undefined = stack.find(el=>heading.contains(el) || (root.contains(el) && !el.contains(heading) &&
          visible(el) && (/^(?:svg|canvas|img)$/i.test(el.localName) ||
          /^rgb\(/.test(getComputedStyle(el).backgroundColor))));
        if(front && !heading.contains(front) && !front.contains(heading)) blocked++;
      }
      if(blocked>=3) issues.add('Hình hoặc nền nội dung che tiêu đề. Tách hàng tiêu đề khỏi vùng mô phỏng, tính lại chiều cao và khoảng cách cho cả hai tỷ lệ.');
    }
  }
  // Check actual line fragments against the intersection of all clipping
  // ancestors. A panel can fit perfectly while its last line disappears.
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  const line=document.createRange();
  let remaining=800;
  for(let node=walker.nextNode();node && remaining-- > 0;node=walker.nextNode()){
    const el=node.parentElement, value=node.textContent?.trim();
    if(!el || !value || el.closest('svg,style,script,template,.katex-mathml,[hidden]') ||
        (el.closest('[aria-hidden="true"]') && !el.closest('.katex-html')) || !visible(el))continue;
    let x=0,y=0,right=innerWidth,bottom=innerHeight;
    for(let p:Element|null=el;p;p=p.parentElement){
      const style=getComputedStyle(p);
      const clipX=/^(hidden|clip)$/.test(style.overflowX),clipY=/^(hidden|clip)$/.test(style.overflowY);
      if(!clipX && !clipY)continue;
      const r=p.getBoundingClientRect();
      if(clipX){x=Math.max(x,r.left);right=Math.min(right,r.right)}
      if(clipY){y=Math.max(y,r.top);bottom=Math.min(bottom,r.bottom)}
    }
    line.selectNodeContents(node);
    for(const r of line.getClientRects()){
      if(r.width<5 || r.height<6)continue;
      const w=Math.max(0,Math.min(right,r.right)-Math.max(x,r.left));
      const h=Math.max(0,Math.min(bottom,r.bottom)-Math.max(y,r.top));
      if(w<r.width-Math.max(3,r.height*.45) || h<r.height*.7){
        issues.add('Chữ bị cắt trong khung “'+value.slice(0,50)+'”. Tách dòng hoặc tăng chiều cao khung, giữ đủ nội dung ở cả hai tỷ lệ.');
        break;
      }
    }
    if(issues.size>=5)break;
  }
  for(const svg of root.querySelectorAll('svg')){
    const sprites=Array.from(svg.querySelectorAll('[data-scene-asset]')).slice(0,64).filter(visible)
      .map(el=>el.getBoundingClientRect()).filter(r=>r.height<svg.getBoundingClientRect().height*.45);
    if(!sprites.length)continue;
    for(const label of Array.from(svg.querySelectorAll('text')).slice(0,120)){
      if(label.closest('defs,marker,clipPath,[data-scene-asset]') || !visible(label))continue;
      const r=label.getBoundingClientRect();
      if(sprites.some(b=>Math.min(b.right,r.right)-Math.max(b.left,r.left)>Math.min(8,r.width*.4) &&
          Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>r.height*.3))
        issues.add('Nhãn “'+label.textContent?.slice(0,40)+'” chồng lên vật thể. Dành làn chữ riêng ngoài vùng chuyển động.');
    }
  }
  const text = (root as HTMLElement).innerText || '';
  const subject = title + ' ' + narration;
  // Test only unambiguous named measurements. A sequence with different values
  // (e.g. voltage before/after a change) is not a constant.
  function quantities(s: string) {
    const result = new Map<string, Set<number>>();
    const re = /(?:^|[\s(,])([A-Za-z][₀-₉0-9]?)\s*=\s*(\d+(?:[.,]\d+)?)\s*(kN|kW|km\/h|cm|mm|km|m|V|Ω|A|W|Hz|kg|MPa|Pa|N)(?=$|[\s,.;)])/gu;
    for (const m of s.matchAll(re)) {
      const key = m[1].normalize('NFKC') + ' (' + m[3] + ')';
      const values = result.get(key) || new Set<number>();
      values.add(Number(m[2].replace(',', '.')));
      result.set(key, values);
    }
    return result;
  }
  const captions = quantities(text);
  for (const [key, spoken] of quantities(narration)) {
    const shown = captions.get(key);
    if (spoken.size === 1 && shown?.size === 1 && !shown.has([...spoken][0]))
      issues.add(key + ' trong lời là ' + [...spoken][0] + ' nhưng trên hình là ' + [...shown][0] + '. Đối chiếu dữ kiện trước khi dựng lại.');
  }
  for (const rail of root.querySelectorAll('.ev-tl-rail-wrap')) {
    const years = Array.from(rail.querySelectorAll('.ev-tl-card'), c=>Number(c.firstElementChild?.textContent?.trim()));
    if (years.length < 3 || !years.every((y,i)=>Number.isInteger(y) && y>0 && (!i || y>years[i-1]))) continue;
    const ticks = Array.from(rail.querySelectorAll('.ev-tl-dot')).filter(visible).map(e=>e.getBoundingClientRect());
    if (ticks.length !== years.length) continue;
    const a=ticks[0], b=ticks[ticks.length-1];
    const axis = Math.abs(b.x-a.x) > Math.abs(b.y-a.y) ? 'x' : 'y';
    if (years.some((y,i)=>Math.abs(ticks[i][axis]-a[axis]-(b[axis]-a[axis])*(y-years[0])/(years[years.length-1]-years[0]))>3))
      issues.add('Khoảng cách các mốc không theo hiệu năm. Dùng year dạng số, proportional:true và giữ đúng thứ tự mốc.');
  }
  for (const svg of root.querySelectorAll<SVGSVGElement>('svg')) {
    if (!visible(svg)) continue;
    for (const sample of svg.querySelectorAll('text[fill][data-cue], text[fill][data-wcag-specimen]')) {
      const paint=sample.getAttribute('fill')!.toLowerCase();
      if (!/^#[a-f0-9]{6}$/.test(paint) || !visible(sample)) continue;
      if (!sample.hasAttribute('data-wcag-specimen') && !sample.getAttribute('data-cue')?.toLowerCase().includes(paint)) continue;
      const rgb = [1,3,5].map(i=>parseInt(paint.slice(i,i+2),16)).join(', ');
      if (getComputedStyle(sample).fill !== 'rgb('+rgb+')') issues.add('Chữ mẫu khác màu công bố '+paint+'. Giữ nguyên màu thật khi nhấn mạnh.');
    }
    // A wire crossing both rails outside the load branches bypasses them.
    // Sample strokes in screen coordinates so transforms, relative commands,
    // separate path elements and a single closed path are treated alike.
    const labels=Array.from(svg.querySelectorAll('text')).filter(visible);
    const resistors=labels.filter(e=>/\d\s*Ω/.test(e.textContent || ''));
    if (!/điện trở|mạch|dòng điện|song song|parallel/iu.test(subject) || resistors.length<2 ||
      !labels.some(e=>/\d\s*V\b/i.test(e.textContent || ''))) continue;
    const wires=Array.from(svg.querySelectorAll<SVGGeometryElement>('path,line,polyline'))
      .filter(e=>!e.closest('defs,marker,clipPath') && getComputedStyle(e).stroke!=='none' && e.getScreenCTM())
      .map(e=>({e,r:e.getBoundingClientRect(),inv:e.getScreenCTM()!.inverse()}));
    if (!wires.length || wires.length>150) continue;
    const parts=Array.from(svg.querySelectorAll('rect,circle,ellipse,polygon,text')).filter(visible)
      .map(e=>e.getBoundingClientRect()).filter(b=>b.width>7 && b.height>7);
    const hits=(x:number,y:number)=>wires.some(({e,r,inv})=>x>=r.left-1 && x<=r.right+1 && y>=r.top-1 && y<=r.bottom+1 &&
      e.isPointInStroke(new DOMPoint(x,y).matrixTransform(inv)));
    // A lead terminating at the midpoint of one of two unequal,
    // isolated parallel plates ends at a cell, not a second full rail.
    const plates=wires.map(w=>w.r).filter(b=>b.height<1&&b.width>8);
    const cellTerminal=(x:number,y:number)=>plates.some(a=>
      Math.abs(a.top-y)<1 && Math.abs((a.left+a.right)/2-x)<1 &&
      !hits(a.left-3,y)&&!hits(a.right+3,y)&&plates.some(b=>
        Math.abs((b.left+b.right)/2-x)<1 && Math.abs(b.top-y)>4 &&
        Math.abs(b.top-y)<Math.max(a.width,b.width) &&
        Math.min(a.width,b.width)<.85*Math.max(a.width,b.width) &&
        !hits(b.left-3,b.top)&&!hits(b.right+3,b.top)&&!hits(x,(b.top+y)/2)));
    for (const {r} of wires) {
      if (r.height<svg.getBoundingClientRect().height*.38) continue;
      for (const x of [r.left,r.right]) {
        if (parts.some(b=>b.left<=x && b.right>=x && b.top<r.bottom-6 && b.bottom>r.top+6)) continue;
        if (![1,-1].some(dir=>[r.top,r.bottom].every(y=>[4,12,24].every(d=>hits(x+d*dir,y))))) continue;
        if (cellTerminal(x,r.top)||cellTerminal(x,r.bottom))continue;
        if (Array.from({length:41},(_,i)=>i).every(i=>hits(x,r.top+r.height*i/40)))
          issues.add('Dây dẫn trống nối tắt hai thanh cái bên ngoài các điện trở. Không khép khung dây quanh các nhánh. Dùng PhysicsViz.parallelCircuit hoặc ngắt dây tại từng linh kiện.');
      }
    }
  }
  return [...issues];
}
