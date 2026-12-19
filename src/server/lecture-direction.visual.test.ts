import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test, expect } from 'vitest';
import { chromium } from 'playwright-core';
import { markLectureShot } from '@/core/lecture-direction';
import { applyThemeToH5Html,createStarterReelProject } from '@/core/video-dsl';
import { buildStandaloneLmsHtml } from './lms-html-exporter';

const raw=`<!DOCTYPE html><html><head></head><body>
<div class="h5-stage"><div class="h5-hdr"><h1 class="h5-title">Quan sát</h1></div>
<div class="h5-body"><span data-cue="Màu xám">Chữ mẫu</span>
<div data-shot="detail" style="width:80px;height:80px;background:red"></div>
<span data-wcag-specimen="1" style="color:#ddd;background:white">Ví dụ</span></div></div>
<script>window.__seek=function(p){document.body.dataset.step=String(p)}</script></body></html>`;
const narration='Màu xám trên nền trắng nhạt dần khi em kéo sang phải.';
const title='Thử tương phản chữ';
const context={beat:{title},domain:'Thiết kế đồ họa',projectTitle:title,beatIndex:0,totalBeats:2};
const html=markLectureShot(raw,context);
const check=test.skipIf(process.env.H5_VISUAL_REGRESSION!=='1');
check('keeps camera, titles and narration in sync after backward seeks in both themes and orientations', async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for (const [width,height] of [[960,540],[540,960]]) {
      const page=await browser.newPage({offline:true,viewport:{width,height}});
      for (const theme of ['cream-editorial','midnight-tech'] as const) {
        await page.setContent(applyThemeToH5Html(html,theme,{narration,beatDurationMs:9000,aspectRatio:width>height?'16:9':'9:16'}));
        await page.waitForTimeout(500);
        const titleInk = await page.locator('h1').evaluate(el => {
          const [r,g,b]=getComputedStyle(el).webkitTextFillColor.match(/\d+/g)!.map(Number);
          return (r*0.2126+g*0.7152+b*0.0722);
        });
        if(theme==='cream-editorial') expect(titleInk).toBeLessThan(125);
        else expect(titleInk).toBeGreaterThan(145);
        const frames=await page.evaluate(()=>[0,0.77,0,0.77].map(p=>{
          (window as unknown as {__seek:(n:number)=>void}).__seek(p);
          const style=(sel:string)=>getComputedStyle(document.querySelector(sel)!);
          return {p:document.body.dataset.step, art:style('[data-shot]').scale,
            title:style('h1').translate,rule:getComputedStyle(document.querySelector('h1')!,'::after').content,
            decoration:style('[data-cue]').textDecorationLine,lit:document.querySelector('[data-cue]')?.hasAttribute('data-speaking'),
            drift:getComputedStyle(document.body,'::before').transform,ink:style('[data-wcag-specimen]').color};
        }));
        expect(frames.slice(0,2)).toEqual(frames.slice(2));
        expect(frames.map(x=>x.lit)).toEqual([true,false,true,false]);
        expect(frames.every(f=>f.rule==='none' && f.decoration==='none')).toBe(true);
        expect(frames[1].p).toBe('0.77');
        expect(frames[1].ink).toBe('rgb(221, 221, 221)');
        for (const key of ['title','art','drift'] as const) expect(frames[0][key]).not.toBe(frames[1][key]);
      }
      await page.close();
    }
  } finally {await browser.close();}
},40000);

check('offline controls isolate the active scene and let the learner change the grey without editing the example',async()=>{
  const project=createStarterReelProject();
  project.prompt=title;
  project.beats=[0,1].map(i=>({...project.beats[0],title,id:'beat'+i,narration,visualMode:'h5-scene',durationMs:9000,h5Html:html}));
  const exported=await buildStandaloneLmsHtml(project);
  const dir=await mkdtemp(join(tmpdir(),'directed-lms-'));
  const file=join(dir,'test.html');
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({offline:true});
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    await writeFile(file,exported.html);
    await page.goto(pathToFileURL(file).href);
    await page.waitForSelector('#stage-logical iframe',{state:'attached',timeout:5000});
    await page.locator('#btn-next').click({timeout:5000});
    const slider=page.locator('#local-phase');
    await slider.press('End',{timeout:3000});
    expect(await slider.inputValue()).toBe('1000');
    await page.locator('#reset-phase').click();
    expect(await slider.inputValue()).toBe('0');
    expect(await page.locator('#scene-indicator').innerText()).toContain('2/2');
    const tone=page.locator('#tone-slider');
    await tone.press('Home');
    expect(await page.locator('#tone-result').innerText()).toContain('21,00:1');
    await tone.press('End');
    expect(await page.locator('#tone-result').innerText()).toContain('1,00:1');
    await page.locator('#reset-tone').click();
    expect(await tone.inputValue()).toBe('128');
    await page.locator('#btn-play').click();
    expect(await slider.isVisible()).toBe(false);
    expect(errors).toEqual([]);
  } finally {await browser.close();await rm(dir,{recursive:true,force:true});}
},35000);

