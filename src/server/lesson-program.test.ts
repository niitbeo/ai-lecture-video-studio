import {expect,it} from 'vitest';
import {lessonProgram,pivotOf,speechAnchors} from '@/core/lesson-program';
import {factConflicts} from '@/core/lesson-evidence';
import {prepareTeachingStage} from './lesson-stage';
import {renderTransfer} from './lesson-flow';
import {verificationView} from './lesson-views';

const order='Giá bán 50000 đồng, biến phí 20000 đồng, định phí 900000 đồng, bán 36 sản phẩm.';
it('separates a break-even claim from the requested order even in the same sentence',()=>{
  expect(factConflicts(order,['Ở 30 sản phẩm, lãi 0 đồng, ở 36 sản phẩm lãi 180.000 đồng.'])).toEqual([]);
  for(const bad of ['Ở 36 sản phẩm, lãi 0 đồng','Ở 30 sản phẩm, lãi 180.000 đồng','Ở 31 sản phẩm lãi 10.000 đồng']){
    expect(factConflicts(order,[bad]).length).toBeGreaterThan(0);
  }
  expect(prepareTeachingStage(order,[{narration:'Hòa vốn lãi {{breakEven_profit}} đồng. Bán 36 sản phẩm lãi {{order_profit}} đồng.'}],true).errors).toEqual([]);
  expect(prepareTeachingStage(order,[{narration:'Ghi TK 911.'}],true).errors.join()).toContain('tài khoản');
});
it('reserves multiple projections without depending on completion order',()=>{
  const prompt='Bản vẽ phòng chữ nhật dài 9 m rộng 6 m, tỷ lệ 1:50 và 1:100.';
  const beats=[50,100].map(n=>({title:'Quy đổi 1:'+n,narration:'Kích thước trên giấy'}));
  expect(lessonProgram(prompt,beats).shots.map(s=>s?.view)).toEqual(['scale','floor']);
  expect(lessonProgram('',beats).shots).toEqual([undefined,undefined]);
});
it('chooses the fulcrum even when the reaction is named at the other end',()=>{
  const v={span:10,load:20,at:3,Ay:14,By:6};
  const task='Đặt tâm quay tại A. Tính mô-men rồi tìm phản lực đứng tại B.';
  expect(pivotOf(task)).toBe('A');
  expect(verificationView('CivilViz.pointLoadBeam',v,task,false)).toContain('ΣM(A)');
  expect(verificationView('CivilViz.pointLoadBeam',v,'Quay quanh B tìm phản lực đứng tại A. Mô-men',false)).toContain('ΣM(B)');
});
it('links only objects and a unique narration phrase to a transfer',()=>{
  const s='Máy A gửi gói tin đến máy B.';
  const data={from:'Máy A',to:'máy B',item:'gói tin',phrase:'gửi gói tin'};
  expect(renderTransfer(data,s,[],x=>x)).toContain('marker-end');
  expect(()=>renderTransfer(data,s+s,[],x=>x)).toThrow();
  expect(()=>renderTransfer({...data,to:'máy C'},s,[],x=>x)).toThrow();
  expect(speechAnchors('Bắt đầu. Đi tiếp. Kết thúc.',3)).toEqual(['Bắt đầu.','Đi tiếp.','Kết thúc.']);
});

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('places the signal on the directed shaft through rotation and rewind',async()=>{
  const {chromium}=await import('playwright-core');
  const {compileLessonScene}=await import('./lesson-scene');
  const speech='Máy A gửi gói tin đến máy B.';
  const ctx={beat:{title:'Chuyển tiếp',narration:speech},varietyPlan:{teachingDesign:{engine:'custom-svg-metaphor',
    model:{representation:'directed-flow',roles:['source','path','destination']}}}} as unknown as import('./h5-generator').GenerateH5Input;
  const html=compileLessonScene(JSON.stringify({steps:['Máy A','Gửi gói tin','Máy B'],
    transfer:{from:'Máy A',to:'máy B',item:'gói tin',phrase:'gửi gói tin'}}),ctx);
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage();
    await page.setContent(html.replace('</head>','<style>.h5-stage{height:95vh;display:flex;flex-direction:column}</style></head>'));
    for(const width of [960,540,960]){
      await page.setViewportSize({width,height:1500-width});
      const positions=await page.evaluate(()=>{
        const shaft=document.querySelector('.lesson-transfer svg > path') as SVGPathElement;
        const dot=document.querySelector('.lesson-transfer circle') as SVGCircleElement;
        return [.4,.7,.4].map(p=>{
          (window as unknown as {__seek:(p:number)=>void}).__seek(p);
          const xy=shaft.getPointAtLength((shaft.getTotalLength()-16)*p);
          return [dot.cx.baseVal.value,dot.cy.baseVal.value,xy.x,xy.y];
        });
      });
      for(const [x,y,a,b] of positions){expect(x).toBeCloseTo(a);expect(y).toBeCloseTo(b)}
      expect(positions[0]).toEqual(positions[2]);
      const axis=width===960?0:1;
      expect(positions[1][axis]).toBeGreaterThan(positions[0][axis]);
    }
  }finally{await browser.close()}
},30000);
