import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';

const phase=process.argv[2];
assert(['before','after'].includes(phase));
const out=path.resolve('docs/full-audit-2026-12-11/subject-plugins-2026-12-12/stl');
await fs.mkdir(out,{recursive:true});
const context=vm.createContext({console,TextEncoder,TextDecoder,fetch});
for(const name of ['three.min.js','three-loaders.js']){
  const res=await fetch('http://127.0.0.1:3100/vendor/'+name);
  assert.equal(res.status,200);
  const js=await res.text();
  assert.equal(js,await fs.readFile('public/vendor/'+name,'utf8'));
  vm.runInContext(js,context);
}
const vertices=[[0,0,0],[2,0,0],[2,3,0],[0,3,0],[0,0,4],[2,0,4],[2,3,4],[0,3,4]];
const faces=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[3,7,6],[3,6,2],[0,4,7],[0,7,3],[1,2,6],[1,6,5]];
function ascii(faces){
  return 'solid box\n'+faces.map(face=>' facet normal 0 0 0\n  outer loop\n'+face.map(i=>'   vertex '+vertices[i].join(' ')).join('\n')+'\n  endloop\n endfacet').join('\n')+'\nendsolid box\n';
}
const binary=new ArrayBuffer(84+50*faces.length);
new Uint8Array(binary).set(new TextEncoder().encode('solid binary box'));
const dv=new DataView(binary);dv.setUint32(80,faces.length,true);
faces.forEach((f,i)=>f.forEach((idx,v)=>vertices[idx].forEach((n,k)=>dv.setFloat32(84+50*i+12+12*v+k*4,n,true))));
const plain=ascii(faces), open=ascii(faces.slice(1));
const broken=plain.replace('vertex 0 0 0','vertex ERR 0 0');
const encode=t=>new TextEncoder().encode(t).buffer;
const binaryNaN=binary.slice(0);new DataView(binaryNaN).setFloat32(96,NaN,true);
const malformed={
  'missing-vertex':encode(plain.replace('   vertex 0 0 0\n','')),
  'invalid-number':encode(broken),'invalid-suffix':encode(plain.replace('vertex 2','vertex 2abc')),
  'missing-endfacet':encode(plain.replace(' endfacet\n','')),
  'unclosed-solid':encode(plain.replace('endsolid box','')),
  'empty':encode('solid empty\nendsolid empty\n'),
  'binary-truncated':binary.slice(0,-1),'binary-nonfinite':binaryNaN
};
await fs.writeFile(path.join(out,'box-ascii.stl'),plain);
await fs.writeFile(path.join(out,'box-binary.stl'),new Uint8Array(binary));
await fs.writeFile(path.join(out,'box-open.stl'),open);
await fs.writeFile(path.join(out,'box-corrupt.stl'),broken);
function inspect(buffer,requireClosed=false){
  const geo=context.ThreeLoaders.parseSTL(buffer,{requireClosed}).children[0].geometry;
  const pos=geo.attributes.position;
  let area=0,volume=0;
  for(let i=0;i<pos.count;i+=3){
    const [a,b,c]=[0,1,2].map(k=>new context.THREE.Vector3().fromBufferAttribute(pos,i+k));
    area+=new context.THREE.Triangle(a,b,c).getArea();
    volume+=a.dot(new context.THREE.Vector3().crossVectors(b,c))/6;
  }
  return {area,volume,triangles:pos.count/3};
}
function rejected(buffer,required){
  try{inspect(buffer,required);return false;}catch{return true;}
}
const data={ascii:inspect(encode(plain),true),binary:inspect(binary,true),openSurface:inspect(encode(open)),
  openRejectedAsClosed:rejected(encode(open),true),
  reversedFacetRejected:rejected(encode(ascii([faces[0].toReversed(),...faces.slice(1)])),true),
  invalid:Object.fromEntries(Object.entries(malformed).map(([k,v])=>[k,rejected(v,false)]))};
if(phase==='after'){
  function measurements(t){
    const geo=context.ThreeLoaders.parseSTL(encode(t),{requireClosed:true}).children[0].geometry;
    return geo.closedStlVolume;
  }
  const far=plain.replace(/vertex (\d+) (\d+) (\d+)/g,(_,x,y,z)=>
    ['vertex',Number(x)+100000,Number(y)-50000,Number(z)+25000].join(' '));
  const tiny=plain.replace(/vertex (\d+) (\d+) (\d+)/g,(_,x,y,z)=>
    ['vertex',Number(x)/64,Number(y)/64,Number(z)/64].join(' '));
  const overflow=plain.replace('vertex 0 0 0','vertex 1e100 0 0');
  data.boundaries={translated:measurements(far),scaled:measurements(tiny),
    duplicateFacetRejected:rejected(encode(ascii(faces.concat([faces[0]]))),true),
    overflowRejected:rejected(encode(overflow),false)};
  assert.deepEqual(data.boundaries,{translated:24,scaled:24/64**3,duplicateFacetRejected:true,overflowRejected:true});
}
await fs.writeFile(path.join(out,phase+'.json'),JSON.stringify(data,null,2)+'\n');
if(phase==='after'){
  for(const m of [data.ascii,data.binary]) assert.deepEqual(m,{area:52,volume:24,triangles:12});
  assert.equal(data.openSurface.triangles,11);
  assert(data.openRejectedAsClosed && data.reversedFacetRejected);
  assert(Object.values(data.invalid).every(Boolean));
}
