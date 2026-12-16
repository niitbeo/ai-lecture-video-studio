import {afterEach,describe,expect,it,vi} from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {callAgyCli} from './agy-cli-bridge';
import {generateStoryboardWithSettings} from './llm-storyboard-engine';
import {createStarterReelProject} from '@/core/video-dsl';

const dirs:string[]=[];
afterEach(async()=>{vi.unstubAllGlobals();await Promise.all(dirs.splice(0).map(d=>fs.rm(d,{recursive:true,force:true})));});
async function fakeCli(exitCode=0){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'audit-cli-test-'));dirs.push(dir);
 const bin=path.join(dir,'agy');
 await fs.writeFile(bin,`#!${process.execPath}\nconst fs=require('node:fs');const path=require('node:path');const args=process.argv.slice(2);const idx=args.indexOf('--add-dir');const dir=idx<0?null:args[idx+1];const files=dir?fs.readdirSync(dir):[];const images=files.map(f=>fs.readFileSync(path.join(dir,f),'utf8')).sort((a,b)=>Number(a)-Number(b));console.log(JSON.stringify({status:'SUCCESS',response:JSON.stringify({images,dir}),usage:{input_tokens:10,output_tokens:20}}));process.exit(${exitCode});`,{mode:0o700});
 return bin;
}
describe('CLI source fidelity at actual subprocess boundary',()=>{
 it('stages all 12 attachments including image 7 and image 12, then removes temporary files',async()=>{
  const binaryPath=await fakeCli();
  const result=await callAgyCli({binaryPath,systemPrompt:'fixture',userPrompt:'fixture',inlineImages:Array.from({length:12},(_,i)=>({mimeType:'image/png',base64:Buffer.from(String(i+1)).toString('base64')}))});
  const received=JSON.parse(result.text);
  expect(received.images).toEqual(Array.from({length:12},(_,i)=>String(i+1)));
  await expect(fs.access(received.dir)).rejects.toThrow();
  expect(result.inputTokens).toBe(10);
 });
 it('rejects 13 images before resolving or launching a binary',async()=>{
  await expect(callAgyCli({binaryPath:'/no-such-binary',systemPrompt:'',userPrompt:'',inlineImages:Array.from({length:13},()=>({mimeType:'image/png',base64:'AA=='}))})).rejects.toThrow('không tự bỏ ảnh');
 });
 it('rejects a failed process even if it prints a success envelope',async()=>{
  await expect(callAgyCli({binaryPath:await fakeCli(1),systemPrompt:'',userPrompt:''})).rejects.toThrow();
 });
 it('reports the Gemini transport limit before a request for 5 images',async()=>{
  const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
  await expect(generateStoryboardWithSettings({providerId:'gemini'} as any,{...createStarterReelProject(),assets:Array.from({length:5},(_,i)=>({id:String(i),name:'image.png',kind:'image' as const,mimeType:'image/png',sizeBytes:1,dataUrl:'data:image/png;base64,AA=='}))})).rejects.toThrow('tối đa 4');
  expect(fetcher).not.toHaveBeenCalled();
 });
});
