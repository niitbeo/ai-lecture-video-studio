import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/bezier');
const html=await fs.readFile(path.join(dir,'lesson.html'),'utf8');
const project=html.match(/var DATA = \{"projectId":"(proj_[a-z0-9]+)"/)[1];
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:390,height:780}});
  await page.goto('http://127.0.0.1:3199/embed/'+project,{timeout:60000});
  const f=page.frameLocator('iframe').first();
  const slider=f.locator('input[type=range]').first(),result=f.locator('[data-bezier-result]');
  await slider.waitFor();await slider.click();await slider.fill('0.25');
  assert.match(await result.innerText(),/\(1.25, 3.375\)/);
  const reset=f.getByRole('button',{name:'Đặt lại'}).first();
  const virtual=await reset.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return {x:(r.x+r.width/2)/innerWidth,y:(r.y+r.height/2)/innerHeight};
  });
  const frameBox=await page.locator('iframe').first().boundingBox();
  await page.mouse.click(frameBox.x+frameBox.width*virtual.x,frameBox.y+frameBox.height*virtual.y);
  assert.match(await result.innerText(),/\(0, 0\)/);
  await slider.fill('0.5');
  await page.screenshot({path:path.join(dir,'embed-portrait.png')});
  await fs.writeFile(path.join(dir,'embed.json'),JSON.stringify({project,quarter:[1.25,3.375],half:await result.innerText(),actualClickWhilePaused:true,reset:true},null,2));
}finally{await browser.close();}
