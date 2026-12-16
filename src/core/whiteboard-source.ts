export interface WhiteboardReference {
  labels: string[];
  edges: Array<[string,string]>;
  kind: 'flow' | 'concept';
}

export const WHITEBOARD_CALL = /\bWhiteboardViz\s*\.\s*(board|sketchFlow|conceptPin)\s*\(/;

function reference(text:string, kind:WhiteboardReference['kind']):WhiteboardReference|undefined {
  const matches=(pattern:RegExp)=>Array.from(text.matchAll(pattern),m=>m[1].trim().replace(/[.;]$/u,'').trim());
  if(kind==='concept') {
    const centers=matches(/^\s*(?:Chủ đề|Khái niệm trung tâm)\s*:\s*(.+)$/gimu);
    const branches=matches(/^\s*(?:Các nhánh|Nhánh)\s*:\s*(.+)$/gimu);
    if(centers.length!==1 || branches.length!==1)return;
    const leaves=branches[0].split('|').map(s=>s.trim());
    const labels=[centers[0],...leaves];
    if(leaves.some(s=>!s) || new Set(labels).size!==labels.length)return;
    return {kind,labels,edges:leaves.map(s=>[centers[0],s])};
  }
  const chains=matches(/^\s*(?:Quy trình|Trình tự|Chu trình|Luồng)\s*:\s*(.+(?:→|->).+)$/gimu);
  if(chains.length!==1)return;
  const sequence=chains[0].split(/→|->/).map(s=>s.trim());
  const labels=sequence[0]===sequence.at(-1)?sequence.slice(0,-1):sequence;
  if(labels.some(s=>!s) || new Set(labels).size!==labels.length)return;
  const edges:Array<[string,string]>=sequence.slice(1).map((label,i)=>[sequence[i],label]);
  if(/^\s*Chu trình\s*:[^\n]+(?:→|->)/imu.test(text) && sequence.at(-1)!==sequence[0])
    edges.push([sequence.at(-1)!,sequence[0]]);
  return {kind,labels,edges};
}

export function citedWhiteboard(html:string, excerpt?:string, page?:string) {
  const method=WHITEBOARD_CALL.exec(html)?.[1];
  if (!method) return;
  const kind=method==='conceptPin'?'concept':'flow';
  if(excerpt && (!page || page.includes(excerpt))) {
    const scoped=reference(excerpt,kind);
    if(scoped)return scoped;
  }
  return page ? reference(page,kind) : undefined;
}

/** A diagram request and an unambiguous source relation are both required. */
export function requestedWhiteboard(instruction:string, excerpt?:string):string|undefined {
  if (!excerpt || /(?:tránh|không\s+(?:(?:dùng|vẽ|sử dụng)\s+)?)(?:sơ đồ\s+)?(?:bảng trắng|WhiteboardViz)/iu.test(instruction) || !/bảng trắng|WhiteboardViz/iu.test(instruction)) return;
  const flow = reference(excerpt,'flow');
  const concept = reference(excerpt,'concept');
  if (flow && !concept && flow.labels.length <= 6) return 'WhiteboardViz.sketchFlow';
  if (concept && !flow && concept.labels.length <= 5) return 'WhiteboardViz.conceptPin';
}

export function sourceWhiteboardScene(engine:string,title:string,excerpt:string):string|undefined {
  if (engine !== 'WhiteboardViz.sketchFlow' && engine !== 'WhiteboardViz.conceptPin') return;
  const graph = reference(excerpt,engine.endsWith('.conceptPin') ? 'concept' : 'flow');
  if (!graph || graph.labels.length > (graph.kind==='concept' ? 5 : 6)) return;
  const [center,...branches] = graph.labels;
  const options = graph.kind==='concept' ? {centerLabel:center,branches} :
    {steps:graph.labels,cyclic:graph.edges.at(-1)?.[1]===center};
  const heading=title.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const config=JSON.stringify(options).replaceAll('<','\\u003c');
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>
    .h5-stage{height:100vh;box-sizing:border-box;display:flex;flex-direction:column;padding:3vh 4vw 15vh;gap:2vh}
    h1{font-size:clamp(20px,4vw,38px);margin:0}#diagram{width:100%;flex:1;min-height:0}
    </style></head><body><main class="h5-stage"><h1>${heading}</h1><div id="diagram"></div></main>
    <script>const board=${engine}('#diagram',${config});window.__seek=p=>board.setProgress(p);window.__seek(0);</script></body></html>`;
}
