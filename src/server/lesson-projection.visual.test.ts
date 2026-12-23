import {chromium} from 'playwright-core';
import {expect,test} from 'vitest';
import {applyThemeToH5Html} from '@/core/video-dsl';
import type {GenerateH5Input} from './h5-generator';
import {compileLessonScene,plannedSceneData} from './lesson-scene';
import {measureArtwork,type ArtworkSize} from './artwork-size';

const lessonPrompt='Hình hộp chữ nhật có đáy 9 cm × 12 cm và chiều cao 8 cm. Tìm đường chéo đáy và đường chéo không gian.';
const cut={openingEngine:'MathViz.renderTex',lessonPrompt,beat:{
  title:'Tính đường chéo không gian AC′',narration:'Biết AC là 15 cm và CC′ là 8 cm. Bình phương AC′ là tổng hai bình phương.',
}} as GenerateH5Input;

test('uses the measured diagonal on the section and never squares a rounded diagonal',()=>{
  const render=(input:GenerateH5Input)=>compileLessonScene('{"steps":["Mặt cắt","Bình phương","Căn bậc hai"]}',input);
  expect(render(cut)).toContain('AC′ = √(15² + 8²) = 17 cm');
  const other={...cut,lessonPrompt:lessonPrompt.replace('9 cm','7 cm'),beat:{...cut.beat,narration:'Dùng AC và CC′ để tính đường chéo.'}};
  expect(render(other)).toContain('AC′ = √(7² + 12² + 8²)');
});

test('keeps the general midpoint rule visible before substituting even-length array bounds',()=>{
  const search={lessonPrompt:'Tìm kiếm nhị phân. Mảng [1, 5, 8, 10, 16, 23]. Tìm 8. Chỉ số từ 0, bao gồm cả hai đầu, làm tròn xuống.',
    groundingMode:'open-knowledge',openingEngine:'AlgoViz.binarySearch',disableInteractiveControls:true,
    beat:{title:'Tìm 8',narration:'Chỉ số giữa bằng 2.',diagramLabels:['Đầu','Giữa','Dừng']}} as GenerateH5Input;
  const {layers}=JSON.parse(plannedSceneData(search)!);
  expect(JSON.stringify(layers[0])).toContain('mid = ⌊(low + high) / 2⌋');
  expect(JSON.stringify(layers[1])).toContain('⌊(0 + 5) / 2⌋ = 2');
});

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('keeps the space diagonal away from projected vertices and measures only visible KaTeX bounds',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage();
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      return url.hostname==='fixture.local' && /^\/vendor\/[a-z0-9._/-]+$/iu.test(url.pathname)
        ?route.fulfill({path:'public'+url.pathname}):route.abort();
    });
    const intro={openingEngine:'MathViz.drawPolyhedron',h5Mode:'opening-intro',lessonPrompt,beat:{
      title:'Đường chéo AC′',narration:'So sánh đường gấp khúc theo ba cạnh với đoạn AC′.',
    }} as GenerateH5Input;
    for(const aspectRatio of ['16:9','9:16'] as const){
      const portrait=aspectRatio==='9:16';
      await page.setViewportSize(portrait?{width:540,height:960}:{width:960,height:540});
      for(const input of [intro,cut]){
        const html=compileLessonScene('{"steps":["Đáy","Chiều cao","Đường chéo"]}',input);
        await page.setContent(applyThemeToH5Html(html,undefined,{aspectRatio,mathVendorBaseUrl:'http://fixture.local/vendor',gsapUrl:'http://fixture.local/vendor/gsap.min.js'}));
        await page.evaluate(async()=>{
          await document.fonts.ready;
          const win=window as unknown as {__seek(t:number):void;__studioRefit():void};
          win.__seek(.95);
          win.__studioRefit();
        });
        await page.waitForTimeout(180);
        if(input===intro){
          const distances=await page.evaluate(()=>{
            const line=document.querySelector<SVGLineElement>('#model [data-diagonal]')!;
            const ax=line.x1.baseVal.value,ay=line.y1.baseVal.value,dx=line.x2.baseVal.value-ax,dy=line.y2.baseVal.value-ay;
            return Array.from(document.querySelectorAll<SVGCircleElement>('#model>circle'),p=>
              Math.abs((p.cx.baseVal.value-ax)*dy-(p.cy.baseVal.value-ay)*dx)/Math.hypot(dx,dy));
          });
          expect(distances.length).toBe(8);
          expect(distances[0]).toBeLessThan(.2);
          expect(distances[6]).toBeLessThan(.2);
          expect(Math.min(...distances.filter((_,i)=>i!==0&&i!==6))).toBeGreaterThan(25);
        }else{
          expect(await page.locator('.katex-mathml').count()).toBe(1);
          const width=await page.locator('.h5-stage').evaluate(el=>el.getBoundingClientRect().width/innerWidth);
          expect(width).toBeGreaterThan(.96);
          const art=await page.evaluate<ArtworkSize>(measureArtwork);
          expect(art?.small).toBe(false);
        }
      }
    }
  }finally{await browser.close()}
},30000);
