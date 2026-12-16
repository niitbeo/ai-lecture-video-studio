import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const dir=path.resolve(process.argv[2] || 'docs/full-audit-2026-12-11/subject-plugins-2026-12-12/erd');
const browser=await chromium.launch({channel:'chrome'});
try {
  const page=await browser.newPage({offline:true,viewport:{width:360,height:640}});
  await page.goto('file://'+path.join(dir,'chapter-wide.html'));
  const results=[];
  for(const aspect of ['16:9','9:16','16:9']){
    await page.evaluate(a=>window.__LMS_PLAYER__.setAspectRatio(a),aspect);
    const diagram=page.frameLocator('iframe.scene-layer:visible').locator('svg[data-erd-schema]');
    await diagram.waitFor();
    await page.waitForTimeout(300);
    const measurement=await diagram.evaluate(el=>{
      const name=[...el.querySelectorAll('[data-erd-column]')].find(n=>n.textContent==='so_tin_chi_tich_luy');
      return {tables:el.querySelectorAll('[data-erd-table]').length,links:el.querySelectorAll('[data-erd-edge]').length,
        stacked:name.getAttribute('y')!==name.nextElementSibling.getAttribute('y'),type:name.nextElementSibling.textContent};
    });
    results.push({aspect,...measurement});
  }
  await fs.writeFile(path.join(dir,'aspect-switch.json'),JSON.stringify(results,null,2));
  assert(results.every(r=>r.tables===5 && r.links===6 && r.type==='DECIMAL(12,4)'));
  assert.deepEqual(results.map(r=>r.stacked),[false,true,false]);
}finally{await browser.close();}
