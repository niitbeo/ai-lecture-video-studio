/** A scene-local exercise with explicit vertex and edge lists. */
export interface SourceGraph {
  algorithm:'bfs'|'dfs'|'dijkstra';
  start:string;
  directed:boolean;
  nodes:string[];
  edges:[string,string,number?][];
  order?:string[];
  distances?:Record<string,number|null>;
  issue?:string;
}
export function graphSource(text:string|undefined, scene:string):SourceGraph|undefined {
  const source=text?.normalize('NFC') || '';
  const names=(s:string)=>new Set(Array.from(s.matchAll(/\b(bfs|dfs|dijkstra)\b/gi),m=>m[1].toLowerCase()));
  const selected=names(scene);
  if(selected.size!==1)return;
  const nodeLines=Array.from(source.matchAll(/^\s*(?:Tập đỉnh|Các đỉnh|Đỉnh)\s*:\s*(.+)$/gimu));
  const edgeLines=Array.from(source.matchAll(/^\s*(?:Danh sách cạnh|Các cạnh|Cạnh)\s*:\s*(.+)$/gimu));
  if(nodeLines.length!==1 || edgeLines.length!==1)return;
  const start=source.match(/(?:xuất phát|bắt đầu)\s*(?:từ|tại|:)?\s*(?:đỉnh\s+)?([\p{L}\d_-]+)/iu)?.[1];
  const orientation=source.match(/đồ thị\s+(có|vô)\s+hướng/iu);
  if(!start||!orientation)return;
  const nodes=nodeLines[0][1].replace(/[.\s]+$/,'').split(/[,;]/).map(n=>n.trim());
  if(!nodes.every(n=>/^[\p{L}\d_-]+$/u.test(n)))return;
  const edges:SourceGraph['edges']=[];
  const tuples=/\(\s*([\p{L}\d_-]+)\s*,\s*([\p{L}\d_-]+)\s*(?:,\s*([-+]?\d+(?:\.\d+)?)\s*)?\)/gu;
  const input=edgeLines[0][1];
  if(input.replace(tuples,'').replace(/[\s.,;]/g,'')!=='')return;
  for(const m of input.matchAll(tuples)) edges.push(m[3]===undefined?[m[1],m[2]]:[m[1],m[2],Number(m[3])]);
  const algorithm=Array.from(selected)[0] as SourceGraph['algorithm'];
  const graph:SourceGraph={algorithm,start,directed:orientation[1].toLowerCase()==='có',nodes,edges};
  if(!nodes.includes(start)||new Set(nodes).size!==nodes.length||edges.some(([a,b])=>!nodes.includes(a)||!nodes.includes(b)))graph.issue='Dữ liệu đỉnh và cạnh của nguồn mâu thuẫn.';
  if(names(source).size===1 && !names(source).has(algorithm))graph.issue='Thuật toán của cảnh mâu thuẫn với học liệu.';
  if(graph.issue)return graph;
  if(algorithm!=='dijkstra'){
    const seen=new Set<string>();
    const order:string[]=[];
    const neighbors=(id:string)=>edges.flatMap(([a,b])=>a===id?[b]:!graph.directed && b===id?[a]:[]);
    // Source edge order defines the tie break. Use a FIFO queue or recursive preorder.
    if(algorithm==='bfs'){
      let layer=[start];seen.add(start);
      while(layer.length){
        order.push(...layer);
        layer=layer.flatMap(id=>neighbors(id).filter(n=>{
          if(seen.has(n))return false;
          seen.add(n);return true;
        }));
      }
    }else{
      // Iterator frames preserve recursive DFS order without using the JS call stack.
      const frames=[neighbors(start)[Symbol.iterator]()];seen.add(start);order.push(start);
      while(frames.length){
        const next=frames[frames.length-1].next();
        if(next.done){frames.pop();continue;}
        if(!seen.has(next.value)){seen.add(next.value);order.push(next.value);frames.push(neighbors(next.value)[Symbol.iterator]());}
      }
    }
    graph.order=order;
    return graph;
  }
  if(edges.some(e=>e[2]===undefined||!Number.isFinite(e[2])||e[2]<0))return {...graph,issue:'Dijkstra cần trọng số không âm cho từng cạnh.'};
  // Independent oracle: relax all edges up to V-1 times, without Dijkstra’s priority rule.
  const dist=new Map(nodes.map(n=>[n,n===start?0:Infinity]));
  for(let pass=1;pass<nodes.length;pass++){
    let changed=false;
    const relax=(a:string,b:string,w:number)=>{
      const alt=dist.get(a)!+w;
      if(alt<dist.get(b)!){dist.set(b,alt);changed=true;}
    };
    for(const [a,b,w] of edges){relax(a,b,w!);if(!graph.directed)relax(b,a,w!);}
    if(!changed)break;
  }
  graph.distances=Object.fromEntries(nodes.map(id=>[id,Number.isFinite(dist.get(id))?dist.get(id)!:null]));
  const issues=graphDistanceIssues(source,graph);
  if(issues.length)graph.issue=issues.join(' ');
  return graph;
}

/** Check explicit final distances. A direct edge cost or a tentative distance is a different quantity. */
export function graphDistanceIssues(text:string,graph?:SourceGraph):string[] {
  if(!graph?.distances)return [];
  const claimed=/\bd\(\s*([\p{L}\d_-]+)\s*,\s*([\p{L}\d_-]+)\s*\)\s*=\s*(∞|[-+]?\d+(?:[.,]\d+)?)|khoảng cách ngắn nhất từ (?:đỉnh )?([\p{L}\d_-]+) (?:đến|tới) (?:đỉnh )?([\p{L}\d_-]+) (?:là|bằng)\s+(∞|[-+]?\d+(?:[.,]\d+)?)/giu;
  const issues=new Set<string>();
  const normalized=text.normalize('NFC');
  for(const m of normalized.matchAll(claimed)){
    const start=m[1]??m[4],target=m[2]??m[5],literal=m[3]??m[6];
    if(start!==graph.start||!Object.hasOwn(graph.distances,target))continue;
    const before=normalized.slice(Math.max(0,m.index!-45),m.index);
    if(/(?:tạm thời|tạm tính|ví dụ sai|giả sử|giả thuyết|không phải)\s*[:：]?\s*$/iu.test(before)||/^\s*(?:là sai|là đáp án sai)/iu.test(normalized.slice(m.index!+m[0].length)))continue;
    const value=literal==='∞'?null:Number(literal.replace(',','.')),expected=graph.distances[target];
    if(expected===value || expected!==null && value!==null && Math.abs(value-expected)<=16*Number.EPSILON*Math.max(Math.abs(expected),Math.abs(value)))continue;
    issues.add('Khoảng cách ngắn nhất '+start+' → '+target+' phải bằng '+(expected??'∞')+' theo các cạnh trong nguồn.');
  }
  return [...issues];
}
