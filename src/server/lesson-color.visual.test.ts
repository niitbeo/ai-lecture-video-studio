import { test, expect } from 'vitest';
import { chromium } from 'playwright-core';
import { applyThemeToH5Html } from '@/core/video-dsl';

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('retains SVG and HTML color specimens without exempting unrelated text', async()=>{
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({offline:true});
    const html = applyThemeToH5Html(`<!DOCTYPE html><html><body>
      <div data-wcag-specimen="1" style="color:#ddd;background:white">Specimen</div>
      <svg width="600" height="300">
        <rect width="600" height="300" fill="white"/>
        <g><text x="40" y="50" fill="#DDDDDD">Tương phản #DDDDDD</text>
           <text x="40" y="90" fill="#DDDDDD">Mẫu</text></g>
        <g><text x="40" y="150" fill="#DDDDDD">Thông tin cần đọc</text></g>
      </svg></body></html>`);
    await page.setContent(html);
    await page.waitForTimeout(600);
    const fills=await page.locator('svg text').evaluateAll(els=>els.map(el=>getComputedStyle(el).fill));
    const sample='rgb(221, 221, 221)';
    expect(fills.slice(0,2)).toEqual([sample,sample]);
    expect(fills[2]).not.toBe(sample);
    expect(await page.locator('[data-wcag-specimen]').first().evaluate(el=>getComputedStyle(el).color)).toBe(sample);
  } finally { await browser.close(); }
},20000);

test.skipIf(process.env.H5_VISUAL_REGRESSION !== '1')('WCAG shows the same caption in each color and grades outside the specimen', async () => {
  const browser = await chromium.launch({channel: 'chrome'});
  try {
    for (const [width, height] of [[960, 540], [540, 960]]) {
      const page = await browser.newPage({offline: true, viewport: {width, height}});
      await page.setContent('<main style="display:flex;width:90vw;height:80vh"></main>');
      await page.addScriptTag({path: 'public/vendor/design-viz.js'});
      await page.addScriptTag({content: `
        DesignViz.wcagContrast('main', {
          pairs: ['#DDDDDD', '#767676', '#000000'].map(fg => ({
            fg, bg: '#FFFFFF', label: fg, sample: 'Ngày khai mạc'
          }))
        }).setProgress(1);
      `});
      const samples = await page.locator('[data-wcag-specimen]').evaluateAll(nodes => nodes.map(n => {
        const css = getComputedStyle(n);
        return {text: n.textContent, type: css.font, fg: css.color, bg: css.backgroundColor,
          fits: n.clientWidth > 0 && n.scrollWidth <= n.clientWidth && n.scrollHeight <= n.clientHeight};
      }));
      expect(samples.map(s => s.fg)).toEqual(['rgb(221, 221, 221)', 'rgb(118, 118, 118)', 'rgb(0, 0, 0)']);
      expect(samples.every(s => s.fits && s.text === 'Ngày khai mạc' && s.bg === 'rgb(255, 255, 255)' && s.type === samples[0].type)).toBe(true);
      const ratios = await page.locator('[data-wcag-ratio]').allTextContents();
      expect(ratios.map(s => parseFloat(s))).toEqual([1.36, 4.54, 21]);
      await page.close();
    }
  } finally { await browser.close(); }
}, 20000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('pairs actual rendered colors with named labels and keeps measurement separate from hierarchy',async()=>{
  const {compileLessonScene}=await import('./lesson-scene');
  const {teachingComposition}=await import('./lesson-composition');
  const {readFileSync}=await import('node:fs');
  const plugin=readFileSync('public/vendor/design-viz.js','utf8').replaceAll('</script','<\\/script');
  const browser=await chromium.launch({channel:'chrome'});
  const render=(title:string,narration:string,openingEngine?:string)=>compileLessonScene(JSON.stringify({
    steps:['Chọn chữ','Đối chiếu','Kết quả'],
  }),{lessonPrompt:'So sánh tương phản chữ trên nền trắng, tiêu đề đen và chú thích xám #777777.',
    beat:{title,narration},openingEngine,disableInteractiveControls:true} as import('./h5-generator').GenerateH5Input);
  try{
    const page=await browser.newPage({offline:true});
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    for(const [width,height] of [[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      const paired=render('Cùng cỡ chữ','Hai dòng mẫu cùng ghi Ngày hội, chỉ thay màu chữ #000000 và #777777.','DesignViz.wcagContrast');
      await page.setContent(paired.replace('<head>',()=>'<head><script>'+plugin+'</script>'));
      await page.evaluate('window.__seek(.95)');
      const cards=await page.locator('[data-wcag-specimen]').evaluateAll(nodes=>nodes.map(n=>({
        text:n.textContent,fg:getComputedStyle(n).color,label:n.nextElementSibling?.textContent
      })));
      expect(cards.map(s=>s.text)).toEqual(['Ngày hội','Ngày hội']);
      expect(cards[1].fg).toEqual('rgb(119, 119, 119)');
      expect(cards[1].label).toContain('Chữ #777777Nền #FFFFFF');
      const modes=new Set<string|undefined>();
      for(const html of [
        render('Phân cấp chữ','Tiêu đề đen lớn hơn, chú thích #666666 nhỏ hơn.'),
        render('Làm đậm chú thích','Thay #777777 bằng #666666.'),
      ]){
        await page.setContent(html);
        await page.evaluate('window.__seek(.95)');
        modes.add(await page.evaluate(teachingComposition));
      }
      expect(modes).toEqual(new Set(['type:hierarchy-rulers','type:contrast-scale']));
    }
    expect(errors).toEqual([]);
  }finally{await browser.close()}
},30000);

test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('fits a saved three-colour proof on a phone without empty columns or a new draw',async()=>{
  const {compileLessonScene}=await import('./lesson-scene');
  const html=compileLessonScene(JSON.stringify({steps:['Mẫu gốc','Đổi màu','Giữ tiêu đề']}),
    {lessonPrompt:'Tương phản chữ trên nền trắng.',beatIndex:5,
     beat:{title:'Kiểm chứng ba màu',narration:'So sánh ba mẫu màu #000000, #DDDDDD và #666666.'},
     disableInteractiveControls:true} as import('./h5-generator').GenerateH5Input);
  expect(html).toContain('class="proof-samples sample-5"');
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:540,height:960}});
    await page.setContent(applyThemeToH5Html(html,undefined,{aspectRatio:'9:16'}));
    await page.evaluate('window.__seek(.95)');
    const rects=await page.locator('[data-wcag-specimen]').evaluateAll(els=>els.map(el=>{
      const r=el.getBoundingClientRect();
      return {left:r.left,right:r.right,y:r.y,bottom:r.bottom};
    }));
    expect(rects).toHaveLength(3);
    const [top,a,b]=rects;
    expect(a.y).toBeGreaterThan(top.bottom);
    expect(b.y).toBeCloseTo(a.y,0);
    expect(a.right).toBeLessThan(b.left);
    expect(b.right-a.left).toBeGreaterThan(540*.75);
    expect(b.bottom-top.y).toBeGreaterThan(960*.18);
    expect(b.bottom).toBeLessThan(960);
  }finally{await browser.close()}
},30000);
