import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { compileSceneDslToH5 } from '../../src/core/scene-dsl-compiler';
import { applyThemeToH5Html } from '../../src/core/video-dsl';
import { collectLmsVendorBundle } from '../../src/core/vendor-registry';

const dir = path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/icons');
const vendor = path.relative(dir, path.resolve('public/vendor')).split(path.sep).join('/');
const browser = await chromium.launch({channel:'chrome'});
const evidence = [];
const reference = [
  ['DomainIcons', 'ngân hàng', 'bank'], ['DomainIcons', 'phổi', 'lungs'],
  ['DomainIcons', 'hợp đồng', 'contract'], ['DomainIcons', 'khách sạn', 'hotel'],
  ['DomainIcons', 'bảng màu', 'palette'], ['DomainIcons', 'timeline', ''],
  ['DomainIcons', 'bacteria', ''], ['DomainIcons', 'planet', ''], ['DomainIcons', 'tìm', ''],
  ['TechIcons', 'bộ định tuyến', 'router'], ['TechIcons', 'network switch', 'network-switch'],
  ['TechIcons', 'tụ điện', 'capacitor'], ['TechIcons', 'MAC address', ''], ['TechIcons', 'BJT', ''],
  ['TechIcons', 'buck', ''], ['TechIcons', 'clinical', ''],
];
try {
  const page = await browser.newPage({offline:true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setContent('<main></main>');
  for (const name of ['domain-icons','tech-icons','flow-layout']) await page.addScriptTag({path:'public/vendor/'+name+'.js'});
  const results = await page.evaluate(reference => {
    const host = document.querySelector('main');
    const rows = [];
    for (const [name, term, key] of [...reference, ...['TechIcons','DomainIcons'].flatMap(name =>
      window[name].keys.map(key => [name,key,key]))]) {
      const lib = window[name];
      const html = document.createElement('span');
      const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
      host.replaceChildren(html, svg);
      const box = document.createElement('span');
      box.innerHTML = lib.svg(term);
      const glyph = box.firstElementChild;
      const fromHtml = lib.mount(html, term);
      const fromSvg = lib.mountSvg(svg, term, {x:40,y:40,size:32});
      const oracle = document.createElement('span');
      if (key) oracle.innerHTML = lib.svg(key);
      const expected = key ? oracle.firstElementChild.innerHTML.replace(/(pyBlue|pyGold)_\d+/g, '$1') : '';
      const valid = [glyph,fromHtml,fromSvg].every(el => el.getAttribute('data-icon-key')===key &&
        el.innerHTML.replace(/(pyBlue|pyGold)_\d+/g, '$1')===expected && Boolean(el.children.length)===Boolean(key));
      rows.push({name,term,key,valid});
    }
    return rows;
  }, reference);
  assert.deepEqual(results.filter(r=>!r.valid),[]);
  await page.setViewportSize({width:760,height:480});
  await page.addStyleTag({content: 'body{font:16px system-ui;color:#172033}main{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}section{display:flex;align-items:center;gap:12px;padding:12px;border-bottom:1px solid #cbd5e1}'});
  await page.evaluate(reference => {
    const host = document.querySelector('main');
    host.replaceChildren();
    reference.filter(([, , key]) => key).forEach(([name, term], i) => {
      const row = document.createElement('section');
      const icon = document.createElement('span');
      const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('width','46');
      svg.setAttribute('height','46');
      if (i % 3 === 0) icon.innerHTML = window[name].svg(term,46);
      if (i % 3 === 1) window[name].mount(icon,term,{size:46});
      if (i % 3 === 2) {
        window[name].mountSvg(svg,term,{x:23,y:23,size:46});
        icon.appendChild(svg);
      }
      row.append(icon,document.createTextNode(term));
      host.appendChild(row);
    });
  }, reference);
  await page.locator('main').screenshot({path:path.join(dir,'gallery.png')});
  const flow = [];
  for (const shape of ['card','circle']) {
    flow.push(await page.evaluate(shape => {
    const host = document.querySelector('main');
    host.replaceChildren();
    host.style.display = 'block';
    const nodes = ['ngân hàng','bộ định tuyến','timeline'].map((label,i) => ({id:String(i),label}));
    const chart = window.FlowLayout.archDiagram(host,{shape,nodes,edges:[{from:'0',to:'1'}]});
    chart.setProgress(.5);
    return Array.from(host.querySelectorAll('[data-node-id]'), g=>g.querySelector('svg')?.getAttribute('data-icon-key') ?? null);
    }, shape));
    await page.locator('main').screenshot({path:path.join(dir,'flow-'+shape+'.png')});
  }
  for (const actual of flow) assert.deepEqual(actual,['bank','router',null]);
  assert.deepEqual(collectLmsVendorBundle(['FlowLayout . archDiagram(host, opts)']).jsFiles.sort(),
    ['domain-icons.js','flow-layout.js','tech-icons.js']);
  // Fixed source example: a hotel sends its contract to its bank.
  const nodes = ['Khách sạn','Hợp đồng','Ngân hàng'].map((label, i) => ({id:String(i), label, icon:i===0 ? 'building' : undefined}));
  for (const themeId of ['midnight-tech','cream-editorial'] as const) {
    for (const [width,height] of [[960,540],[360,640]]) {
      await page.setViewportSize({width,height});
      const aspectRatio = width>height ? '16:9' : '9:16';
      const scene = compileSceneDslToH5({template:'architecture-flow',iconPack:'domain',
        title:'Khách sạn gửi hợp đồng tới ngân hàng',nodes,edges:[{from:'0',to:'1'},{from:'1',to:'2'}]},
        {themeId,aspectRatio});
      const html = applyThemeToH5Html(scene,themeId,{aspectRatio,mathVendorBaseUrl:vendor,gsapUrl:vendor+'/gsap.min.js'});
      const stem = themeId+'-'+width;
      await fs.writeFile(path.join(dir,stem+'.html'),html);
      await page.goto(pathToFileURL(path.join(dir,stem+'.html')).href);
      await page.locator('.flow-node svg').first().waitFor();
      for (const t of [0,.5,1,.5]) await page.evaluate(t=>window.__seek(t),t);
      await page.evaluate(() => document.fonts.ready.then(() => window.__studioRefit?.()));
      // The player schedules its final layout pass 180 ms after load.
      await page.waitForTimeout(250);
      const icons = await page.locator('.flow-node').evaluateAll(groups=>groups.map(g=>{
        const icon = g.querySelector('svg');
        const box = g.querySelector('rect').getBoundingClientRect();
        const bounds = icon.getBoundingClientRect();
        return {key:icon.getAttribute('data-icon-key'),label:g.querySelector('text').textContent,
          visible:bounds.width>0 && bounds.left>=box.left && bounds.right<=box.right &&
          bounds.top>=box.top && bounds.bottom<=box.bottom && bounds.bottom<=innerHeight && bounds.right<=innerWidth};
      }));
      assert.deepEqual(icons.map(v=>v.key),['hotel','contract','bank']);
      assert.deepEqual(icons.map(v=>v.label),nodes.map(n=>n.label));
      assert(icons.every(v=>v.visible), JSON.stringify({stem,icons}));
      await page.screenshot({path:path.join(dir,stem+'.png')});
      evidence.push({themeId,width,height,icons});
    }
  }
  if (process.argv.includes('--draft') || process.argv.includes('--recompile')) {
    const recompile = process.argv.includes('--recompile');
    const prefix = recompile ? 'recompiled' : 'ai';
    const draft = await fs.readFile(path.join(dir,'ai-draft.h5.html'),'utf8');
    const observations = [];
    for (const [width,height] of [[960,540],[360,640]]) {
      await page.setViewportSize({width,height});
      const aspectRatio = width>height ? '16:9' : '9:16';
      const source = recompile ? compileSceneDslToH5(JSON.parse(await fs.readFile(path.join(dir,'scene-from-ai.json'),'utf8')),
        {themeId:'cream-editorial',aspectRatio,domain:'Quản trị khách sạn',channelDnaId:'hospitality-luxury'}) : draft;
      const themed = applyThemeToH5Html(source,'cream-editorial',{aspectRatio,mathVendorBaseUrl:vendor,gsapUrl:vendor+'/gsap.min.js'});
      const file = path.join(dir,prefix+'-'+width+'.html');
      await fs.writeFile(file,themed);
      await page.goto(pathToFileURL(file).href);
      await page.evaluate(() => document.fonts.ready.then(() => window.__studioRefit?.()));
      await page.waitForTimeout(250);
      for (const t of [0,.5,1]) {
        await page.evaluate(t=>window.__seek(t),t);
        const state = await page.evaluate(() => ({
          text:document.body.innerText,
          icons:Array.from(document.querySelectorAll('svg[data-icon-key]'),icon=>{
            const box = icon.getBoundingClientRect();
            return {key:icon.getAttribute('data-icon-key'),x:box.x,y:box.y,width:box.width,height:box.height,
              onScreen:box.width>0 && box.height>0 && box.left>=0 && box.top>=0 && box.right<=innerWidth && box.bottom<=innerHeight};
          })
        }));
        if (recompile) {
          assert.deepEqual(state.icons.map(v=>v.key),['hotel','contract','bank']);
          assert(state.icons.every(v=>v.onScreen));
          for (const label of ['Khách sạn','Lập hợp đồng','Hợp đồng','Ngân hàng','Tiếp nhận','Gửi tới']) assert(state.text.includes(label));
        }
        observations.push({width,height,t,...state});
      }
      await page.screenshot({path:path.join(dir,prefix+'-'+width+'.png')});
    }
    await fs.writeFile(path.join(dir,prefix+'-observations.json'),JSON.stringify({observations,errors},null,2));
  }
  assert.deepEqual(errors,[]);
  await fs.writeFile(path.join(dir,'after.json'),JSON.stringify({methods:['svg','mount','mountSvg'],results,flow,scenes:evidence,errors},null,2)+'\n');
  console.log(results.length,'icon cases in three entry points;',evidence.length,'compiled scenes');
} finally {
  await browser.close();
}
