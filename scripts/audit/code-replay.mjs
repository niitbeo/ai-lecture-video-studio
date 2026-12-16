import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
const dir=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/code-replay');
const phase=process.argv[2]||'after';
const py=code=>spawnSync('python3',['-I','-c',code],{encoding:'utf8'});
const scripts=['print(0)','print("Tổng: 0")','print("A" * 96)','print(*range(7), sep="\\n")','print("# không phải chú thích")','import sys; print("Dữ liệu thiếu", file=sys.stderr); sys.exit(7)'];
const commands=scripts.map(code=>{
  const result=py(code);assert.equal(result.error,undefined);
  return {cmd:"python3 -I -c '"+code+"'",output:(result.stdout+result.stderr).replace(/\n$/,'').split('\n'),exitCode:result.status};
});
const lines=['items = [0, -3, 5]','half = items[1] // 2','note = "# mục // 1 & 2"','missing = None','ok = half == 0','print(half, note, missing, ok)'];
const oracle=py(lines.join('\n')+'\nimport json\nprint(json.dumps(dict(items=items, half=half, note=note, missing=missing, ok=ok),ensure_ascii=False))');
assert.equal(oracle.status,0);const vars=JSON.parse(oracle.stdout.trim().split('\n').at(-1));
assert.equal(vars.half,-2);assert.equal(vars.ok,false);
// Run only these fixed audit programs. Snapshot locals after each executed line.
function trace(program){
  const runner=[
    'import sys, json, io, contextlib', 'records=[]', 'previous=None',
    'def record(frame,event,arg):',
    '    global previous',
    '    if frame.f_code.co_filename != "<audit>": return',
    '    if event in ("line","return"):',
    '        if previous is not None: records.append({"line":previous, "vars":json.loads(json.dumps({k:v for k,v in frame.f_locals.items() if not k.startswith("__")}))})',
    '        previous=frame.f_lineno-1',
    '    return record',
    'with contextlib.redirect_stdout(io.StringIO()):',
    '    sys.settrace(record)',
    '    exec(compile('+JSON.stringify(program.join('\n'))+', "<audit>", "exec"), {})',
    '    sys.settrace(None)', 'print(json.dumps(records, ensure_ascii=False))'
  ].join('\n');
  const result=py(runner);assert.equal(result.status,0,result.stderr);return JSON.parse(result.stdout);
}
const steps=trace(lines);
const loopLines=['total = 0','for value in [2, -2, 0]:','    total += value','print(total)'];
const loopSteps=trace(loopLines);
assert.deepEqual(steps.at(-1).vars,vars);
assert.deepEqual(loopSteps.filter(s=>s.line===2).map(s=>s.vars.total),[2,0,0]);
await fs.writeFile(path.join(dir,'source.json'),JSON.stringify({lines,steps,loopLines,loopSteps,commands,stdout:oracle.stdout.split('\n')[0]},null,2));
const js=await(await fetch('http://127.0.0.1:3100/vendor/algo-viz.js')).text();
assert.equal(js,await fs.readFile('public/vendor/algo-viz.js','utf8'));
const engine=await chromium.launch({channel:'chrome'});
const report=[];
try{
  for(const [width,height] of [[360,640],[960,540]])for(const dark of [true,false]){
    const p=await engine.newPage({offline:true,viewport:{width,height}});
    await p.setContent('<meta charset="utf-8"><style>body{margin:12px;font:18px system-ui;color:'+(dark?'white;background:#111827':'#171717;background:white')+'}#sim{height:64vh}</style><h2>Đọc bản ghi Python</h2><div id="sim"></div>');
    await p.addScriptTag({content:js});
    const result=await p.evaluate(({commands,lines,steps,dark,phase})=>{
      const host=document.querySelector('#sim');
      const term=AlgoViz.terminal(host,{commands,dark,title:'Bản ghi Python'});
      const read=()=>host.innerText||host.textContent;
      function state(t){term.setProgress(t);return {text:read(),status:host.querySelector('[data-av-status]')?.textContent||host.querySelector('svg > text:nth-last-child(2)')?.textContent,scroll:host.querySelector('[data-av-transcript]')?.scrollTop}}
      const terminal=[0,.12,.5,1,.12,1].map(state);
      const output=Array.from(host.querySelectorAll('[data-av-output]'),e=>e.textContent);
      const allCmds=Array.from(host.querySelectorAll('[data-av-command]'),e=>e.textContent);
      const old=host.innerHTML;
      const stepper=AlgoViz.codeStepper(host,{lines,steps,dark,title:'trace.py'});
      const code=Array.from(host.querySelectorAll('.av-gutter'),e=>e.nextElementSibling.textContent);
      const marked=host.querySelectorAll('.av-gutter')[1].nextElementSibling.innerHTML;
      stepper.setStep(5);const watch=read();
      const locals=Array.from(host.querySelectorAll('[data-av-variable]'),e=>[e.dataset.avVariable,e.textContent]);
      stepper.setStep(1);const past=read();stepper.setStep(5);const later=read();
      const current=host.innerHTML;
      AlgoViz.terminal(host,{commands:[]});const emptyTerminal=read();
      AlgoViz.codeStepper(host,{lines:[],steps:[]});const emptyCode=read();
      host.innerHTML=phase==='before'?old:current;
      return {terminal,output,allCmds,code,marked,watch,locals,past,later,emptyTerminal,emptyCode};
    },{commands,lines,steps,dark,phase});
    if(phase==='after'){
      assert.equal(result.terminal.at(-1).status.includes('EXIT 7'),true);
      assert.deepEqual(result.output,commands.flatMap(c=>c.output));assert.deepEqual(result.allCmds,commands.map(c=>c.cmd));
      assert.deepEqual(result.terminal[1],result.terminal[4]);assert.deepEqual(result.terminal[3],result.terminal[5]);
      assert.deepEqual(result.code,lines);assert.deepEqual(result.watch,result.later);assert(!result.marked.includes('font-style:italic'));
      for(const s of ['[0, -3, 5]','-2','None','False'])assert(result.watch.includes(s),s);
      assert(!result.emptyTerminal.includes('postgres'));assert(!result.emptyCode.includes('gradient'));
    }
    let edge;
    if(phase==='after'){
      edge=await p.evaluate(({loopLines,loopSteps})=>{
        const root=document.querySelector('#sim');
        const c=AlgoViz.codeStepper(root,{lines:loopLines,steps:loopSteps,title:'loop.py'});
        const states=loopSteps.map((st,i)=>{
          c.setStep(i);
          const current=root.querySelector('[aria-current="step"]');
          return {line:[...current.parentElement.children].indexOf(current),
            vars:Object.fromEntries([...root.querySelectorAll('[data-av-variable]')].map(el=>[el.dataset.avVariable,el.lastElementChild.textContent]))};
        });
        const long='message = "'+'một từ '.repeat(20)+'cuối dòng"';
        const sequence=Array.from({length:36},(_,i)=>'item_'+i+' = '+i).concat(long);
        const longView=AlgoViz.codeStepper(root,{lines:sequence,title:'long.py'});longView.setProgress(1);
        const code=root.querySelector('[data-av-code]'),row=root.querySelector('[aria-current="step"]');
        const final=row.lastElementChild,box=code.getBoundingClientRect(),bounds=final.getBoundingClientRect();
        const layout={intact:final.textContent===long,scrolled:code.scrollTop>0,
          inFrame:bounds.left>=box.left && bounds.right<=box.right+1 && bounds.top>=box.top-1 && bounds.bottom<=box.bottom+1,
          fitsWidth:final.scrollWidth<=final.clientWidth+1};
        longView.setProgress(0);layout.rewound=code.scrollTop<12;
        const invalid=[
          ()=>AlgoViz.codeStepper(root,{lines:['pass'],steps:[{line:1}]}),
          ()=>AlgoViz.terminal(root,{commands:[{cmd:'x',exitCode:false}]}),
          ()=>AlgoViz.terminal(root,{commands:[{}]})
        ].map(fn=>{try{fn();return false}catch{return true}});
        const t=AlgoViz.terminal(root,{commands:[{cmd:'absent',output:[]}]});t.setProgress(1);
        return {states,layout,invalid,unknown:root.querySelector('[data-av-status]').textContent};
      },{loopLines,loopSteps});
      assert.deepEqual(edge.states,loopSteps.map(st=>({line:st.line,vars:Object.fromEntries(Object.entries(st.vars).map(([k,v])=>[k,String(v)]))})));
      assert.deepEqual(edge.invalid,[true,true,true]);assert(edge.unknown.includes('Chưa ghi mã thoát'));
      assert(Object.values(edge.layout).every(Boolean),JSON.stringify(edge.layout));
    }
    report.push({width,height,dark,...result,edge});
    await p.evaluate(({commands,dark})=>{document.querySelector('h2').textContent='Kết quả lệnh Python';AlgoViz.terminal('#sim',{commands,dark,title:'Bản ghi Python'}).setProgress(1)},{commands,dark});
    await p.screenshot({path:path.join(dir,phase+'-terminal-'+width+'-'+dark+'.png')});
    await p.evaluate(({lines,steps,dark})=>{document.querySelector('h2').textContent='Theo dõi biến Python';AlgoViz.codeStepper('#sim',{lines,steps,dark,title:'trace.py'}).setStep(5)},{lines,steps,dark});
    await p.screenshot({path:path.join(dir,phase+'-code-'+width+'-'+dark+'.png')});
    await p.close();
  }
}finally{await engine.close()}
await fs.writeFile(path.join(dir,phase+'.json'),JSON.stringify(report,null,2));
