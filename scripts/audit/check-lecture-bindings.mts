// Regression fixtures from the automatic recovery run. This command never writes a project.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {applyThemeToH5Html} from '../../src/core/video-dsl';
import {lectureSourceHash} from './lecture-source-hash.mjs';

const dir=process.argv[2];
const proof=JSON.parse(readFileSync(join(dir,'visuals.json'),'utf8'));
assert(proof.ok&&proof.sourceHash===lectureSourceHash(Date.now()));
const result=[];
const browser=await chromium.launch({channel:'chrome'});
try{
  for(const key of ['03-5','04-5','11-4','12-2']){
    const raw=readFileSync(join(dir,key+'.html'),'utf8');
    for(const [width,height] of [[960,540],[540,960]]){
      const page=await browser.newPage({viewport:{width,height}});
      await page.route('**/*',route=>route.abort());
      await page.setContent(applyThemeToH5Html(raw,undefined,{aspectRatio:width>height?'16:9':'9:16'}));
      await page.evaluate(()=>document.fonts.ready);
      const states=await page.evaluate(()=>{
        const seek=(window as unknown as {__seek(p:number):void}).__seek;
        const draw=document.querySelector('#drawing')!;
        return [.05,.95,.05].map(p=>{
          seek(p);
          const names=Array.from(draw.querySelectorAll('text')).filter(el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true})&&el.getBoundingClientRect().width>0).map(el=>el.textContent!.trim());
          const notes=Array.from(document.querySelectorAll('[data-note]')).filter(el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true})&&el.getBoundingClientRect().width>0).map(el=>el.textContent!.trim());
          const guides=Array.from(draw.querySelectorAll('[data-reading-frame] line')).filter(el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true})&&el.getBoundingClientRect().width>0).length;
          const arrows=Array.from(draw.querySelectorAll('line[marker-end]')).filter(el=>
            el.checkVisibility({opacityProperty:true,visibilityProperty:true})).map(el=>
            ['x1','y1','x2','y2'].map(attr=>Number(el.getAttribute(attr))));
          const vertical=Array.from(draw.querySelectorAll('line')).filter(el=>
            el.getAttribute('x1')===el.getAttribute('x2')&&el.checkVisibility({opacityProperty:true,visibilityProperty:true}));
          const gap=Array.from(draw.querySelectorAll('text')).filter(el=>el.textContent==='CC′'&&el.checkVisibility({opacityProperty:true,visibilityProperty:true}))
            .flatMap(label=>vertical.map(l=>label.getBoundingClientRect().top-l.getBoundingClientRect().bottom));
          return {names,notes,guides,arrows,gap};
        });
      });
      const [before,end,after]=states;
      assert.deepEqual(before,after,key+' tua ngược');
      if(key==='03-5'){
        for(const name of ['if q: q.popleft()','try: q.popleft()']){
          assert(end.names.includes(name));
          if(width>height)assert(!end.notes.includes(name));
        }
      }else if(key==='04-5'){
        assert.equal(end.gap.length,1);
        assert(end.gap[0]>=6,'Đường dóng phải kết thúc trước nhãn của đoạn đo.');
        assert.equal(before.names.filter(t=>t==='A').length,1);
        assert.equal(before.names.filter(t=>t==='C').length,1);
        assert.equal(before.guides,0);
        assert(end.names.includes('AC′ = 25 cm')&&end.names.includes('AC + CC′ = 35 cm'));
      }else if(key==='11-4'){
        assert(!before.names.includes('I')&&!before.names.includes('am'));
        assert(end.names.includes('I')&&end.names.includes('am'));
      }else{
        assert.equal(before.guides,0);
        assert(!before.names.includes('Nút chung')&&end.names.includes('Nút chung'));
        // Direction, conductor and endpoint, including return to the negative terminal.
        assert.deepEqual(end.arrows,[[80,82,186,82],[298,82,364,82],[472,82,472,173],[80,354,80,233]]);
      }
      result.push({key,width,height,states});
      await page.close();
    }
  }
}finally{await browser.close()}
console.log(JSON.stringify({sourceHash:proof.sourceHash,result},null,2));
