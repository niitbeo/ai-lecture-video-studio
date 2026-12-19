// Offline diagnostic. Capture font size at draw time (including device scale).
// --html measures DOM text instead, in the same stage coordinates.
// A call is evidence of drawing, not proof of visibility after later paints.
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {basename} from 'node:path';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

import {observeCanvasText} from '../../src/server/canvas-labels';
import {visibleHtmlLabels} from '../../src/server/lesson-labels';

const html=process.argv.includes('--html');
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
async function sample(file:string,portrait:boolean){
  const page=await browser.newPage({offline:true,viewport:portrait?{width:390,height:895}:{width:1152,height:820}});
  try{
    await page.addInitScript({content:'globalThis.__name=fn=>fn'});
    if(!html)await page.addInitScript(observeCanvasText);
    await page.goto(pathToFileURL(file).href);
    const layers=page.locator('#stage-logical iframe');
    await layers.first().waitFor({state:'attached'});
    if(portrait)await page.click('#btn-ratio-916');
    await page.waitForTimeout(750);
    await page.click('#btn-play');
    await page.waitForTimeout(230);
    await page.click('#btn-play');
    const count=await layers.count(),result=[];
    for(let i=0;i<count;i++){
      if(i)await page.click('#btn-next');
      await page.waitForTimeout(445);
      const active=layers.nth(count-1-i);
      const frame=await (await active.elementHandle())?.contentFrame();
      if(!frame||!await active.evaluate(el=>el.style.zIndex==='3'))throw Error('Inactive layer '+i);
      await frame.evaluate(async()=>{
        (window as unknown as {__seek:(t:number)=>void}).__seek(.86);
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      });
      result.push(html ? await frame.evaluate(visibleHtmlLabels) :
        await frame.evaluate(()=>(window as unknown as {readCanvasText:()=>{text:string;px:number}[]}).readCanvasText()));
    }
    return result;
  }finally{await page.close()}
}
const files=process.argv.slice(2).filter(f=>f!=='--html');
try{
  await Promise.all(Array.from({length:3},async()=>{
    for(let file;(file=files.shift());){
      const hash=createHash('sha256').update(await readFile(file)).digest('hex');
      const [wide,portrait]=await Promise.all([sample(file,false),sample(file,true)]);
      console.log(JSON.stringify({file:basename(file),hash,wide,portrait,kind:html?'html':'canvas'}));
    }
  }));
}finally{await browser.close()}
