import { afterAll,beforeAll,describe,it,expect } from 'vitest';
import { chromium,type Browser } from 'playwright-core';
import { checkTeachingInteraction } from './teaching-interaction-check';
const enabled=process.env.H5_VISUAL_REGRESSION==='1';
describe.skipIf(!enabled)('learning interaction behavior in real Chromium',()=>{
 let browser:Browser;
 beforeAll(async()=>{browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});});
 afterAll(async()=>{await browser?.close();});
 const html=(overwrite:boolean)=>`<input type="range" min="0" max="10" value="8" id="n"><div data-learning-state id="state">2</div><button id="reset">Đặt lại</button><script>const n=document.getElementById('n'),s=document.getElementById('state');function update(){s.textContent=String([8,9].filter(x=>x>=Number(n.value)).length)}n.oninput=update;reset.onclick=()=>{n.value='8';update()};window.__seek=p=>{${overwrite?"n.value=p<.5?'9':'8';update()":''}}</script>`;
 it.each(['16:9','9:16'])('accepts real parameter calculation/reset and detects timeline overwrites at %s',async(aspect)=>{
  const page=await browser.newPage({viewport:aspect==='16:9'?{width:960,height:540}:{width:540,height:960}});
  await page.setContent(html(false));expect(await checkTeachingInteraction(page,'parameter')).toMatchObject({ok:true,issues:[]});
  await page.goto('about:blank');await page.setContent(html(true));const bad=await checkTeachingInteraction(page,'parameter');expect(bad.ok).toBe(false);expect(bad.issues.join(' ')).toContain('ghi đè');await page.close();
 });
 it('rejects a static fallback and controls whose output never changes',async()=>{
  const page=await browser.newPage();await page.setContent('<h1>Thực hành</h1><svg></svg>');expect((await checkTeachingInteraction(page,'state-controls')).ok).toBe(false);
  await page.setContent('<input type="range"><div data-learning-state>8</div><button>Đặt lại</button>');expect((await checkTeachingInteraction(page,'parameter')).issues.join(' ')).toContain('không đổi');await page.close();
 });
 it('checks that a quiz hides answers before prediction and clears old feedback',async()=>{
  const make=(stale:boolean)=>`<button data-learning-choice id="a">3 hàng</button><button data-learning-choice id="b">4 hàng</button><button id="check">Kiểm tra</button><button id="reset">Đặt lại</button><div data-learning-state><span data-learning-answer id="answer" hidden></span></div><script>function clear(){answer.hidden=true;answer.textContent=''}a.onclick=b.onclick=()=>{${stale?'':"clear()"}};check.onclick=()=>{answer.hidden=false;answer.textContent='Đáp án theo dữ liệu nguồn'};reset.onclick=clear;window.__seek=()=>{};</script>`;
  const page=await browser.newPage();await page.setContent(make(false));expect((await checkTeachingInteraction(page,'predict-reveal')).ok).toBe(true);
  await page.goto('about:blank');await page.setContent(make(true));expect((await checkTeachingInteraction(page,'predict-reveal')).issues.join(' ')).toContain('phản hồi cũ');await page.close();
 });

});
