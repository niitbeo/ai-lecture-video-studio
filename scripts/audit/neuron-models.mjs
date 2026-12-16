import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

const out = path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/neurons');
const browser = await chromium.launch({channel:'chrome'});
try {
  const page = await browser.newPage({offline:true,viewport:{width:880,height:500}});
  await page.setContent('<style>body{font-family:system-ui;background:white}#scene{height:460px}</style><div id="scene"></div>');
  const old = process.argv[2];
  if (old) {
    await page.addScriptTag({path:old});
    const before = await page.evaluate(()=>{
      const v=AlgoViz.singleNeuron('#scene',{inputs:[{w:'0.7'},{w:'-0.4'}]});
      const guessed=v.getValues();
      AlgoViz.neuralNet('#scene',{layers:[2,9,1]});
      return {guessed,hiddenNodes:[...document.querySelectorAll('text')].filter(x=>/^h\d+$/.test(x.textContent)).length,lastLabel:document.querySelector('#scene svg > g:last-child')?.textContent};
    });
    assert.deepEqual(before.guessed,{z:0.5,a:0.5});
    assert.equal(before.hiddenNodes,7);
    await fs.writeFile(path.join(out,'before.json'),JSON.stringify(before,null,2));
  }
  await page.addScriptTag({path:path.resolve('public/vendor/algo-viz.js')});
  const cases = [
    [{inputs:[{val:2,w:0.5},{val:-1,w:3}],bias:1,activation:'ReLU'}, -1,0],
    [{inputs:[{val:'0',w:8},{val:2,w:3},{val:2,w:3}],bias:'-2',activation:'ReLU'},10,10],
    [{inputs:[{val:0,w:0}],bias:0,activation:'sigmoid'},0,0.5],
    [{inputs:[{val:1,w:1}],bias:-3,activation:'sigmoid'},-2,0.11920292202211755],
    [{inputs:[{val:1,w:2}],bias:-1,activation:'tanh'},1,0.7615941559557649],
    [{inputs:[{val:1,w:0.000001}],bias:0,activation:'linear'},0.000001,0.000001],
    [{inputs:[{w:3},{w:2}]},null,null],
    [{inputs:[{val:2,w:3}],bias:0},6,null],
  ];
  const numeric=[];
  for (const [options,z,a] of cases) {
    const state=await page.evaluate(options=>{
      const v=AlgoViz.singleNeuron('#scene',options);
      const frames=[0,.25,.55,.9,.25,.9].map(p=>{
        v.setProgress(p);
        return [...document.querySelectorAll('svg text')].map(el=>el.textContent).filter(s=>/^[ZA] [=≈]/.test(s));
      });
      return {values:v.getValues(),frames};
    },options);
    assert.equal(state.values.z,z);
    if(a===null) assert.equal(state.values.a,null);
    else assert.ok(Math.abs(state.values.a-a)<=Math.max(1e-18,Math.abs(a)*1e-14));
    assert.deepEqual(state.frames[1],state.frames[4]);
    assert.deepEqual(state.frames[3],state.frames[5]);
    if(z!==null) assert.equal(state.frames[1][0],'Z = …');
    if(a!==null) assert.equal(state.frames[2][1],'A = …');
    if(z===0.000001) assert.ok(state.frames[3].includes('A = 0.000001'));
    if(z===null) assert.ok(state.frames[3].includes('Z = Σ(wᵢxᵢ) + b'));
    numeric.push({options,...state});
  }
  const topology=[];
  for(const mode of ['forward','backprop']){
    const state=await page.evaluate(mode=>{
      const net=AlgoViz.neuralNet('#scene',{layers:[2,9,1],mode});
      const snap=p=>{
        net.setProgress(p);
        const [edges,dots,nodes,labels]=document.querySelectorAll('#scene svg > g');
        return {edges:edges.children.length,labels:labels.textContent,nodeCount:nodes.querySelectorAll('text').length,
          xs:[...dots.children].filter(el=>Number(el.getAttribute('opacity'))>0).map(el=>Number(el.getAttribute('cx')))};
      };
      return [.05,.2,1,.05].map(snap);
    },mode);
    assert.equal(state[0].edges,27);
    assert.equal(state[0].nodeCount,12);
    assert.match(state[0].labels,/Output$/);
    assert.deepEqual(state[0],state[3]);
    assert.ok(state[0].xs.length && (mode==='forward'?state[1].xs[0]>state[0].xs[0]:state[1].xs[0]<state[0].xs[0]));
    topology.push({mode,state});
  }
  const grouped=await page.evaluate(()=>{
    AlgoViz.neuralNet('#scene',{layers:[784,128,10]});
    return [...document.querySelectorAll('#scene svg > g:nth-last-child(2) text')].map(el=>el.textContent);
  });
  assert.deepEqual(grouped,['784','128','10']);
  for(const [method,options] of [['neuralNet',{layers:[2,0,1]}],['neuralNet',{layers:[1,2.5]}],['neuralNet',{layers:[1,2],mode:'typo'}],['singleNeuron',{inputs:[]}],['singleNeuron',{inputs:[{val:'abc',w:2}]}],['singleNeuron',{inputs:[{w:1,val:1}],activation:'typo'}]]){
    await assert.rejects(page.evaluate(([method,options])=>AlgoViz[method]('#scene',options),[method,options]),/AlgoViz/);
  }
  await page.evaluate(()=>AlgoViz.neuralNet('#scene',{layers:[2,9,1]}).setProgress(.18));
  await page.screenshot({path:path.join(out,'topology.png')});
  await page.evaluate(()=>AlgoViz.singleNeuron('#scene',{inputs:[{val:2,w:.5},{val:-1,w:3}],bias:1,activation:'ReLU'}).setProgress(1));
  await page.screenshot({path:path.join(out,'relu.png')});
  await fs.writeFile(path.join(out,'chrome.json'),JSON.stringify({numeric,topology,grouped,rejectedCases:6},null,2));
} finally {
  await browser.close();
}
