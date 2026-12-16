import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {describe,it,expect} from 'vitest';
import {createStarterReelProject} from '@/core/video-dsl';
import {buildStandaloneLmsHtml} from './lms-html-exporter';

describe.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('Offline experiment pointer access',()=>{
 it('keeps paused experiments clickable while preserving play controls on ordinary slides',async()=>{
  const base=createStarterReelProject();
  const raw='<html><body><main class="h5-stage"><h1>Thí nghiệm</h1><button id="experiment" style="position:absolute;left:40%;top:46%;width:20%;height:8%">Thay tham số</button></main><script>document.getElementById("experiment").addEventListener("click",function(){this.textContent="Đã bấm"});window.__seek=function(){}</script></body></html>';
  const plain='<html><body><main class="h5-stage"><h1>Trang giải thích</h1></main><script>window.__seek=function(){}</script></body></html>';
  const project={...base,aspectRatio:'16:9' as const,assets:[],beats:[{...base.beats[0],id:'experiment',title:'Thí nghiệm',visualMode:'h5-scene' as const,h5Html:raw,narration:'Mô hình giả định.',audioId:undefined,audioUrl:undefined,durationMs:10000},{...base.beats[0],id:'plain',title:'Giải thích',visualMode:'h5-scene' as const,h5Html:plain,narration:'Giải thích.',audioId:undefined,audioUrl:undefined,durationMs:10000}]};
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'lms-interaction-'));const file=path.join(tmp,'lesson.html');
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try{
   await fs.writeFile(file,(await buildStandaloneLmsHtml(project)).html);
   const context=await browser.newContext({offline:true,viewport:{width:1280,height:1000}});const page=await context.newPage();
   const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('file://'+file);await page.waitForFunction(()=>Boolean((window as any).__LMS_PLAYER__));
   for(const aspect of ['16:9','9:16']){
    await page.evaluate(a=>{const p=(window as any).__LMS_PLAYER__;p.setAspectRatio(a);p.setPlaying(false);p.seekGlobal(5000,false);},aspect);await page.waitForTimeout(250);
    const iframe=page.locator('iframe[title="Thí nghiệm"]');const control=iframe.contentFrame().locator('#experiment');
    const outer=await iframe.evaluate(e=>({r:e.getBoundingClientRect().toJSON(),w:e.clientWidth,h:e.clientHeight}));const inner=await control.evaluate(e=>{const r=e.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {...r.toJSON(),hit:e===hit||e.contains(hit)};});
    expect(inner.hit).toBe(true);
    const point={x:outer.r.x+(inner.x+inner.width/2)*outer.r.width/outer.w,y:outer.r.y+(inner.y+inner.height/2)*outer.r.height/outer.h};
    expect(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.getAttribute('title'),point)).toBe('Thí nghiệm');
    await page.mouse.click(point.x,point.y);
    await expect.poll(()=>control.textContent(),{timeout:2000}).toBe('Đã bấm');
    await page.locator('#btn-play').click();expect(await page.evaluate(()=>(window as any).__LMS_PLAYER__.getState().playing)).toBe(true);await page.locator('#btn-play').click();
    expect(await page.locator('#big-play-overlay').getAttribute('class')).toContain('hidden');
    await page.evaluate(()=>(window as any).__LMS_PLAYER__.seekGlobal(15000,false));
    expect(await page.locator('#big-play-overlay').getAttribute('class')).not.toContain('hidden');
    await page.locator('.big-play-btn').click();expect(await page.evaluate(()=>(window as any).__LMS_PLAYER__.getState().playing)).toBe(true);
   }
   expect(errors).toEqual([]);
  }finally{await browser.close();await fs.rm(tmp,{recursive:true,force:true});}
 },30000);
});
