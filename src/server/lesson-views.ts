import {pivotOf} from '@/core/lesson-program';
// Additional projections of the same calculated data. Keep term order and
// units stable across views. No title, project id or exercise-specific answer.
export function verificationView(engine:string,v:Record<string,number>,task:string,replay:boolean){
  const relation=(...values:number[])=>values.every(n=>Number(n.toPrecision(5))===n)?'=':'≈';
  const fmt=(x:number)=>x.toLocaleString('vi-VN',{maximumSignificantDigits:5});
  if((engine==='CivilViz.pointLoadBeam'||engine==='PhysicsViz.vectorDiagram') && v.span>v.at && v.at>0 && v.load>0){
    if(engine==='CivilViz.pointLoadBeam' && /Ax.*(?:bằng|=)\s*0/iu.test(task) && /ngang/iu.test(task) && !/mô.?men/iu.test(task))
    {
      const x=83+434*v.at/v.span;
      const dx=x<300?1:-1;
      return `<svg viewBox="0 0 600 398" fill="currentColor" text-anchor="middle" font-size="23">
        <path stroke="currentColor" stroke-width="9" d="M83 160H517"/>
        <text style="fill:var(--st-ink,currentColor)!important" x="48" y="194">A</text><text style="fill:var(--st-ink,currentColor)!important" x="551" y="166">B</text>
        <g fill="#c2410c">
          <path d="M${x} 59V142" stroke="#c2410c" stroke-width="5"/>
          <path d="M${x} 156l-9-19h18Z"/>
          <text style="fill:var(--st-ink,currentColor)!important" x="${x}" y="33">P = ${fmt(v.load)} kN</text>
        </g>
        <text style="fill:var(--st-ink,currentColor)!important" x="${x+dx*116}" y="98">Cách A ${fmt(v.at)} m</text>
        <g fill="#0284c7">
          <path fill="none" d="M83 288V181M517 288V181" stroke="#0284c7" stroke-width="5"/>
          <path d="M83 165l-9 19h18Z M517 165l-9 19h18Z"/>
          <path d="M78 160H21" stroke="#0284c7" stroke-width="4" stroke-dasharray="6 3"/>
          <path d="M8 160l16-8v16Z"/>
        </g>
        <text style="fill:var(--st-ink,currentColor)!important" x="43" y="127">Ax</text><text style="fill:var(--st-ink,currentColor)!important" x="128" y="250">Ay</text><text style="fill:var(--st-ink,currentColor)!important" x="470" y="250">By</text>
        <text style="fill:var(--st-ink,currentColor)!important" x="300" y="228">AB = ${fmt(v.span)} m</text>
        <text style="fill:var(--st-ink,currentColor)!important" x="300" y="296">ΣFx = 0</text><text style="fill:var(--st-ink,currentColor)!important" x="300" y="361">Ax = 0 kN</text></svg>`;
    }
    // Mentioning a reaction at A and a moment in a later sentence
    // does not make this a torque calculation about A.
    const bothSupports=/tại (?:gối )?A\b[^.!?]{0,80}tại (?:gối )?B\b|hai gối|các gối/iu.test(task);
    const summary=bothSupports && /tổng phản lực|cân bằng tĩnh|phân bố lực|kết quả/iu.test(task) &&
      !/mô.?men (?:quanh|tại|đối với)/iu.test(task);
    if((summary||/truyền lực|phân tải/iu.test(task)) && v.Ay>0 && v.By>0&&Math.abs(v.Ay+v.By-v.load)<1e-7*v.load){
      const left=200*v.Ay/v.load,split=150+left;
      return `<svg viewBox="0 0 500 345" fill="currentColor" text-anchor="middle" font-size="23" aria-label="Phân tải về hai gối">
        <text x="250" y="34">P = ${fmt(v.load)} kN</text>
        <path d="M150 58H${split} C${split} 165 ${31+left} 144 ${31+left} 243 H31 C31 144 150 165 150 58" fill="#0284c7"/>
        <path d="M${split} 58H350 C350 165 469 144 469 243 H${269+left} C${269+left} 144 ${split} 165 ${split} 58" fill="#0d9488"/>
        <text x="123" y="285">A · ${fmt(v.Ay)} kN</text><text x="377" y="285">B · ${fmt(v.By)} kN</text>
        <text x="250" y="329">Ay + By = P</text></svg>`;
    }
  }
  // Looking from the other support reverses both torque signs and uses
  // the complementary arm. Do not re-use the drawing about A.
  if(engine==='CivilViz.pointLoadBeam' && v.span>v.at && v.at>0 && v.load>0 &&
    (pivotOf(task)==='B' || !pivotOf(task)&&/(?:mô.?men|moment)[^.!?;\n]{0,28}(?:quanh|tại|đối với|lấy mốc|tâm)\s+(?:gối |điểm )?B\b|[Σ∑]M[_ (]*B\b/iu.test(task))){
    const arm=v.span-v.at,force=v.Ay*v.span,load=v.load*arm;
    if(Math.abs(force-load)<1e-7*load)return `<svg viewBox="0 0 540 330" text-anchor="middle" fill="currentColor" font-size="22" aria-label="Cánh tay đòn quanh B">
      <text x="270" y="32">ΣM(B) = 0</text>
      <path d="M480 54V260" stroke="currentColor" stroke-dasharray="6 5" stroke-width="3"/>
      <text x="506" y="70">B</text>
      <text x="254" y="82">Ay × ${fmt(v.span)} m</text>
      <rect x="60" y="98" width="420" height="23" rx="5" fill="#0284c7"/>
      <text x="254" y="158">−${fmt(force)} kN·m</text>
      <text x="254" y="202">P × ${fmt(arm)} m</text>
      <rect x="${480-420*arm/v.span}" y="218" width="${420*arm/v.span}" height="23" rx="5" fill="#ea580c"/>
      <text x="254" y="277">+${fmt(load)} kN·m</text>
      <text x="270" y="318" data-layer="1">Ay ${relation(load,v.span)} ${fmt(load)} / ${fmt(v.span)} ${relation(load,v.span,v.Ay)} ${fmt(v.Ay)} kN</text></svg>`;
  }
  if(engine==='CivilViz.pointLoadBeam' && v.span>0 && v.load>0 && v.at>0 && v.at<v.span &&
    (pivotOf(task)==='A' || !pivotOf(task)&&/(?:mô.?men|moment)[^.!?;\n]{0,28}(?:quanh|tại|đối với|tâm) (?:gối |điểm )?A\b|[Σ∑]M[_ (]*A\b|tìm B[_ ]?y/iu.test(task))){
    const left=v.load*v.at, right=v.By*v.span;
    if(Math.abs(left-right)<1e-7*left)return `<svg viewBox="0 0 520 330" text-anchor="middle" fill="currentColor" font-size="22" aria-label="Mô-men quanh A">
      <text x="260" y="35">ΣM(A) = 0</text>
      <path d="M225 99a80 80 0 1 0 0 102m-28 3 28-3-6 27" fill="none" stroke="#ea580c" stroke-width="6"/>
      <path d="M295 99a80 80 0 1 1 0 102m28 3-28-3 6 27" fill="none" stroke="#0284c7" stroke-width="6"/>
      <text x="159" y="147">By × L</text><text x="360" y="147">P × d</text>
      <text x="159" y="177">+${fmt(right)}</text><text x="360" y="177">−${fmt(left)}</text>
      <text x="260" y="270">Mô-men (kN·m)</text>
      <text x="260" y="309">By ${relation(left,v.span)} ${fmt(left)} / ${fmt(v.span)} ${relation(left,v.span,v.By)} ${fmt(v.By)} kN</text></svg>`;
  }
  if(engine==='CivilViz.pointLoadBeam' && v.span>0 && v.load>0 && v.Ay>=0 && v.By>=0 &&
    Math.abs(v.Ay+v.By-v.load)<1e-8*v.load && /lực đứng|phương đứng|tổng lực|cân bằng lực|ΣF[yᵧ]/iu.test(task)){
    // Keep each magnitude outside its segment so an eccentric load cannot
    // squeeze the smaller value into an unreadable label.
    const split=420*v.Ay/v.load;
    return `<svg viewBox="0 0 500 316" role="img" aria-label="Cân bằng lực đứng" font-size="23" text-anchor="middle" fill="currentColor">
      <text x="250" y="36">ΣFᵧ = 0</text>
      <text x="136" y="88">↑ Ay · ${fmt(v.Ay)} kN</text>
      <text x="364" y="88">↑ By · ${fmt(v.By)} kN</text>
      <rect x="40" y="105" width="${split}" height="45" fill="#0d9488"/>
      <rect x="${40+split}" y="105" width="${420-split}" height="45" fill="#2563eb"/>
      <path d="M40 158H460" stroke="currentColor" stroke-dasharray="4 5"/>
      <rect x="40" y="166" width="420" height="45" fill="#ea580c"/>
      <text x="250" y="246">↓ ${fmt(v.load)} kN</text>
      <text x="250" y="292" font-weight="750">Ay + By = ${fmt(v.load)} kN</text>
    </svg>`;
  }
  if(engine==='PhysicsViz.parallelCircuit' && v.current>0 &&
    /dòng (?:điện )?(?:qua |từng |trên |mỗi |hai )?(?:nhánh|điện trở)|I[₁₂12]/iu.test(task) &&
    !/tương đương|quy tắc nút|tại nút/iu.test(task.split('\n')[0])){
    const lane=(i:string,r:number,current:number,y:number,color:string)=>{
      const end=56+410*current/Math.max(v.i1,v.i2),tip=Math.min(24,(end-56)*.35);
      return `<g><text x="264" y="${y-42}">I${i} = ${fmt(v.volts)} V / ${fmt(r)} Ω ${relation(v.volts,r,current)} ${fmt(current)} A</text>
        <path d="M56 ${y}H${end-tip}" stroke="${color}" stroke-width="10"/>
        <path d="M${end} ${y}l-${tip} -18v36Z" fill="${color}"/></g>`;
    };
    return `<svg viewBox="0 0 528 320" aria-label="Dòng nhánh trên cùng thang đo" text-anchor="middle" fill="currentColor" font-size="23">
      <path d="M56 76V292" stroke="currentColor" stroke-width="2"/>
      ${lane('₁',v.r1,v.i1,94,'#0284c7')}<g data-layer="1">${lane('₂',v.r2,v.i2,240,'#0d9488')}</g>
      <text x="264" y="300">U₁ = U₂ = ${fmt(v.volts)} V</text></svg>`;
  }
  if(engine==='PhysicsViz.parallelCircuit' && v.resistance && /tương đương|r[ₜt]đ/iu.test(task)){
    return `<svg viewBox="0 0 440 302" role="img" aria-label="Thay hai nhánh bằng điện trở tương đương" font-size="21" text-anchor="middle" fill="currentColor">
      <text x="220" y="29">R₁ = ${fmt(v.r1)} Ω ∥ R₂ = ${fmt(v.r2)} Ω</text>
      <path stroke="currentColor" stroke-width="4" fill="none" d="M87 142V68H342V110M342 190V234H87V166M55 142H119M70 166H104"/>
      <text x="127" y="130">+</text><text x="132" y="183">−</text>
      <text x="42" y="111">${fmt(v.volts)} V</text>
      <rect x="321" y="110" width="42" height="80" fill="#fef3c7" stroke="currentColor" stroke-width="3"/>
      <text x="228" y="157" font-weight="750">Rₜđ ${relation(v.resistance)} ${fmt(v.resistance)} Ω</text>
      <text data-layer="1" x="220" y="282">I ${relation(v.current)} ${fmt(v.current)} A</text></svg>`;
  }
  if(engine==='PhysicsViz.parallelCircuit' && v.current>0 && /quy tắc nút|tách ra hai nhánh|tại nút/iu.test(task)){
    const branch=(y:number,i:number,name:string,color:string)=>`
      <path d="M94 158V${y}H426V158" fill="none" stroke="${color}" stroke-width="${18*i/v.current}"/>
      <path d="M290 ${y}l-23 -15v30Z" fill="${color}"/>
      <text x="260" y="${y-23}">${name} = ${fmt(i)} A</text>`;
    return `<svg viewBox="0 0 520 340" role="img" aria-label="Dòng điện tách và nhập tại hai nút" font-size="24" text-anchor="middle" fill="currentColor">
      <path d="M8 158H94M426 158H500" stroke="currentColor" stroke-width="18"/>
      <path d="M510 158l-25 -19v38Z"/>
      ${branch(63,v.i1,'I₁','#0284c7')}${branch(248,v.i2,'I₂','#0d9488')}
      <circle cx="94" cy="158" r="12"/><circle cx="426" cy="158" r="12"/>
      <text x="128" y="165">A</text><text x="395" y="165">B</text>
      <text x="260" y="165">I = I₁ + I₂</text>
      <text data-layer="1" x="260" y="312">${fmt(v.i1)} A + ${fmt(v.i2)} A ${relation(v.i1,v.i2,v.current)} ${fmt(v.current)} A</text></svg>`;
  }
  if(engine==='HospitalityViz.revparKpi' && v.totalRooms && replay){
    return `<div class="proof-equation"><div data-layer="0">ADR × ${fmt(v.soldRooms)} phòng bán<br><b>${fmt(v.adr)} × ${v.soldRooms}</b></div>
      <div data-layer="1">Doanh thu phòng<br><b>${fmt(v.roomRevenue)} đồng</b></div>
      <div data-layer="2">RevPAR × ${fmt(v.totalRooms)} phòng khả dụng<br><b>${fmt(v.revpar)} × ${v.totalRooms}</b></div></div>`;
  }
  if(engine==='PhysicsViz.vectorDiagram' && v.closingSpeed && /vận tốc|tốc độ/iu.test(task)){
    const arrow=(name:string,speed:number,y:number,color:string)=>{
      const end=42+412*speed/Math.max(v.v1,v.v2);
      return `<g><text x="42" y="${y-28}" font-weight="700">${name} · ${fmt(speed)} km/h</text>
        <path stroke="${color}" stroke-width="9" d="M42 ${y}H${Math.max(42,end-10)}"/><path fill="${color}" d="M${end} ${y}l-${Math.min(21,end-42)} -14v28Z"/></g>`;
    };
    return `<svg viewBox="0 0 500 350" fill="currentColor" font-size="23" aria-label="Vận tốc cùng chiều theo cùng thang đo">
      ${arrow('A',v.v1,76,'#0284c7')}${arrow('B',v.v2,181,'#0d9488')}
      <g data-layer="1">${arrow('|vA − vB|',v.closingSpeed,298,'#d97706')}</g></svg>`;
  }
  // Equal, opposite total forces alone do not establish moment equilibrium.
  if(engine==='PhysicsViz.vectorDiagram' && v.span && /mô.?men|dầm|phản lực/iu.test(task)){
    const x=65+420*v.at/v.span;
    const aroundB=/(?:quanh|tại|đối với|lấy mốc|tâm)\s+(?:gối |điểm )?B\b|[Σ∑]M[_ (]*B\b/iu.test(task);
    const moment=aroundB?'ΣM(B) = '+fmt(v.momentB)+' − '+fmt(v.Ay*v.span):'ΣM(A) = '+fmt(v.By*v.span)+' − '+fmt(v.momentA);
    if(x<155||x>395)return;
    return `<svg viewBox="0 0 550 350" fill="currentColor" font-size="21" text-anchor="middle" aria-label="Lực và cánh tay đòn">
      <path d="M65 160H485" stroke="currentColor" stroke-width="8"/>
      <text x="65" y="135">A</text><text x="485" y="135">B</text>
      <g fill="none" stroke="#0d9488" stroke-width="6"><path d="M65 ${160+114*v.Ay/v.load}V166m-10 13 10-13 10 13M485 ${160+114*v.By/v.load}V166m-10 13 10-13 10 13"/></g>
      <path stroke="#dc2626" stroke-width="6" d="M${x} 40V154m-10-13 10 13 10-13" fill="none"/>
      <text x="${x}" y="26">${fmt(v.load)} kN</text>
      <text x="65" y="302">${fmt(v.Ay)} kN</text><text x="485" y="302">${fmt(v.By)} kN</text>
      <g data-layer="1"><text x="${(65+x)/2}" y="206">${fmt(v.at)} m</text><text x="${(485+x)/2}" y="206">${fmt(v.span-v.at)} m</text>
      <text x="275" y="336">${moment} = 0 kN·m</text></g></svg>`;
  }
}

// Derive the two planar sections, with a common scale on both axes.
// Use distinct proof views so the calculation doesn't repeat the solid.
export function rightSection(base:number,height:number,labels:string[],unit:string,wide:boolean){
  const scale=Math.min(360/base,300/height);
  const x=base*scale,y=height*scale;
  const len=(n:number)=>n.toLocaleString('vi-VN',{maximumSignificantDigits:4})+' '+unit;
  const mark=Math.min(18,x*.15,y*.15);
  const name=(n:number)=>labels[n];
  return `<svg class="section-view" role="img" aria-label="Mặt cắt vuông tại ${name(1)}" viewBox="-56 -48 ${x+205} ${y+115}" fill="currentColor" font-size="22" text-anchor="middle">
    <path d="M0 ${y}H${x}V0Z" fill="#0891b21a" stroke="currentColor" stroke-width="4"/>
    <path d="M${x-mark} ${y}v-${mark}h${mark}" stroke="#0d9488" stroke-width="3" fill="none"/>
    <path d="M0 ${y}L${x} 0" stroke="#ea580c" stroke-width="5"/>
    <text x="-19" y="${y+6}">${name(0)}</text><text x="${x+22}" y="${y+7}">${name(1)}</text>
    <text x="${x}" y="-14">${name(2)}</text>
    <text x="${x/2}" y="${y+39}">${len(base)}</text>
    <text x="${x+16}" y="${y/2}" text-anchor="start">${len(height)}</text>
    ${wide?'':'<circle cx="'+x+'" cy="'+y+'" r="5" fill="#0d9488"/>'}
  </svg>`;
}

// Compare the two diagonal lengths on one scale after identifying them on
// the solid. Never label a rounded irrational length as an exact equality.
export function compareDiagonals(base:number,height:number,unit:string){
  const diagonal=Math.hypot(base,height);
  const segment=(y:number,value:number,name:string,color:string)=>{
    const end=50+400*value/diagonal;
    const n=Number(value.toPrecision(5));
    return `<text x="250" y="${y-42}">${name} ${n===value?'=':'≈'} ${n.toLocaleString('vi-VN',{maximumSignificantDigits:5})} ${unit}</text>
      <path d="M50 ${y}H${end}" stroke="${color}" stroke-width="9"/>
      <path d="M50 ${y-13}v26M${end} ${y-13}v26" stroke="currentColor" stroke-width="3"/>`;
  };
  return `<svg class="section-view" viewBox="0 0 500 320" role="img" aria-label="So sánh độ dài đường chéo" fill="currentColor" text-anchor="middle" font-size="24">
    ${segment(93,base,'Đáy · AC','#0284c7')}${segment(235,diagonal,'Không gian · AC′','#d97706')}
    <text x="250" y="305">AC′² = AC² + CC′²</text>
  </svg>`;
}
