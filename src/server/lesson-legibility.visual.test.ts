import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {expect, test} from 'vitest';
import type {GenerateH5Input} from './h5-generator';
import {compileLessonScene} from './lesson-scene';
import {measureArtwork, type ArtworkSize} from './artwork-size';

const box='Hình hộp chữ nhật có đáy 6 cm × 8 cm và chiều cao 24 cm. Tìm đường chéo đáy và đường chéo không gian.';
const hotel='Một đêm có 60 phòng khả dụng, bán 20 phòng, thu 24000000 đồng tiền phòng.';
const examples=[
  ['MathViz.drawPolyhedron','math-engine',box,'Góc vuông trong tam giác ACC′'],
  ['MathViz.drawPolyhedron','math-engine',box,'Kiểm tra đường chéo đáy'],
  ['MathViz.drawPolyhedron','math-engine',box,'Kiểm chứng trên hình hộp bằng ba cạnh vuông góc'],
  ['HospitalityViz.revparKpi','hospitality-viz',hotel,'Giá phòng bình quân ADR'],
];

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('keeps projection and KPI labels legible when seeking and rotating',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const [openingEngine,plugin,lessonPrompt,title] of examples){
      const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
      const errors:string[]=[];
      page.on('pageerror',error=>errors.push(error.message));
      const scene=compileLessonScene(JSON.stringify({steps:['Dữ kiện','Cách tính','Đối chiếu']}),{
        openingEngine,lessonPrompt,beatIndex:2,beat:{title,narration:title},
      } as GenerateH5Input);
      const source=readFileSync('public/vendor/'+plugin+'.js','utf8').replaceAll('</script','<\\/script');
      await page.setContent(scene.replace('<head>',()=>'<head><script>'+source+'</script>'));
      for(const [width,height] of [[960,540],[540,960],[960,540]]){
        await page.setViewportSize({width,height});
        for(const phase of [.86,.25,.86]){
          await page.evaluate(async p=>{
            await document.fonts.ready;
            await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
            (window as unknown as {__seek(p:number):void}).__seek(p);
          },phase);
          const art=await page.evaluate<ArtworkSize>(measureArtwork);
          expect(art?.labelHeight,title+' '+width+' @ '+phase).toBeGreaterThanOrEqual(14);
          expect(art?.small).toBe(false);
          if(title.startsWith('Kiểm chứng')){
            expect(await page.locator('#model text').allTextContents()).toEqual(expect.arrayContaining(['A','B','C','C′','D′']));
            const endpoints=await page.locator('[data-diagonal]').evaluate(el=>{
              const seg=el as SVGLineElement;
              return [seg.x1,seg.y1,seg.x2,seg.y2].map(n=>n.baseVal.value);
            });
            const actual=await page.locator('#model line').nth(1).evaluate(el=>{
              const seg=el as SVGLineElement;
              return [seg.x1,seg.y1,seg.x2,seg.y2].map(n=>n.baseVal.value);
            });
            expect(endpoints.every((n,i)=>Math.abs(n-actual[i])<.06)).toBe(true);
          }
          if(title.startsWith('Kiểm tra')){
            expect(await page.locator('#model').getAttribute('aria-label')).toEqual(phase>.46?'Mặt cắt vuông tại B':null);
          }
        }
      }
      expect(errors).toEqual([]);
      await page.close();
    }
  }finally{await browser.close();}
},30000);
