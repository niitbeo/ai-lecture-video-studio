// References belong to the input, never to model-proposed excerpts.
export type Claim = {text:string; kind:'quotation'|'explanation'; offset?:number};
const clean=(s:string)=>s.normalize('NFC').replace(/\s+/gu,' ').trim();
const literalClaim=/(?:nguyên văn|câu gốc|trích nguyên văn|nguyên bản|verbatim|direct quote)(?!\p{L})/iu;

export function sourceClaims(source:string,lines:readonly string[]){
  const claims:Claim[]=[], issues:string[]=[];
  const original=clean(source);
  for(const line of lines.map(clean).filter(Boolean)){
    // Mentioning the original sentence in an instruction is not itself a
    // verbatim attribution. A standalone caption or attributed quote is.
    const marker=literalClaim.exec(line);
    const tail=marker?line.slice(marker.index+marker[0].length):'';
    if(!marker||(!/[“"«]/u.test(line)&&!/^(\s*[:)·—–-]|\s+là(?!\p{L}))/iu.test(tail)&&
       !/^(?:câu gốc|nguyên văn|trích nguyên văn|nguyên bản|verbatim|direct quote)$/iu.test(line))){
      claims.push({text:line,kind:'explanation'});
      continue;
    }
    const quoted=Array.from(line.matchAll(/[“"«]([^”"»]+)[”"»]/gu),m=>clean(m[1]));
    if(!quoted.length){
      const suffix=line.split(literalClaim).at(-1)?.replace(/^[):\s·—–-]+/u,'').trim();
      if(suffix&&line.match(/(?:nguyên văn|câu gốc)\s*:/iu))quoted.push(suffix);
    }
    if(!quoted.length||quoted.some(q=>!q||!original.includes(q)))
      issues.push('Không xác nhận được trích dẫn nguyên văn trong nguồn. Dùng diễn giải có ghi nguồn hoặc dẫn đúng đoạn.');
    for(const q of quoted)claims.push({text:q,kind:'quotation',offset:original.includes(q)?original.indexOf(q):undefined});
  }
  return {claims,issues:[...new Set(issues)]};
}

// H5 may fragment one quote across several SVG elements.
export function quotationIssues(source:string,visible:string){
  if(!literalClaim.test(visible))return [];
  const normal=visible.replace(/&(?:quot|#34|#x22);/giu,'"').replace(/&nbsp;/gi,' ');
  return sourceClaims(source,[normal]).issues;
}
