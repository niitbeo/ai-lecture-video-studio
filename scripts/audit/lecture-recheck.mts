import {scopeWarnings,mountedGridCounts,incompleteTen,gridMismatch,contradictsUncertainty} from '../../src/core/lesson-checks';
export {scopeWarnings,mountedGridCounts};
import {createHash} from 'node:crypto';

type Scene={id:string;h5Html:string;narration:string};
type Film={scenes:{frames:{overflow?:string[];labels?:{px:number;text?:string}[];grids?:number[][];art?:{labelHeight?:number;small?:boolean}}[]}[]};

// Compare the mounted labels after plugins finish drawing. Match a substantial
// shared sequence, indexed data, or the same vertices and two side lengths.
// Treat these as review candidates, not proof of identical illustrations.
function mountedSignature(labels?:{text?:string}[]){
  const lines=(labels||[]).map(x=>x.text?.trim().replace(/[’']/g,'′')||'').filter(Boolean);
  // An indexed series often lives between changing headings and annotations.
  // Require alternating consecutive indices and values, not just a shared axis.
  for(let start=0;start+11<lines.length;start++){
    if(!/^[01]$/.test(lines[start]))continue;
    const values:string[]=[];
    for(let j=start;j+1<lines.length;j+=2){
      if(lines[j]!==String(Number(lines[start])+values.length)||!/^[-+]?\d+(?:[.,]\d+)?$/.test(lines[j+1]))break;
      values.push(lines[j+1]);
    }
    if(values.length>=6 && new Set(values).size>=4)
      return 'indexed:'+JSON.stringify([lines[start],values]);
  }
  const vertices=lines.filter(x=>/^[A-Z]′?$/u.test(x));
  const lengths=lines.flatMap(x=>x.match(/\d+(?:[,.]\d+)?\s*(?:mm|cm|km|m)(?![\p{L}²³/])/gu)||[])
    .map(x=>x.replace(/\s/g,''));
  if(vertices.length===3&&new Set(vertices).size===3&&lengths.length>=2){
    // A solved right triangle may list the hypotenuse before either leg.
    const sides=[...new Set(lengths)].sort((a,b)=>parseFloat(a.replace(',','.'))-parseFloat(b.replace(',','.')));
    return 'plane:'+JSON.stringify([vertices.sort(),sides.slice(0,2)]);
  }
  // Repeated board with changed answers. Require five exact leading labels
  // including both the sequence and its descriptive captions.
  const prefix=lines.slice(0,5);
  if(new Set(prefix).size===5 && prefix.join('').length>=28 &&
    prefix.slice(0,3).every(x=>/^\d+$/.test(x)) && prefix.slice(3).every(x=>/\p{L}/u.test(x)))
    return 'board:'+JSON.stringify(prefix);
  if(new Set(lines).size>=6 && lines.join('').length>=48)return 'sequence:'+JSON.stringify(lines);
}

// Compare actual embedded diagrams across different wrapper templates. A shared
// icon or a matching viewBox is insufficient. Preserve the best narration match.
export function scenesForRecheck(beats:Scene[],views:Film[]){
  if(views.length!==2||views.some(v=>v.scenes.length!==beats.length))throw Error('Incomplete playback sample');
  const seen=new Set<string>();
  const simpleShapes=new Set<string>();
  const diagrams=new Map<string,{id:string;score:number}>();
  const issues=new Map<string,string[]>();
  const flag=(id:string,why:string)=>issues.set(id,[...new Set([...(issues.get(id)??[]),why])]);
  for(const [index,b] of beats.entries()){
    for(const warning of scopeWarnings(b.narration))flag(b.id,warning);
    for(const view of views){
      const end=view.scenes[index].frames.at(-1);
      if(gridMismatch(end?.labels,end?.grids))flag(b.id,'grid-count-mismatch');
    }
    for(const v of views)for(const {art,labels,overflow} of v.scenes[index].frames){
      if(contradictsUncertainty(b.narration,labels))flag(b.id,'uncertainty-as-false');
      if(overflow?.length)flag(b.id,'caption-overflow');
      if(art?.small)flag(b.id,'small-model');
      // A valid median for the main model can conceal a tiny secondary graph.
      if((art?.labelHeight!=null && art.labelHeight<14)||labels?.some(l=>l.px<14))flag(b.id,'small-svg-labels');
    }
    const signatures=views.map(v=>mountedSignature(v.scenes[index].frames.at(-1)?.labels));
    if(signatures[0] && signatures[0]===signatures[1]){
      if(seen.has(signatures[0]))flag(b.id,'repeated-mounted-labels');
      seen.add(signatures[0]);
    }
    const html=b.h5Html.replaceAll('\\u003c','<').replaceAll('\\u003e','>');
    // A solid renderer can be used just to draw a single face. Equal counts
    // of visible vertices and dimensions in both frames expose that reuse.
    if(signatures[0]?.startsWith('plane:')&&signatures[0]===signatures[1]&&
      views.every(v=>v.scenes[index].frames.at(-1)?.labels?.length===5)){
      const calls=html.match(/\b\w+Viz\.draw\w+\s*\(/gu);
      if(calls?.length===1){
        const key=calls[0]+'-3v-2d';
        if(simpleShapes.has(key))flag(b.id,'repeated-plugin-face');
        simpleShapes.add(key);
      }
    }
    for(const [svg] of html.matchAll(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi)){
      if(/\bque\b/iu.test(b.narration) && /bó|chục/iu.test(b.narration) && incompleteTen(svg))
        flag(b.id,'incomplete-ten');
      if(!svg.includes('<text')||svg.length<400)continue;
      const key=createHash('sha256').update(svg).digest('hex');
      const words=(svg.replace(/<[^>]*>/g,' ').toLowerCase().match(/[\p{L}\d]+/gu)??[]);
      const narration=new Set(b.narration.toLowerCase().replace(/ampe|amper|ampere/gu,'a').replace(/vôn/gu,'v').match(/[\p{L}\d]+/gu));
      const score=words.reduce((sum,word)=>sum+(narration.has(word)?(/^[0-9]+$/.test(word)?1:2):0),0);
      const prev=diagrams.get(key);
      if(prev&&prev.id!==b.id)flag(score>prev.score?prev.id:b.id,'repeated-svg');
      if(!prev||score>prev.score)diagrams.set(key,{id:b.id,score});
    }
  }
  return Object.fromEntries(issues);
}
