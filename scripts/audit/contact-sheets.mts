import fs from 'node:fs/promises';import sharp from 'sharp';import path from 'node:path';
const base='docs/full-audit-2026-12-11';
for(const kind of ['builtins','plugins']){
 const dir=path.join(base,kind);const names=(await fs.readdir(dir)).filter(f=>kind==='builtins'?f.endsWith('.png'):f.endsWith('-16x9-light.png'));let n=0;
 for(let start=0;start<names.length;start+=16){const files=names.slice(start,start+16);const composites=[];for(let i=0;i<files.length;i++){const thumb=await sharp(path.join(dir,files[i])).resize(320,240,{fit:'contain',background:'#e7e7e7'}).png().toBuffer();const label=Buffer.from(`<svg width="320" height="24"><rect width="320" height="24" fill="white"/><text x="4" y="16" font-size="11">${files[i].replace('.png','')}</text></svg>`);composites.push({input:thumb,left:(i%4)*320,top:Math.floor(i/4)*264},{input:label,left:(i%4)*320,top:Math.floor(i/4)*264+240});}await sharp({create:{width:1280,height:Math.ceil(files.length/4)*264,channels:3,background:'white'}}).composite(composites).jpeg({quality:90}).toFile(path.join(dir,`contact-${n++}.jpg`));}
}
