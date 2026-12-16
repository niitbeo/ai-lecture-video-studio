export const RELATION_CALL = /\bMetaphorViz\s*\.\s*(entityFlow|flowGraph)\s*\(/;
export const RELATION_TOPIC = /sơ đồ (?:luồng )?thực thể|luồng giữa các (?:thực thể|chủ thể)/iu;
export type RelationSource = {
  nodes: string[];
  edges: {from:string;to:string;label:string}[];
} | {invalid:true};

/** A named object list includes isolated nodes. Every table row represents one directed link. */
export function relationSource(source?:string):RelationSource|undefined {
  if (!source) return;
  const lines = source.split(/\r?\n/u);
  const nodesLine = lines.filter(l=>/^\s*(?:Các thực thể|Thực thể)\s*:/iu.test(l));
  const parts = (l:string)=>l.trim().replace(/^\||\|$/g,'').split('|').map(s=>s.trim());
  const headers = lines.flatMap((l,i)=>/^Từ\|Đến\|Quan hệ$/iu.test(parts(l).join('|'))?[i]:[]);
  const empty = lines.some(l=>/^\s*Liên kết\s*:\s*không có\.?\s*$/iu.test(l));
  if (!nodesLine.length || (!empty && !headers.length)) return;
  const invalid = {invalid:true} as const;
  if (nodesLine.length!==1 || headers.length!==(empty?0:1)) return invalid;
  const nodes = nodesLine[0].slice(nodesLine[0].indexOf(':')+1).split('|').map(n=>n.trim());
  if (nodes.some(n=>!n) || new Set(nodes).size!==nodes.length) return invalid;
  const edges:{from:string;to:string;label:string}[]=[];
  if (!empty) {
    for (const line of lines.slice(headers[0]+1)) {
      if (!line.includes('|')) break;
      const row=parts(line);
      if (!edges.length && row.length===3 && row.every(c=>/^:?-+:?$/.test(c))) continue;
      const [from,to,label]=row;
      if (row.length!==3 || !nodes.includes(from) || !nodes.includes(to)) return invalid;
      edges.push({from,to,label});
    }
    if (!edges.length) return invalid;
  }
  return {nodes,edges};
}
export function citedRelations(excerpt?:string,page?:string) {
  if (excerpt && (!page || page.includes(excerpt))) {
    const scoped=relationSource(excerpt);
    if (scoped) return scoped;
  }
  return relationSource(page);
}
export function relationEngine(ref?:RelationSource) {
  if (!ref || 'invalid' in ref || ref.nodes.length>6) return;
  return ref.nodes.length<=4?'MetaphorViz.entityFlow':'MetaphorViz.flowGraph';
}
export function relationOptions(ref?:RelationSource) {
  if (!ref || 'invalid' in ref) return;
  return {nodes:ref.nodes.map(label=>({id:label,label})),edges:ref.edges};
}
export function sourceRelationScene(engine:string, title:string, ref?:RelationSource) {
  if (!ref || 'invalid' in ref || !['MetaphorViz.entityFlow','MetaphorViz.flowGraph'].includes(engine)) return;
  const options=JSON.stringify(relationOptions(ref)).replaceAll('<','\\u003c');
  const heading=title.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>
    body{margin:0}.h5-stage{height:100vh;box-sizing:border-box;padding:3vh 4vw 15vh;display:flex;flex-direction:column;gap:2vh}
    h1{margin:0;font-size:clamp(20px,4vw,38px)}#diagram{display:grid;place-items:center;width:100%;flex:1;min-height:0}
    </style></head><body data-stage-mode="fixed"><main class="h5-stage"><h1>${heading}</h1><div id="diagram"></div></main>
    <script>const graph=${engine}('#diagram',${options});window.__seek=p=>graph.setProgress(p);window.__seek(0);</script></body></html>`;
}
