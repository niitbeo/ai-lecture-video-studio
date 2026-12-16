import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { chromium, type Frame } from 'playwright-core';

const out = path.resolve(import.meta.dirname,'../../docs/full-audit-2026-12-11/presentation-diversity-2026-12-12/python-foundations');
const project = JSON.parse(await fs.readFile(path.join(out,'project.json'),'utf8'));
const examples = [[3,8,4],[3,4,3],[3,3,3],[0,0,0],[9,9,9]];
const expected = JSON.parse(execFileSync('python3',['-c',
  'import runpy,json,sys\nns=runpy.run_path(sys.argv[1]);print(json.dumps([ns["ket_qua"](n) for n in json.loads(sys.argv[2])]))',
  path.join(out,'bai-tap.py'),JSON.stringify(examples)],{encoding:'utf8'}));
assert.deepEqual(expected,[[15,'Đạt'],[10,'Đạt'],[9,'Chưa đạt'],[0,'Chưa đạt'],[27,'Đạt']]);
const browser = await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args:['--autoplay-policy=no-user-gesture-required']});
const evidence = [];
try {
  for(const aspect of ['16:9','9:16'] as const) {
    const wide = aspect === '16:9';
    const context = await browser.newContext({
      offline:true,
      viewport:wide ? {width:1280,height:880} : {width:390,height:844},
      isMobile:!wide,hasTouch:!wide,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    const errors:string[] = [];
    page.on('pageerror',error => errors.push(error.message));
    page.on('requestfailed',request => errors.push(request.url()));
    await page.goto(pathToFileURL(path.join(out,wide?'preview.html':'preview-portrait.html')).href);
    await page.waitForFunction(()=>Boolean((window as any).__LMS_PLAYER__));
    const starts=project.beats.map((_:any,index:number)=>project.beats.slice(0,index).reduce((sum:number,b:any)=>sum+b.durationMs,0));
    async function seek(index:number,progress:number) {
      const ms = starts[index]+project.beats[index].durationMs*progress;
      await page.evaluate(ms => (window as any).__LMS_PLAYER__.seekGlobal(ms,false),ms);
      const iframe = page.getByTitle(project.beats[index].title,{exact:true});
      const frame = await (await iframe.elementHandle())?.contentFrame();
      assert.ok(frame);
      await frame.locator('.py-stage').waitFor();
      return frame;
    }
    const seekFrame = async (frame:Frame,progress:number) => frame.evaluate(p=>(window as any).__seek(p),progress);
    async function snapshot(index:number) {
      const overlay = await page.addStyleTag({content:'#big-play-overlay{visibility:hidden!important}'});
      try {
        await page.locator('#stage-frame').screenshot({path:path.join(out,`slide-${index+1}-${aspect.replace(':','x')}.png`)});
      } finally { await overlay.evaluate(node=>node.remove()); }
    }
    async function clickControl(frame:Frame,selector:string) {
      const local = await frame.locator(selector).evaluate(element => {
        const box = element.getBoundingClientRect();
        const x = box.x+box.width/2,y = box.y+box.height/2;
        return {x:x/innerWidth,y:y/innerHeight,hit:element.contains(document.elementFromPoint(x,y))};
      });
      assert.ok(local.hit,'Control covered by another element in the slide');
      const box = await page.getByTitle(project.beats[3].title,{exact:true}).boundingBox();
      assert.ok(box);
      const point = {x:box.x+box.width*local.x,y:box.y+box.height*local.y};
      assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.tagName,point),'IFRAME');
      await page.mouse.click(point.x,point.y);
    }
    const layout = [];
    for (let index=0; index<4; index++) {
      const frame = await seek(index,.9);
      await page.waitForTimeout(230);
      const limits = await frame.evaluate(()=>{
        const header = document.querySelector('.h5-hdr')!.getBoundingClientRect();
        const model = document.querySelector('.py-model')!.getBoundingClientRect();
        const caption = document.querySelector('.py-note')!.getBoundingClientRect();
        return {x:model.left,y:model.top,right:model.right,bottom:caption.bottom,titleTop:header.top,height:innerHeight,width:innerWidth};
      });
      assert.ok(limits.x>=-2&&limits.right<=limits.width+2&&limits.titleTop>=-2&&limits.bottom<=limits.height*.92, JSON.stringify(limits));
      if(!wide) assert.ok(limits.titleTop<limits.height*.10, JSON.stringify(limits));
      if(index===2){
        const branches=await frame.locator('.py-result').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()));
        assert.ok(Math.abs(branches[0].y-branches[1].y)<2&&branches[0].right<branches[1].left,'The two outcomes must stay under their own branch');
      }
      await snapshot(index);
      layout.push(limits);
    }
    let frame = await seek(0,.95);
    await seekFrame(frame,.45);
    assert.equal(await frame.locator('#index-expression').textContent(),'scores[1]');
    assert.equal(await frame.locator('#index-value').textContent(),'8');
    await seekFrame(frame,.1);
    assert.equal(await frame.locator('#index-value').textContent(),'3');
    frame = await seek(1,.95);
    for(const [p,total] of [[.1,0],[.40,3],[.60,11],[.80,15],[.40,3]]) {
      await seekFrame(frame,p);
      assert.equal(Number(await frame.locator('#running-total').textContent()),total);
    }
    assert.match(await frame.locator('.mk-code-watch').innerText(), /total\s*=\s*3/);
    frame = await seek(2,.95);
    assert.equal(await frame.locator('#decision-pass').getAttribute('data-current'),'true');
    await seekFrame(frame,.18);
    assert.equal(await frame.locator('#decision-pass').getAttribute('data-current'),'false');
    frame = await seek(3,.63);
    const source = frame.locator('#python-function');
    const originalSource = await source.textContent();
    assert.ok(originalSource?.includes('if total >= 10:'));
    async function expectResult(total:number, status:string) {
      const expectedLine = `Tổng ${total} · ${status}`;
      await frame.waitForFunction(() => ['pass','below','error'].includes(document.querySelector('#python-output')?.getAttribute('data-learning-state') ?? ''));
      assert.equal(await frame.locator('#python-output').textContent(),expectedLine);
    }
    for(const [i,scores] of examples.entries()) {
      for (const [j,score] of scores.entries()) {
        const input = frame.locator('#score-'+(j+1));
        await input.focus();
        await input.press('Home');
        for(let step=0;step<score;step++) await input.press('ArrowRight');
      }
      await clickControl(frame,'#run-python');
      await expectResult(expected[i][0], expected[i][1]);
      assert.equal(await frame.locator('.py-source-line[data-active]').getAttribute('data-line'),expected[i][1]==='Đạt'?'4':'5');
    }
    await seek(3,.8);
    assert.equal(await frame.locator('#python-output').textContent(),'Tổng 27 · Đạt');
    await clickControl(frame,'#reset-python');
    assert.deepEqual(await frame.locator('input[type=range]').evaluateAll(inputs=>inputs.map(input=>Number((input as HTMLInputElement).value))),[3,8,4]);
    assert.equal(await frame.locator('#python-output').textContent(),'Chọn điểm rồi bấm Chạy.');
    await clickControl(frame,'#run-python');
    await expectResult(15,'Đạt');
    await snapshot(3);

    // Prove the live engine uses the displayed source, including Python errors.
    await source.evaluate((el,text)=>{el.textContent=text},originalSource.replace('>= 10','>= 16'));
    await clickControl(frame,'#run-python');
    await expectResult(15,'Chưa đạt');
    await source.evaluate(el=>{el.textContent='def ket_qua(scores)\n    return 0, "Đạt"';});
    await clickControl(frame,'#run-python');
    await frame.waitForFunction(()=>document.querySelector('#python-output')?.getAttribute('data-learning-state')==='error');
    assert.match(await frame.locator('#python-output').textContent() ?? '',/SyntaxError/);
    await source.evaluate((el,text)=>{el.textContent=text},originalSource);
    await clickControl(frame,'#run-python');
    await expectResult(15,'Đạt');
    assert.deepEqual(errors,[]);
    evidence.push({aspect,layout,interactionCases:examples.length,expected,usesDisplayedPythonSource:true,syntaxErrorHandled:true,offline:true,errors});
    await context.close();
  }
  await fs.writeFile(path.join(out,'browser-checks.json'),JSON.stringify(evidence,null,2));
  console.log(JSON.stringify(evidence));
}finally{await browser.close()}