check('keeps camera motion inside the illustrated object and leaves labels and measured graphics stationary',async()=>{
  const doc=markLectureShot(`<html><head></head><body data-backdrop="M0 10 L44 80 L230 80">
    <div class="h5-stage"><h1 class="h5-title">Quan sát</h1><div class="h5-body">
    <svg width="330" height="180" viewBox="0 0 330 180" data-shot="detail">
      <g data-layer="subject" id="locked" data-camera="locked"><circle cx="22" cy="100" r="10"/></g>
      <g data-layer="subject" id="orb"><circle cx="122" cy="100" r="31"/></g>
      <text x="160" y="100">Mốc cố định</text></svg></div></div>
    <script>window.__seek=function(){};</script></body></html>`,context);
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true});
    for(const [width,height] of [[960,540],[540,960]]){
      await page.setViewportSize({width,height});
      await page.setContent(applyThemeToH5Html(doc,'cream-editorial',{aspectRatio:width>height?'16:9':'9:16'}));
      await page.waitForTimeout(450);
      const sample=()=>page.evaluate(()=>[0,.95,0].map(p=>{
        (window as unknown as {__seek:(n:number)=>void}).__seek(p);
        const rect=(s:string)=>document.querySelector(s)!.getBoundingClientRect().toJSON();
        return {target:document.querySelector('[data-directed-art]')?.id,width:rect('#orb').width,
          label:rect('text'),fixed:rect('#locked'),background:document.querySelector<HTMLElement>('[data-lecture-set]')?.dataset.environment};
      }));
      const [a,b,c]=await sample();
      expect(a.target).toBe('orb');
      expect(a.background).toBe('drawing');
      expect(a.width).toBeGreaterThan(b.width);
      expect(a.label).toEqual(b.label);
      expect(a.fixed).toEqual(b.fixed);
      expect(c).toEqual(a);
      await page.emulateMedia({reducedMotion:'reduce'});
      const reduced=await sample();
      expect(reduced[0]).toEqual(reduced[1]);
      await page.emulateMedia({reducedMotion:'no-preference'});
    }
  } finally{await browser.close();}
},30000);

check('keeps sibling numbers centred inside moving SVG cells throughout a camera shot',async()=>{
  const doc=markLectureShot(`<html><head></head><body><div class="h5-stage"><div class="h5-body">
    <svg viewBox="0 0 480 130"><g data-layer="subject"><rect x="12" y="24" width="82" height="58"/>
    <rect id="last" x="380" y="24" width="82" height="58"/></g>
    <text x="421" y="58" text-anchor="middle">52</text></svg></div></div>
    <script>window.__seek=function(){};</script></body></html>`,context);
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({offline:true});
    await page.setContent(applyThemeToH5Html(doc));
    const samples=await page.evaluate(()=>[0,.5,1,0].map(p=>{
      (window as unknown as {__seek:(n:number)=>void}).__seek(p);
      function centre(s:string){const r=document.querySelector(s)!.getBoundingClientRect();return r.x+r.width/2}
      return {offset:Math.abs(centre('#last')-centre('text')),scale:getComputedStyle(document.querySelector('svg')!).scale}
    }));
    for(const s of samples)expect(s.offset).toBeLessThan(1);
    expect(samples[0].scale).not.toBe(samples[2].scale);
    expect(samples[0]).toEqual(samples[3]);
  }finally{await browser.close()}
},30000);

