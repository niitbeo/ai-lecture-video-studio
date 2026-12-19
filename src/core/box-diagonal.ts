// A rectangular diagonal exercise fixes the dimensions but not a world
// coordinate system. Rotate the solid for the screen, never stretch its edges.
export function readBoxDimensions(text:string){
  const normalized=text.normalize('NFC');
  const matches=[...normalized.matchAll(/hình hộp chữ nhật (?:có )?(?:kích thước )?đáy\s*(?:là |: )?(\d+(?:[.,]\d+)?)\s*(mm|cm|dm|m)\s*[×x*]\s*(\d+(?:[.,]\d+)?)\s*\2\s*(?:,|và)\s*(?:chiều )?cao\s*(?:là |: )?(\d+(?:[.,]\d+)?)\s*\2(?![\p{L}\p{N}²³])/giu)];
  if(matches.length!==1 || !/đường chéo/iu.test(normalized))return;
  const [,a,unit,b,h]=matches[0];
  const edges=[a,b,h].map(t=>Number(t.replace(',','.')));
  if(!edges.every(n=>Number.isFinite(n)&&n>0))return;
  return {edges,unit};
}

export function boxDiagonalIntroduction(text:string,title:string,narration:string){
  const box=readBoxDimensions(text);
  if(!box || !/đường chéo|pythagor|cạnh|đoạn nối/iu.test(narration) ||
     /\b[A-Z]{2}['′]?\b/.test(narration.replace(/\b(?:AB|BC|AC|CC['′])/g,'')))return;
  const {edges:[a,b,h],unit}=box;
  const esc=(v:string)=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const labels=['A','B','C','D','A′','B′','C′','D′'];
  const dimensions=[a,b,h].map((v,i)=>'<div>'+['AB','BC','CC′'][i]+' = '+String(v).replace('.',',')+' '+unit+'</div>').join('');
  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><style>
  main.h5-stage.box-diagonal{box-sizing:border-box;height:100vh;display:flex!important;flex-direction:column;align-items:stretch!important;padding:4vh 4vw 14vh;gap:2vh}
  .box-diagonal h1{font-size:clamp(20px,3vw,36px);margin:0;text-align:center}
  .box-diagonal .h5-body{display:flex;align-items:center;flex:1;min-height:0;gap:3vw}
  .box-diagonal svg{flex:1;width:100%;min-width:0;min-height:0;height:100%;display:block}
  .box-diagonal aside{display:grid;gap:2vh;font-size:clamp(18px,2.7vw,32px);font-weight:700}
  .box-diagonal aside div{border-left:4px solid var(--h5-accent,#0d9488);padding-left:10px}
  @media(orientation:portrait){.box-diagonal .h5-body{flex-direction:column!important}.box-diagonal aside{display:flex;flex-wrap:wrap;justify-content:center;gap:3vw;font-size:clamp(15px,3.6vw,24px)}}
  </style></head><body><main class="h5-stage box-diagonal"><header class="h5-hdr"><h1 class="h5-title">${esc(title)}</h1></header>
  <div class="h5-body"><svg id="sim" role="img" aria-label="Đường chéo đáy và đường chéo không gian"></svg><aside>${dimensions}</aside></div></main>
  <script>
  window.__seek=function(p){
    const t=Math.max(0,Math.min(1,Number(p)||0));
    const [a,b,h]=${JSON.stringify([a,b,h])};
    const svg=document.getElementById("sim");
    const wide=innerWidth>innerHeight;
    const width=wide?540:380,height=wide?320:520;
    svg.setAttribute("viewBox","0 0 "+width+" "+height);
    const rotate=([x,y,z])=>wide&&h>Math.max(a,b)?[z,x,y]:[x,y,z];
    const vertices=[[0,0,0],[a,0,0],[a,b,0],[0,b,0],[0,0,h],[a,0,h],[a,b,h],[0,b,h]].map(rotate);
    const cam=MathViz.fitCamera3D(vertices,{width,height,padding:48,mode:"orthographic",yaw:-.5+.14*t,pitch:.4});
    MathViz.clear(svg);
    MathViz.drawPolyhedron(svg,cam,vertices,[[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]],{vertexLabels:${JSON.stringify(labels)}});
    const start=cam.project(vertices[0]);
    const end=cam.project(rotate([a,b,h*Math.max(0,Math.min(1,(t-.37)/.48))]));
    const line=document.createElementNS("http://www.w3.org/2000/svg","line");
    for(const [k,v] of Object.entries({x1:start.x,y1:start.y,x2:end.x,y2:end.y,stroke:"#e45721","stroke-width":3,"stroke-dasharray":"8 4"}))line.setAttribute(k,String(v));
    svg.appendChild(line);
  };
  window.__seek(0);</script></body></html>`;
}
