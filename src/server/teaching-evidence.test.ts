import {expect,it} from 'vitest';
import {representationIssues} from '@/core/visual-semantics';
import {isPrecisionSubjectEngine,subjectEngineAllowed} from '@/core/teaching-design';
import {sameTeachingLayout} from './presentation-render-audit';
import {inspectTeachingEvidence} from './teaching-evidence';

it('does not let the planner require a room metric rejected by the verifier',()=>{
  for(const fact of ['công suất phòng đạt 70%', 'doanh thu phòng', 'giá phòng']) {
    expect(isPrecisionSubjectEngine('HospitalityViz.revparKpi',fact)).toBe(true);
    expect(subjectEngineAllowed('HospitalityViz.revparKpi',fact)).toBe(true);
  }
  expect(subjectEngineAllowed('HospitalityViz.revparKpi','phản lực gối đỡ')).toBe(false);
});
it('rejects a Venn substitute for perpendicularity but allows set diagrams',()=>{
  const diagram='<script>EditorialViz.venn("#sim",{})</script>';
  expect(representationIssues({title:'Vì sao cạnh bên vuông góc với đáy?',narration:''},diagram)).toHaveLength(1);
  expect(representationIssues({title:'Tập hợp tam giác',narration:''},diagram)).toEqual([]);
});
it('recognises repeated models even with different panel markup',()=>{
  const panel=(grid?:string,pairedBars?:string)=>({samples:[],measurable:true,artwork:{width:.5,height:.5,small:false,grid,pairedBars}});
  expect(sameTeachingLayout(panel('10x5'),panel('10x5'))).toBe(true);
  expect(sameTeachingLayout(panel(),panel())).toBe(false);
  expect(sameTeachingLayout(panel(undefined,'model-left-bars-right'),panel(undefined,'model-left-bars-right'))).toBe(true);
});
const live=process.env.H5_VISUAL_REGRESSION==='1'?it:it.skip;
live('checks the actual circuit and time scale, with and without a bypass',async()=>{
  const {chromium}=await import('playwright-core');
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const p=await browser.newPage();
    await p.setContent('<div class="h5-body"><div id="years"></div><div>U = 18 V</div><svg width="400" height="200"><g transform="translate(8 8)"><path d="M20 20 H320 V180 H20 Z M130 20V180 M240 20V180" fill="none" stroke="black" stroke-width="3"/><text x="10" y="100">12 V</text><text x="115" y="100">6 Ω</text><text x="225" y="100">3 Ω</text></g></svg></div>');
    await p.addScriptTag({path:'public/vendor/editorial-viz.js'});
    await p.evaluate('EditorialViz.timeline("#years",{events:[1905,1908,1912].map(year=>({year,title:String(year)}))}).setProgress(1)');
    for(const [width,height] of [[960,540],[540,960]]) {
      await p.setViewportSize({width,height});
      const errors=await p.evaluate(inspectTeachingEvidence,'Mạch song song U = 12 V.');
      expect(errors.some(e=>e.includes('nối tắt'))).toBe(true);
      expect(errors.some(e=>e.includes('18'))).toBe(true);
      expect(errors.some(e=>e.includes('mốc'))).toBe(false);
      const dots=await p.locator('.ev-tl-dot').evaluateAll(els=>els.map(e=>e.getBoundingClientRect()));
      const axis=width>height?'x':'y';
      expect((dots[1][axis]-dots[0][axis])/(dots[2][axis]-dots[1][axis])).toBeCloseTo(.75,2);
    }
    await p.locator('svg path').evaluate(e=>e.setAttribute('d','M20 20 H240 M240 180 H20 Z M130 20V180 M240 20V180'));
    expect(await p.evaluate(inspectTeachingEvidence,'Mạch song song U = 18 V.')).toEqual([]);
  } finally {await browser.close()}
},30000);

it('identifies repeated rendered sets across different wrappers',()=>{
  const scene=(modelSet:string)=>({samples:[],measurable:true,modelSet});
  expect(sameTeachingLayout(scene('sticks:47,52'),scene('sticks:47,52'))).toBe(true);
  expect(sameTeachingLayout(scene('sticks:47,52'),scene('sticks:47,53'))).toBe(false);
});
live('detects clipped lines and external labels obscuring mounted assets',async()=>{
  const {chromium}=await import('playwright-core');
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage();
    await page.setContent('<div class="h5-body"><div id="box" style="overflow:hidden;height:20px;line-height:20px">Hàng 1<br>Hàng 2</div><svg width="400" height="220"><g data-scene-asset="car"><rect x="20" y="60" width="80" height="30"/></g><text x="26" y="84">Xe B</text></svg></div>');
    const errors=await page.evaluate(inspectTeachingEvidence,'');
    expect(errors.some(e=>e.includes('Hàng 2'))).toBe(true);
    expect(errors.some(e=>e.includes('Xe B'))).toBe(true);
    await page.evaluate(()=>{
      document.getElementById('box')!.style.height='40px';
      document.querySelector('text')!.setAttribute('y','45');
    });
    expect(await page.evaluate(inspectTeachingEvidence,'')).toEqual([]);
  }finally{await browser.close()}
},30000);

live('keeps a mounted label clear and the scale large after switching aspect twice',async()=>{
  const {chromium}=await import('playwright-core');
  const {applyThemeToH5Html}=await import('@/core/video-dsl');
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:960,height:540}});
    await page.route('**/*',route=>route.abort());
    const html=`<html><body><div class="h5-stage"><div class="h5-body">
      <svg data-autofit="1" viewBox="0 0 540 320" style="height:70%;width:90%">
      <rect x="60" y="35" width="420" height="24"/><rect x="60" y="210" width="420" height="24"/>
      <rect x="60" y="35" width="110" height="24"/><rect x="60" y="210" width="150" height="24"/>
      <g data-scene-asset="car"><rect x="100" y="110" width="60" height="27"/></g>
      <text x="109" y="127">Xe A</text></svg></div></div></body></html>`;
    await page.setContent(applyThemeToH5Html(html));
    await page.waitForSelector('svg[data-autofit-ready="1"]',{timeout:5000});
    const label=page.locator('svg text');
    const dy=await label.getAttribute('dy');
    expect(dy).toBeTruthy();
    for(const [width,height] of [[540,960],[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      await page.waitForTimeout(300);
      expect(await label.getAttribute('dy')).toBe(dy);
      expect(await page.evaluate(inspectTeachingEvidence,'')).toEqual([]);
      const span=await page.locator('svg[data-autofit]').evaluate(el=>(el as SVGSVGElement).viewBox.baseVal.width);
      expect(span).toBeLessThan(500);
      expect(span).toBeGreaterThan(420);
    }
  }finally{await browser.close()}
},30000);
