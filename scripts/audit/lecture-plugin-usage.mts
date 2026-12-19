/**
 * Summarize one JSON capture from lecture-camera.mts per exported lesson.
 * node --import tsx scripts/audit/lecture-plugin-usage.mts /path/to/*-tested.json
 * Reject stale captures, duplicated files, missing orientations and page errors.
 */
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {VENDOR_REGISTRY} from '../../src/core/vendor-registry';

type Frame = {title:string; calls:Record<string,number>; rewind:boolean};
type Probe = {scenes:Frame[];errors:string[]};
const unique=(xs:string[])=>[...new Set(xs)].sort();
const names=(xs:string[])=>unique(xs.map(x=>x.replace(/^environment\//,'').split('.')[0]));
const support = new Set(['TechIcons','DomainIcons','SceneAssets','MotionKit','SimMotion','ThreeLoaders']);
function contentCalls(calls:Record<string,number>){
  return names(Object.keys(calls).filter(key=>!key.startsWith('environment/') &&
    !support.has(key.split('.')[0]) &&
    !/\.(?:has|list|search|clear|compute\w*|solve\w*|fitCamera3D|wcagRatio|hexToRgb|rgbToCmyk)$/.test(key)));
}
const seen=new Set<string>();
const lessons=[];
assert(process.argv.length>2,'Supply lecture-camera JSON captures');
for (const input of process.argv.slice(2)) {
  const {file,hash,wide,vertical}:{file:string;hash:string;wide:Probe;vertical:Probe} =
    JSON.parse(await readFile(input,'utf8'));
  const html=await readFile(file);
  assert.equal(createHash('sha256').update(html).digest('hex'),hash,'Stale probe for '+file);
  assert(!seen.has(hash),'Duplicate export '+file);
  seen.add(hash);
  const bundle=html.toString('utf8').match(/var BUNDLE_GZ = "([a-zA-Z0-9+/=]+)"/)?.[1];
  assert(bundle,'Missing LMS bundle '+file);
  const {vendors}=JSON.parse(gunzipSync(Buffer.from(bundle,'base64')).toString('utf8'));
  const shipped=VENDOR_REGISTRY.filter(v=>v.jsFiles.every(f=>vendors[f])).map(v=>v.globalName);
  assert.deepEqual([...wide.errors,...vertical.errors],[],file);
  assert(wide.scenes.length>0 && wide.scenes.length===vertical.scenes.length,file);
  const scenes=wide.scenes.map((w,i)=>{
    const v=vertical.scenes[i];
    assert.equal(w.title,v.title,'Different scene order '+file);
    const methods=unique([...Object.keys(w.calls),...Object.keys(v.calls)]);
    const used=names(methods);
    assert(used.every(name=>shipped.includes(name)),'Observed unbundled method in '+file);
    // A clock hook, background asset or lookup alone does not establish
    // that a visual model was drawn by the library.
    const foreground=names(methods.filter(x=>!x.startsWith('environment/') &&
      !/^(?:MotionKit\.sync|\w+\.(?:has|list|search))$/.test(x)));
    const horizontal=contentCalls(w.calls), portrait=contentCalls(v.calls);
    const content=unique([...horizontal,...portrait]);
    const both=horizontal.filter(name=>portrait.includes(name));
    return {position:i+1,title:w.title,used,foreground,content,both,methods,wide:w.calls,vertical:v.calls,rewind:w.rewind&&v.rewind};
  });
  lessons.push({file,hash,shipped,used:unique(scenes.flatMap(s=>s.used)),
    foreground:unique(scenes.flatMap(s=>s.foreground)),scenes});
}
const scenes=lessons.flatMap(l=>l.scenes);
const summary={lessons:lessons.length,scenes:scenes.length,
  content:unique(scenes.flatMap(s=>s.content)),contentScenes:scenes.filter(s=>s.content.length).length,
  bothOrientations:scenes.filter(s=>s.both.length).length,
  registered:VENDOR_REGISTRY.map(v=>v.globalName),shipped:unique(lessons.flatMap(l=>l.shipped)),
  used:unique(lessons.flatMap(l=>l.used)),foreground:unique(lessons.flatMap(l=>l.foreground))};
console.log(JSON.stringify({summary,lessons},null,2));
