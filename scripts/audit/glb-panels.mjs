import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import path from 'node:path';

const phase=process.argv[2];
assert(['before','after'].includes(phase));
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/glb');
await fs.mkdir(out,{recursive:true});
const context=vm.createContext({console,TextDecoder,TextEncoder});
for(const name of ['three.min.js','three-loaders.js']){
  const reply=await fetch('http://127.0.0.1:3100/vendor/'+name);
  const script=await reply.text();assert.equal(reply.status,200);
  assert.equal(script,await fs.readFile('public/vendor/'+name,'utf8'));
  vm.runInContext(script,context);
}
const bin=Buffer.alloc(68);
const corners=[[0,0,0],[4,0,0],[0,2,0],[4,2,0]];
corners.forEach((p,i)=>p.forEach((x,k)=>bin.writeFloatLE(x,i*16+4*k)));
bin.set([0,1,3,2],64);
const doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],
  nodes:[{name:'Frame',children:[1,2],translation:[10,20,30],rotation:[0,0,Math.SQRT1_2,Math.SQRT1_2]},
    {name:'Panel A',mesh:0},{name:'Panel B',mesh:1,translation:[6,0,0]}],
  meshes:[{name:'Strip',primitives:[{attributes:{POSITION:0},mode:5}]},
    {name:'Fan',primitives:[{attributes:{POSITION:0},indices:1,mode:6}]}],
  buffers:[{byteLength:68}],bufferViews:[{buffer:0,byteLength:64,byteStride:16},{buffer:0,byteOffset:64,byteLength:4}],
  accessors:[{bufferView:0,componentType:5126,count:4,type:'VEC3',min:[0,0,0],max:[4,2,0]},
    {bufferView:1,componentType:5121,type:'SCALAR',count:4}]};
function pack(json,bytes=bin){
  const src=Buffer.from(JSON.stringify(json));
  const j=Buffer.alloc(Math.ceil(src.length/4)*4,32);src.copy(j);
  const b=Buffer.alloc(Math.ceil(bytes.length/4)*4);bytes.copy(b);
  const dst=Buffer.alloc(12+8+j.length+8+b.length);
  dst.write('glTF');dst.writeUInt32LE(2,4);dst.writeUInt32LE(dst.length,8);
  dst.writeUInt32LE(j.length,12);dst.write('JSON',16);j.copy(dst,20);
  dst.writeUInt32LE(b.length,20+j.length);dst.write('BIN\0',24+j.length);b.copy(dst,28+j.length);
  return dst;
}
function objects(file){
  const root=context.ThreeLoaders.parseGLB(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
  root.updateMatrixWorld(true);
  const results=[];
  root.traverse(m=>{
    if(!m.geometry)return;
    const pos=m.geometry.attributes.position;
    const order=m.geometry.index?Array.from(m.geometry.index.array):Array.from({length:pos.count},(_,i)=>i);
    const pts=order.map(i=>new context.THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld));
    let area=0,oriented=0;
    if(m.isMesh)for(let i=0;i+2<pts.length;i+=3){
      const t=new context.THREE.Triangle(pts[i],pts[i+1],pts[i+2]);
      area+=t.getArea();oriented+=t.getNormal(new context.THREE.Vector3()).z*t.getArea();
    }
    const round=v=>+v.toFixed(7);
    results.push({name:m.name,kind:m.type,order,first:pts.length?Array.from(pts[0].toArray(),round):undefined,area:round(area),oriented:round(oriented)});
  });
  return results;
}
const valid=pack(doc);
await fs.writeFile(path.join(out,'panels.glb'),valid);
const mutate=fn=>{const data=structuredClone(doc);fn(data);return pack(data);};
const corrupt=Buffer.from(valid);corrupt[corrupt.length-1]=7;
await fs.writeFile(path.join(out,'index-invalid.glb'),corrupt);
await fs.writeFile(path.join(out,'one-panel.glb'),mutate(d=>{d.nodes[0].children=[1];}));
await fs.writeFile(path.join(out,'skinned.glb'),mutate(d=>{d.nodes[1].skin=0;d.skins=[{joints:[0]}];}));
const wrongHeader=Buffer.from(valid);wrongHeader.writeUInt32LE(1,4);
const wrongLength=Buffer.from(valid);wrongLength.writeUInt32LE(20,8);
const bad={corrupt,wrongHeader,wrongLength,viewShort:mutate(d=>d.bufferViews[0].byteLength=12),
  missingPosition:mutate(d=>d.meshes[0].primitives[0].attributes={}),external:mutate(d=>d.buffers[0].uri='other.bin'),
  requiredExtension:mutate(d=>d.extensionsRequired=['UNSUPPORTED_fixture']),
  mismatchedWeights:mutate(d=>{d.meshes[0].primitives[0].targets=[{POSITION:0}];d.meshes[0].weights=[1,1];}),
  skin:mutate(d=>d.nodes[1].skin=0)};
