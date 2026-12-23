// Independent, read-only check on rendered screenshots. A canvas chart and
// an SVG may use the same bar model without sharing DOM or source tokens.
import sharp from 'sharp';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.argv[2];
if(!dir)throw Error('Chỉ định thư mục ảnh và báo cáo kiểm tra.');
async function columns(frame){
  const {data,info:{width:w,height:h}}=await sharp(join(dir,'frames',frame.image))
    .removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
  const runs=[];
  for(let y=Math.ceil(.12*h);y<.87*h;y++){
    for(let x=0;x<w;){
      // Sample inside the run, away from the antialiased JPEG edge.
      const start=x,idx=(y*w+Math.min(w-1,x+2))*3;
      const r=data[idx],g=data[idx+1],b=data[idx+2];
      x++;
      if(Math.max(r,g,b)-Math.min(r,g,b)<65)continue;
      x=Math.min(w,x+2);
      while(x<w){
        const j=(y*w+x)*3;
        if(Math.max(Math.abs(r-data[j]),Math.abs(g-data[j+1]),Math.abs(b-data[j+2]))>22)break;
        x++;
      }
      const width=x-start;
      if(width<w*.025||width>w*.23)continue;
      const jitter=Math.max(4,.05*width);
      const last=runs.find(v=>v.end<y&&v.end>=y-3&&Math.abs(v.x-start)<=jitter&&
        Math.abs(v.width-width)<=jitter&&Math.abs(v.r-r)+Math.abs(v.g-g)+Math.abs(v.b-b)<90);
      if(last)last.end=y;
      else runs.push({x:start,top:y,end:y,width,r,g,b});
    }
  }
  return runs.map(v=>({...v,height:v.end-v.top+1})).filter(v=>v.height>Math.max(.035*h,v.width*.45));
}
function aligned(bars,w,h){
  const out=[];
  for(const a of bars){
    const group=bars.filter(b=>Math.abs(a.width-b.width)<=Math.max(6,.14*a.width)&&Math.abs(a.end-b.end)<.015*h).sort((u,v)=>u.x-v.x);
    if(group.length<2||a!==group[0]||group.at(-1).x-a.x<.12*w)continue;
    const max=Math.max(...group.map(b=>b.height));
    if(max<.09*h||Math.min(...group.map(b=>b.height))>.91*max)continue;
    out.push({group,relative:group.map(b=>+(b.height/max).toFixed(3))});
  }
  return out;
}
const pairs=[],measured=[];
for(const file of readdirSync(dir).filter(s=>/^\d\d-audit\.json$/.test(s)).sort()){
  const rows=JSON.parse(readFileSync(join(dir,file),'utf8')).rows;
  for(const ratio of ['16:9','9:16']){
    const [w,h]=ratio==='16:9'?[960,540]:[540,960];
    const prior=[];
    for(const r of rows){
      const frame=r.views?.find(v=>v.ratio===ratio)?.frames[2];
      if(!frame)continue;
      const bars=aligned(await columns(frame),w,h);
      const current={key:file.slice(0,2),scene:r.scene,ratio,image:frame.image,bars};
      measured.push(current);
      for(const p of prior){
        if(p.bars.some(a=>bars.some(b=>a.relative.length===b.relative.length&&
          a.relative.every((n,i)=>Math.abs(n-b.relative[i])<.06)))){
          pairs.push({key:current.key,ratio,scenes:[p.scene,r.scene],images:[p.image,current.image]});
        }
      }
      prior.push(current);
    }
  }
}
writeFileSync(join(dir,'bar-pairs.json'),JSON.stringify({measured,pairs},null,2));
console.log(measured.length,'views',pairs);