check('uses the real projection frame for auto-mounted solids without rescaling explicit diagrams',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:960,height:540}});
    await page.route('https://assets.test/**',route=>{
      const name=new URL(route.request().url()).pathname.split('/').pop();
      return name==='math-engine.js'?route.fulfill({path:join(process.cwd(),'public/vendor/math-engine.js')}):route.fulfill({body:''});
    });
    const scene=`<html><head></head><body><div id="sim"></div><svg id="explicit" viewBox="0 0 800 450"></svg>
      <script>
        const points=[[0,0,0],[3,0,0],[3,4,0],[3,4,12]];
        const cam=MathViz.fitCamera3D(points,{width:540,height:255});
        for(const id of ['#sim','#explicit'])MathViz.drawPolyhedron(id,cam,points,[[0,1,2],[1,2,3]]);
        document.querySelector('#sim svg').insertAdjacentHTML('beforeend',
          '<rect x="240" y="100" width="24" height="20"/><g data-layer="edge-labels"><text text-anchor="end" x="252" y="114">6 cm</text></g>');
      </script></body></html>`;
    await page.setContent(applyThemeToH5Html(scene,undefined,{mathVendorBaseUrl:'https://assets.test/'}));
    expect(await page.locator('#sim > svg').getAttribute('viewBox',{timeout:3000})).toBe('0 0 540 255');
    const gap=await page.locator('#sim svg').evaluate(svg=>svg.querySelector('rect:last-of-type')!.getBoundingClientRect().left-
      svg.querySelector('[data-layer] text')!.getBoundingClientRect().right);
    expect(gap).toBeGreaterThan(0);
    expect(await page.locator('#explicit').getAttribute('viewBox')).toBe('0 0 800 450');
  }finally{await browser.close()}
},15000);

check('fits the visible clip of animated bars without shrinking the entire landscape diagram',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:960,height:540}});
    const doc=markLectureShot(`<html><head></head><body data-backdrop="M24 68 H936">
      <div class="h5-stage"><div class="h5-body">
      <svg viewBox="0 0 600 340" data-autofit="1" width="600" height="340">
      <defs><clipPath id="clip"><rect x="50" y="40" width="210" height="240"/></clipPath></defs>
      <g clip-path="url(#clip)"><rect id="bar" x="50" y="160" width="210" height="120" transform="translate(0 155)"/></g>
      <rect x="350" y="40" width="200" height="240"/></svg></div></div></body></html>`,context);
    await page.setContent(applyThemeToH5Html(doc));
    await page.waitForTimeout(400);
    const measures=await page.evaluate(()=>{
      const svg=document.querySelector('svg')!;
      const h=svg.viewBox.baseVal.height;
      document.querySelector('#bar')!.removeAttribute('transform');
      (window as unknown as {StageKit:{autoFitAll:()=>void}}).StageKit.autoFitAll();
      return [h,svg.viewBox.baseVal.height];
    });
    expect(measures[0]).toBeGreaterThan(240);
    expect(measures[0]).toBeLessThan(270);
    expect(measures[1]).toBe(measures[0]);
  }finally{await browser.close()}
},16000);

check('keeps captions in a horizontal comparison and respects the width chosen for its illustration',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:960,height:540}});
    const doc=markLectureShot(`<html><head><style>
      .example {display:flex; flex-direction:column; align-items:center; width:100%}
      .illustration {display:block; width:100%;max-width:420px;height:auto}
      .decision {height:92px; width:80%}
    </style></head><body data-stage-mode="fixed">
    <div class="h5-stage" data-shell="split-contrast-arena">
      <div class="h5-hdr"><h1 class="h5-title">Bài tập</h1></div>
      <div class="h5-body"><div class="st-arena"><div class="example">
      <svg class="illustration" viewBox="0 0 560 250" data-autofit="1"><rect width="560" height="250"/></svg>
      <div class="decision">Chọn mẫu số</div></div></div><div class="st-caption">Giải thích</div></div>
    </div></body></html>`,context);
    await page.setContent(applyThemeToH5Html(doc,undefined,{aspectRatio:'16:9'}));
    await page.waitForTimeout(550);
    const bounds=await page.evaluate(()=>{
      const rect=(q:string)=>document.querySelector(q)!.getBoundingClientRect();
      return {width:rect('.illustration').width,space:rect('.st-caption').top-rect('.decision').bottom};
    });
    expect(bounds.width).toBeGreaterThan(300);
    expect(bounds.width).toBeLessThanOrEqual(421);
    expect(bounds.space).toBeGreaterThanOrEqual(-1);
  }finally{await browser.close()}
},18000);