const rejected={};
for(const [name,f] of Object.entries(bad)){try{objects(f);rejected[name]=false;}catch{rejected[name]=true;}}
const modes=[];
for(const mode of [0,1,2,3]){
  const file=mutate(d=>{d.scenes[0].nodes=[1];d.meshes[0].primitives[0].mode=mode;});
  modes.push(objects(file)[0]?.kind);
  if(mode===3) await fs.writeFile(path.join(out,'line.glb'),file);
}
const emptyFile=mutate(d=>{d.scenes[0]={nodes:[]};});
let empty;try{empty=objects(emptyFile).length;}catch{empty='rejected';}
const panels=objects(valid);
const morphed=objects(mutate(d=>{d.meshes[0].primitives[0].targets=[{POSITION:0}];d.meshes[0].weights=[1];}))[0].area;
const sparseBin=Buffer.alloc(84); bin.copy(sparseBin); sparseBin[68]=3; sparseBin.writeFloatLE(6,72);sparseBin.writeFloatLE(2,76);
const sparseDoc=structuredClone(doc);sparseDoc.buffers[0].byteLength=84;
sparseDoc.bufferViews.push({buffer:0,byteOffset:68,byteLength:1},{buffer:0,byteOffset:72,byteLength:12});
sparseDoc.accessors[0].sparse={count:1,indices:{bufferView:2,componentType:5121},values:{bufferView:3}};
const sparse=objects(pack(sparseDoc,sparseBin)).map(p=>p.area);
const quantizedDoc=structuredClone(doc), quantizedBin=Buffer.from(bin);
quantizedDoc.extensionsRequired=['KHR_mesh_quantization'];
quantizedDoc.extensionsUsed=['KHR_mesh_quantization'];
Object.assign(quantizedDoc.accessors[0],{componentType:5122,normalized:true,min:[-32767,0,0],max:[32767,32767,0]});
quantizedDoc.nodes[0].scale=[2,2,1];
[[-32767,0,0],[32767,0,0],[-32767,32767,0],[32767,32767,0]].forEach((p,i)=>p.forEach((v,j)=>quantizedBin.writeInt16LE(v,i*16+j*2)));
const quantized=objects(pack(quantizedDoc,quantizedBin)).map(p=>p.area);
const record={panels,modes,empty,rejected,morphed,sparse,quantized};
await fs.writeFile(path.join(out,phase+'.json'),JSON.stringify(record,null,2));
if(phase==='after'){
  assert.deepEqual(panels.map(p=>[p.area,p.oriented,p.first]),[[8,8,[10,20,30]],[8,8,[10,26,30]]]);
  assert.deepEqual(quantized,[8,8]);
  assert.equal(morphed,32);
  assert.deepEqual(sparse,[10,10]);
  assert.deepEqual(modes,['Points','LineSegments','LineLoop','Line']);
  assert(empty===0 || empty==='rejected');
  assert(Object.values(rejected).every(Boolean),JSON.stringify(rejected));
}
