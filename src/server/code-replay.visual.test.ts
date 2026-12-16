import {expect,it} from 'vitest';
import {detectBeatDomainSimCandidates} from '@/core/episode-visual-variety';
import {replaySource} from '@/core/code-replay-source';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';

const transcript = ['```console','$ verifier','0','','fin','[exit 7]','```'].join('\n');
const source = ['```python','text = "# // & <"','n = -3 // 2','missing = None','```','Biến cuối (JSON): {"n":-2,"missing":null}'].join('\n');
const commands=[{cmd:'verifier',output:['0','','fin'],exitCode:7}];
const lines=['text = "# // & <"','n = -3 // 2','missing = None'];
const frame=(method:string,opts:unknown)=>'<!doctype html><html><body><main class="h5-stage"><h1>Bản ghi thử nghiệm</h1><div id="sim" style="width:85vw;height:52vh"></div></main><script>const view=AlgoViz.'+method+'("#sim",'+JSON.stringify(opts).replaceAll('<','\\u003c')+');window.__seek=p=>view.setProgress(p);</script></body></html>';
it('uses the cited recording including blank lines and exit status, independently of the excerpt claims',()=>{
  expect(detectBeatDomainSimCandidates('Đọc đầu ra và mã thoát của Python')).toContain('AlgoViz.terminal');
  const html=frame('terminal',{commands});
  expect(replaySource(html,transcript.replace('exit 7','exit 0'),transcript)).toEqual({kind:'terminal',commands:[{cmd:'verifier',output:['0','','fin'],exit:7}]});
  expect(replaySource(html,transcript,transcript+'\n'+transcript)).toEqual({kind:'ambiguous'});
  expect(replaySource(html,transcript+'\n'+transcript)).toEqual({kind:'ambiguous'});
  expect(replaySource(html,'Texte',transcript)).toEqual(replaySource(html,transcript));
  expect(replaySource(html,transcript.replace('$ verifier','sans commande'))).toEqual({kind:'ambiguous'});
  expect(replaySource(html,'Prose only.')).toBeUndefined();
  expect(replaySource(frame('codeStepper',{}),source+'\nTrace (JSON): [{"line":1,"vars":{"n":-2}}]')).toMatchObject({steps:[{line:1,vars:{n:-2}}]});
});
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('rejects an omitted output line, invented success or changed code or end state in a visible replay', async()=>{
  const codeOpts={title:'trace.py',lines,steps:[{line:2,vars:{n:-2,missing:null}}]};
  const trace=source+'\nTrace (JSON): [{"line":1,"vars":{"n":-2}},{"line":2,"vars":{"n":-2,"missing":null}}]';
  try{
    for(const [method,opts,ref,ok] of [
      ['terminal',{commands},transcript,true],
      ['terminal',{commands:[{...commands[0],exitCode:0}]},transcript,false],
      ['terminal',{commands:[{...commands[0],output:['0','fin']}]},transcript,false],
      ['terminal',{commands},transcript.replace('\n[exit 7]',''),false],
      ['codeStepper',codeOpts,source,true],
      ['codeStepper',{...codeOpts,steps:[{line:1,vars:{n:-2}},...codeOpts.steps]},trace,true],
      ['codeStepper',{...codeOpts,steps:[{line:1,vars:{n:2}},...codeOpts.steps]},trace,false],
      ['codeStepper',{...codeOpts,lines:[lines[0],'n = -3 / 2',lines[2]]},source,false],
      ['codeStepper',{...codeOpts,steps:[{line:2,vars:{n:-2,missing:''}}]},source,false],
    ] as const){
      const html=frame(method,opts);
      const proof=await verifyH5InBrowser({html,expectedReplay:replaySource(html,ref),forceRun:true,checkBothAspectRatios:true});
      expect(proof.skipped).toBeFalsy();
      expect(proof.issues.some(i=>i.code==='VERIFIER_UNAVAILABLE')).toBe(false);
      expect(new Set(proof.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR').map(i=>i.viewport)),JSON.stringify(proof.issues)).toEqual(new Set(ok?[]:['16:9','9:16']));
    }
  }finally{await closeBrowserH5Verifier()}
},60000);

it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('checks visible labels after scroll and still rejects text really clipped by a fixed card', async()=>{
  const long=[{cmd:'verifier',output:Array.from({length:18},(_,i)=>'Ligne de sortie '+i),exitCode:7}];
  try {
    for(const broken of [false,true]){
      let html=frame('terminal',{commands:long});
      if(broken)html=html.replace('<div id="sim"', '<div style="position:relative;width:180px;height:52px;overflow:hidden"><span style="position:absolute;left:155px;top:12px;white-space:nowrap">Nhãn bị mất vĩnh viễn</span></div><div id="sim"');
      const proof=await verifyH5InBrowser({html,beatDurationMs:60000,forceRun:true,checkBothAspectRatios:true});
      const clipping=proof.issues.filter(i=>i.code==='SVG_TEXT_OVERFLOW'||i.code==='SVG_TEXT_COLLISION');
      if(broken)expect(clipping.some(i=>i.messageVi.includes('Nhãn bị mất'))).toBe(true);
      else {
        expect(clipping,JSON.stringify(clipping)).toEqual([]);
        expect(proof.issues.filter(i=>i.code==='STAGE_CLIP'||i.code==='PORTRAIT_READABILITY')).toEqual([]);
      }
    }
  }finally{await closeBrowserH5Verifier()}
},60000);
