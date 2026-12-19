import type {H5Edits} from './h5-frame-bridge';

function textSegments(html:string) {
  // Preserve byte offsets; ignore raw-text elements and markup, including quoted attributes.
  const skip=/<!--[\s\S]*?(?:-->|$)|<(script|style|svg|code|pre|textarea|noscript|math)\b(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1\s*>|<\/?[A-Za-z!](?:[^>"']|"[^"]*"|'[^']*')*>/gi;
  const parts:{start:number;text:string}[]=[];
  let pos=0;
  for(const match of html.matchAll(skip)){
    if(match.index!>pos)parts.push({start:pos,text:html.slice(pos,match.index)});
    pos=match.index!+match[0].length;
  }
  if(pos<html.length)parts.push({start:pos,text:html.slice(pos)});
  return parts;
}

/** Match the delimiters accepted by MathViz.autoRenderInlineMath in visible HTML text. */
function* delimitedSpans(html:string) {
  if (!/[$]|\\[[(]/.test(html)) return;
  for (const {start,text} of textSegments(html)) {
    const opening = /\\[\[(]|\$\$?/g;
    const escaped = (at:number) => {
      let count=0;
      while(at>0 && text[--at]==='\\') count++;
      return count%2===1;
    };
    let match: RegExpExecArray|null;
    while ((match=opening.exec(text))) {
      if (escaped(match.index)) continue;
      const left=match[0], begin=opening.lastIndex;
      const right=left==='\\('? '\\)' : left==='\\['?'\\]':left;
      if(left==='$' && /\s/.test(text.charAt(begin)))continue;
      let end=text.indexOf(right,begin);
      while(end>=0 && escaped(end))end=text.indexOf(right,end+right.length);
      if(end<0)continue;
      const tex=text.slice(begin,end);
      if(!tex.trim())continue;
      if(left==='$' && (/\s$|[\r\n]/.test(tex)||text.charAt(end+1)==='$'||
        (/^\d/.test(tex) && (/\s\p{L}{2,}/u.test(tex.replace(/\\(?:text|mathrm|operatorname)\s*\{[^{}]*\}/g,''))||/\d/.test(text.charAt(end+1))))))continue;
      yield {tex,start:start+match.index,end:start+end+right.length};
      opening.lastIndex=end+right.length;
    }
  }
}

export function* h5DelimitedFormulas(html:string) {
  for(const span of delimitedSpans(html)) yield span.tex;
}

export function hasH5DelimitedMath(html:string) {
  return !h5DelimitedFormulas(html).next().done;
}

export function stripOuterLatexDelimiters(raw:string) {
  const s=raw.trim();
  for(const [left,right] of [['$$','$$'],['$','$'],['\\[','\\]'],['\\(','\\)']]){
    if(s.startsWith(left)&&s.endsWith(right)&&s.length>left.length+right.length)return s.slice(left.length,-right.length).trim();
  }
  return s;
}

type Edit = H5Edits['latexEdits'][number];
interface Patch {start:number;end:number;value:string}
const escapeRe=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const escapeText=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const jsLiteral=(s:string)=>JSON.stringify(s).replace(/</g,'\\u003c');

function locateFormula(html:string,edit:Edit):Patch|undefined {
  const orig=stripOuterLatexDelimiters(edit.origTex),next=stripOuterLatexDelimiters(edit.nextTex);
  if(!orig||!next||orig===next)return;
  if(edit.inline){
    const {left,index,count}=edit.inline;
    if(!['$','$$','\\(','\\['].includes(left))return;
    const right=left==='\\('? '\\)' : left==='\\['?'\\]':left;
    const candidates:Patch[]=[];
    for(const {start,text} of textSegments(html)){
      const raw=edit.origTex;
      const forms=new Set([raw,escapeText(raw),raw.replace(/&/g,'&amp;').replace(/</g,'&lt;')]);
      for(const form of forms){
        const token=left+form+right;
        for(let i=text.indexOf(token); i>=0;i=text.indexOf(token,i+token.length)){
          let slashes=0;while(text[i-1-slashes]==='\\')slashes++;
          if(slashes%2 || (left==='$' && (text[i-1]==='$'||text[i+token.length]==='$')))continue;
          candidates.push({start:start+i+left.length,end:start+i+left.length+form.length,value:escapeText(next)});
        }
      }
    }
    if(candidates.length!==count||!Number.isInteger(index))return;
    return candidates.sort((a,b)=>a.start-b.start)[index];
  }

  const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)];
  const double=JSON.stringify(orig),single="'"+orig.replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"'";
  const literals=[double,single];
  if(!orig.includes('`') && !orig.includes('${'))literals.push('String.raw`'+orig+'`');
  if(edit.targetId && /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(orig))literals.push(orig);
  const candidates:Patch[]=[];
  if(edit.targetId) for(const script of scripts){
    const body=script[1],start=script.index!+script[0].indexOf('>')+1;
    const rx=new RegExp('\\b(?:MathViz\\s*\\.\\s*)?renderTex\\s*\\(\\s*(["\'\x60])#'+escapeRe(edit.targetId)+'\\1\\s*,\\s*('+literals.map(escapeRe).join('|')+')(?=\\s*[,\\)])','g');
    for(const m of body.matchAll(rx)){
      const end=start+m.index!+m[0].length;
      candidates.push({start:end-m[2].length,end,value:jsLiteral(next)});
    }
  }
  if(candidates.length)return candidates.length===1?candidates[0]:undefined;
  // Preserve authored data-tex attributes without rewriting unrelated prose or another element's id.
  for(const match of html.matchAll(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script\s*>|<[a-z][\w:-]*\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)){
    const tag=match[0];
    if(/^<(?:script\b|!)/i.test(tag))continue;
    if(edit.targetId && !new RegExp('\\sid\\s*=\\s*(["\'])'+escapeRe(edit.targetId)+'\\1').test(tag))continue;
    for(const attr of tag.matchAll(/\sdata-(?:alv-latex|tex)\s*=\s*(["'])([\s\S]*?)\1/gi)){
      const value=attr[2];
      if(value!==orig && value!==escapeText(orig))continue;
      const end=match.index!+attr.index!+attr[0].length-1;
      candidates.push({start:end-value.length,end,value:escapeText(next).replace(/"/g,'&quot;').replace(/'/g,'&#39;')});
    }
  }
  if(candidates.length)return candidates.length===1?candidates[0]:undefined;
  // Authored formulas may be held in a quoted constant. Only rewrite an entire, unique literal.
  for(const script of scripts){
    const body=script[1],start=script.index!+script[0].indexOf('>')+1;
    for(const literal of literals.filter(s=>s===double||s===single||s.startsWith('String.raw'))){
      for(let i=body.indexOf(literal);i>=0;i=body.indexOf(literal,i+literal.length))
        candidates.push({start:start+i,end:start+i+literal.length,value:jsLiteral(next)});
    }
  }
  return candidates.length===1?candidates[0]:undefined;
}

/** Resolve every edit on the same snapshot; replacing one repeated formula cannot renumber the others. */
export function applyH5FormulaEdits(html:string, edits:Edit[]){
  const patches=edits.map(edit=>locateFormula(html,edit)).filter((v):v is Patch=>!!v).sort((a,b)=>b.start-a.start);
  let boundary=html.length,applied=0;
  for(const patch of patches){
    if(patch.end>boundary)continue;
    html=html.slice(0,patch.start)+patch.value+html.slice(patch.end);
    boundary=patch.start;applied++;
  }
  return {html,applied};
}

export function replaceLatexInH5Html(html:string,origTex:string,nextTex:string,targetId?:string) {
  const result=applyH5FormulaEdits(html,[{origTex,nextTex,targetId}]);
  return {html:result.html,replaced:result.applied===1};
}

/** A short, cited worked example can be recovered without inventing intermediate steps. */
export function sourceFormulaScene(title:string, excerpt:string, narration?:string):string|undefined {
  const originalLines=excerpt.trim().split(/\r?\n/).map(line=>line.trim()).filter(line=>line && line!==title);
  // The full narration is already heard and captioned; avoid printing its exact duplicate.
  const otherLines=originalLines.filter(line=>line!==narration?.trim());
  const lines=otherLines.some(line=>hasH5DelimitedMath(line)) ? otherLines : originalLines;
  if(!lines.length || lines.length>6 || lines.join(' ').length>540)return;
  const calls:string[]=[];
  const body=lines.map(line=>{
    let pos=0,markup='';
    for(const {start,end,tex} of delimitedSpans(line)){
      const id='equation-'+calls.length;
      calls.push('MathViz.renderTex("#'+id+'",'+jsLiteral(tex)+');');
      markup+=escapeText(line.slice(pos,start))+'<span id="'+id+'"></span>';
      pos=end;
    }
    return '<p>'+markup+escapeText(line.slice(pos))+'</p>';
  }).join('');
  if(!calls.length || calls.length>7)return;
  return '<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>'+
    '.h5-stage{display:flex;flex-direction:column}.h5-stage p{margin:0;line-height:1.45;font-size:clamp(18px,2.6vw,26px)}'+
    '.h5-stage p[data-focus]{color:var(--h5-accent,currentColor);text-decoration:underline;text-underline-offset:.2em}'+
    '</style></head><body><main class="h5-stage"><h1>'+escapeText(title)+'</h1>'+body+'</main><script>'+
    calls.join('\n')+'\nconst steps=document.querySelectorAll("main > p");window.__seek=function(p){const i=Math.min(steps.length-1,Math.floor(p*steps.length));steps.forEach((step,j)=>step.toggleAttribute("data-focus",i===j));};window.__seek(0);</script></body></html>';
}
