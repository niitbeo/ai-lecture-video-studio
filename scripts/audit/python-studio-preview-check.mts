import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
const out=path.resolve(import.meta.dirname,'../../docs/full-audit-2026-12-11/presentation-diversity-2026-12-12/python-studio-live');
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const context=await browser.newContext({offline:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await context.newPage();
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('requestfailed',request=>errors.push(request.url()));
 await page.goto(pathToFileURL(path.join(out,'preview.html')).href);
 const frame=page.frameLocator('iframe');
 const slider=frame.locator('input[data-python-arg]').first();
 const run=frame.locator('button[data-python-run]');
 const output=frame.locator('[data-python-output]');
 for(const expected of [{value:99,fee:15},{value:100,fee:0},{value:0,fee:15},{value:200,fee:0}]){
  await slider.evaluate((input,value)=>{(input as HTMLInputElement).value=String(value);input.dispatchEvent(new Event('input',{bubbles:true}));},expected.value);
  await run.press('Enter');
  await output.and(frame.locator('[data-python-run-state="done"]')).waitFor({timeout:10000});
  const result=(await output.textContent())?.trim() ?? '';
  assert.match(result,new RegExp('(^|[^0-9])'+expected.fee+'($|[^0-9])'));
  // For a result that also includes the input, the fee should be the last number.
  assert.equal(Number(result.match(/\d+/g)?.at(-1)),expected.fee);
 }
 const iframe=page.locator('iframe');
 assert.ok(await iframe.isVisible());
 assert.deepEqual(errors,[]);
 await page.screenshot({path:path.join(out,'preview-mobile.png')});
 await fs.writeFile(path.join(out,'offline-check.json'),JSON.stringify({source:'Studio generated scene',cases:[99,100,0,200],passed:true,errors},null,2));
 console.log('AI generated Python scene: 4 offline cases passed.');
}finally{await browser.close();}
