import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/piles');
const {approved}=JSON.parse(await fs.readFile(path.join(dir,'results.json'),'utf8'));
assert.equal(approved.length,2);
const browser=await chromium.launch({channel:'chrome'});
const results=[];
try {
  for (const {id,slug,durationMs,ratio,revision} of approved) {
    const viewport=ratio==='9:16'?{width:360,height:640}:{width:960,height:540};
    const records={};
    for (const mode of ['offline','render']) {
      const page=await browser.newPage({viewport,offline:mode==='offline'});
      const errors=[],requests=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',r=>{if(mode==='offline' && /^https?:/.test(r.url()))requests.push(r.url());});
      await page.addInitScript(()=>{
        const proto=CanvasRenderingContext2D.prototype;
        let record;
        const fillText=proto.fillText;
        proto.fillText=function(label,...args){
          if(label==='Đáy tầng hầm')record={paths:[],ellipses:[],piles:0};
          if(label==='Biến dạng phóng đại để minh họa'){window.lastPile=record;record=undefined;}
          return fillText.call(this,label,...args);
        };
        for(const method of ['bezierCurveTo','ellipse','fillRect']){
          const original=proto[method];
          proto[method]=function(...args){
            if(record){
              const matrix=this.getTransform();
              const width=this.canvas.width/matrix.a,height=this.canvas.height/matrix.d;
              if(method==='ellipse')record.ellipses.push([args[0]/width,args[2]/Math.min(width,height)]);
              if(method==='bezierCurveTo')record.paths.push(args[5]/height);
              if(method==='fillRect' && Math.abs(args[3]/height-.255)<.001)record.piles++;
            }
            return original.apply(this,args);
          };
        }
      });
      if(mode==='offline') {
        await page.goto(pathToFileURL(path.join(dir,slug+'.html')).href);
        await page.waitForFunction(()=>window.__LMS_PLAYER__);
      } else {
        await page.goto('http://127.0.0.1:3199/render/'+id+'?revision='+revision);
        await page.waitForFunction(()=>window.__RENDER_READY__);
      }
      const frames=[];
      for(const fraction of [0,.5,.98,.5,0]){
        const ms=Math.round(durationMs*fraction);
        await page.evaluate(async ({mode,ms})=>{
          if(mode==='offline')window.__LMS_PLAYER__.seekGlobal(ms,false);
          else await window.__renderAtMs(ms);
        },{mode,ms});
        const state=await page.evaluate(()=>window.lastPile);
        assert.equal(state.piles,4);assert.equal(state.ellipses.length,12);assert.equal(state.paths.length,4);
        frames.push({ms,...state});
        if(fraction===.5 && mode==='render')await page.screenshot({path:path.join(dir,slug+'-render.png')});
      }
      assert.deepEqual(frames[1],frames[3]);assert.deepEqual(frames[0],frames[4]);
      if(mode==='offline'){
        await page.locator('#btn-play').click();await page.waitForTimeout(1200);
        await page.screenshot({path:path.join(dir,slug+'-player.png')});
        await page.waitForFunction(t=>{const s=window.__LMS_PLAYER__.getState();return !s.playing && s.globalMs===t;},durationMs,{timeout:durationMs+15000});
      }
      records[mode]={frames,errors,requests};assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await page.close();
    }
    results.push({slug,...records});
  }
  // The separate SVG template is a qualitative illustration at every seek position.
  const svgStates=[];
  for(const [width,height] of [[960,540],[360,640]]) {
    const page=await browser.newPage({viewport:{width,height},offline:true});
    await page.goto(pathToFileURL(path.join(dir,'builtin.html')).href);
    const states=[];
    for(const p of [0,.5,1,.5,0]){
      const state=await page.evaluate(p=>{
        window.__seek(p);
        const box=document.querySelector('#virtualLbl').getBoundingClientRect();
        return {label:document.querySelector('#virtualLbl').textContent,caption:document.querySelector('#deflectLbl').textContent,
          soil:document.querySelector('#soilLine').getAttribute('d'),rings:document.querySelectorAll('#bulbs ellipse').length,
          aboveGroup:box.bottom<document.querySelector('#virtualBox').getBoundingClientRect().top,
          clearDatum:box.left>document.querySelector('svg > text').getBoundingClientRect().right,
          fits:box.left>=0 && box.right<=innerWidth && box.top>=0 && box.bottom<=innerHeight};
      },p);
      assert.equal(state.rings,12);assert.equal(state.caption,'Biến dạng phóng đại để minh họa');
      assert.equal(state.label,'Phạm vi nhóm cọc');assert(state.fits && state.aboveGroup && state.clearDatum);states.push(state);
      if(p===1)await page.screenshot({path:path.join(dir,'builtin-'+width+'.png')});
    }
    assert.notEqual(states[0].soil,states[2].soil);assert.deepEqual(states[1],states[3]);assert.deepEqual(states[0],states[4]);
    svgStates.push({width,height,states});await page.close();
  }
  await fs.writeFile(path.join(dir,'builtin-states.json'),JSON.stringify(svgStates,null,2));
  const page=await browser.newPage({offline:true});
  await page.setContent('<canvas width="540" height="960"></canvas>');
  await page.addScriptTag({path:'public/renderers/pile-group.js'});
  const stages=await page.evaluate(()=>{
    const ctx=document.querySelector('canvas').getContext('2d'), stages=[];
    const fill=ctx.fillRect.bind(ctx),ellipse=ctx.ellipse.bind(ctx);
    let solids=0,rings=0;
    ctx.fillRect=(x,y,w,h)=>{if(Math.abs(h/960-.255)<.0001)solids++;return fill(x,y,w,h);};
    ctx.ellipse=(...args)=>{rings++;return ellipse(...args);};
    for(const stage of [0,1,2,3])for(const p of [0,.5,1,.5,0]){
      solids=0;rings=0;drawPileGroup(ctx,540,960,{diagramStage:stage},p,{isDark:false,inkPrimary:'#172635'});
      stages.push({stage,p,solids,rings});
    }
    return stages;
  });
  for(const frame of stages){const count=frame.stage<2?1:4;assert.equal(frame.solids,count);assert.equal(frame.rings,count*3);}
  await fs.writeFile(path.join(dir,'native-stages.json'),JSON.stringify(stages,null,2));await page.close();
  const basename=process.argv.includes('--before-seek-fix')?'before-seek':'playback';
  await fs.writeFile(path.join(dir,basename+'.json'),JSON.stringify(results,null,2));
  for(const record of results){
    const {offline,render}=record;
    for(let i=0;i<5;i++) {
      const p=render.frames[i],q=offline.frames[i];
      assert(Math.abs(p.paths[0]-q.paths[0])<.0001,'Soil must match at '+record.slug+' '+p.ms+' ms: '+p.paths[0]+' vs '+q.paths[0]);
      assert(Math.abs(p.ellipses[0][1]-q.ellipses[0][1])<.0001);
    }
    assert(Math.abs(render.frames[0].paths[0]-.66)<.0001);
    assert(Math.abs(render.frames[2].paths[0]-.712)<.0001);
  }
}finally{await browser.close();}
