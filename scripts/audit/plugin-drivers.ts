// Browser-side fixture adapters. Exceptions are observations, never automatic passes.
export async function invokePluginFixture({id, variant}: {id:string;variant:string}) {
 const w = window as any, [name, method] = id.split('.'), api = w[name];
 const host = document.querySelector('#host') as HTMLElement;
 const svg = document.querySelector('#svg') as SVGElement;
 const text = variant === 'long-text' ? 'Giải thích nguyên lý và đối chiếu từng bước trong bài giảng đại học bằng tiếng Việt '.repeat(5) : 'Ví dụ đại học';
 let opts:any = {title:text};
 const obj='v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n';
 if (variant === 'boundary') opts = {title:'',values:[0,0],data:[{label:'Không',value:0}],labels:['A','B']};
 if (variant === 'invalid') opts = {title:null,values:['bad',null],data:null};
 let args:any[] = [host,opts];
 const points=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]];
 const plane={point:[0,0,0],normal:[0,0,1]};
 const metricValue = variant === 'invalid' ? null : variant === 'boundary' ? 0 : 2;
 if(id==='EChartsViz.gauge')args=[host,{...opts,min:0,max:4,value:metricValue}];
 if(id==='MetaphorViz.gaugeMeter')args=[host,{...opts,startValue:0,endValue:metricValue}];
 if(id==='EChartsViz.radar')args=[host,{...opts,axes:[{name:'A',value:metricValue,max:4},{name:'B',value:0,max:4},{name:'C',value:1,max:4}]}];
 if(id==='EChartsViz.funnel')args=[host,{...opts,stages:[{label:'A',value:4},{label:'B',value:metricValue}]}];
 if(id==='FinanceViz.sankey'){
  const value=variant==='invalid'?-1:variant==='boundary'?0:.2;
  args=[host,{...opts,unit:'kg',flows:[{from:'A',to:'B',value},{from:'A',to:'C',value:.6}]}];
 }
 if(id==='FinanceViz.candlestick'){
  args=[host,{...opts,candles:[{t:'A',open:0,low:0,close:0,high:variant==='invalid'?-1:variant==='boundary'?0:2}]}];
 }
 if(name==='MathViz') {
  args=[svg,opts];
  if(method==='renderTex')args=[host,variant==='invalid'?'\\notACommand{':'\\int_0^1 x^2 dx = \\frac{1}{3}'];
  if(method==='autoRenderInlineMath'){host.textContent='\\(x^2 + y^2 = 1\\)';args=[host];}
  if(method==='createCamera3D')args=[{mode:'isometric'}];
  if(method==='fitCamera3D')args=[points,{width:640,height:400}];
  if(method==='planeFromPoints')args=points.slice(0,3);
  if(method==='projectPointToPlane')args=[[1,2,3],plane];
  if(method==='intersectLinePlane')args=[[0,0,-1],[0,0,1],plane];
  if(method==='intersectPlanes')args=[plane,{point:[0,0,0],normal:[1,0,0]}];
  if(/^plot/.test(method)) {
   const axes=api.createAxes2D(svg,{xRange:[-2,2],yRange:[-1,4]});
   args=method==='plotFunction'?[axes,(x:number)=>x*x,{}]:method==='plotTangent'?[axes,(x:number)=>x*x,1,{}]:[axes,(x:number)=>x*x,{a:0,b:1,n:20}];
  }
  if(method==='drawMatrixGrid')args=[svg,[[1,0],[0,1]],0.5,{}];
  const camera=()=>api.createCamera3D({mode:'isometric'});
  if(method==='drawAxes3D')args=[svg,camera(),{}];
  if(method==='drawPolyhedron')args=[svg,camera(),points,[[0,1,2],[0,1,3],[0,2,3],[1,2,3]],{}];
  if(method==='drawSurface3D')args=[svg,camera(),(x:number,y:number)=>Math.sin(x)*Math.cos(y),{}];
  if(method==='drawPlane3D')args=[svg,camera(),[[-1,-1,0],[1,-1,0],[1,1,0],[-1,1,0]],{}];
  if(method==='drawSegment3D')args=[svg,camera(),[0,0,0],[1,1,1],{}];
  if(method==='drawSegmentWithPlaneOcclusion')args=[svg,camera(),[0,0,-1],[0,0,1],plane,{}];
  if(method==='drawRightAngle3D')args=[svg,camera(),[0,0,0],[1,0,0],[0,1,0],{}];
  if(method==='placeLabels')args=[svg,[{text,x:100,y:100},{text:'B',x:150,y:150}],{width:640,height:400}];
 }
 if(name==='SketchViz') {
  args=[svg,opts];
  if(method.startsWith('draw'))args=[api.create(svg),svg,opts];
  if(method==='createLayer')args=[svg,'fixture-layer'];
  if(method==='createText')args=[svg,text,60,100,{}];
  if(method==='reveal')args=[svg,0.5,{}];
 }
 if(name==='TechIcons'||name==='DomainIcons'){
  const icon=api.keys[0];args=method==='svg'?[icon,100]:[method==='mountSvg'?svg:host,icon,{size:100,x:100,y:100}];
 }
 if(name==='ThreeLoaders'){
  if(method==='parseOBJ')args=[obj];
  if(method==='parseSTL')args=[new TextEncoder().encode('solid t\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid t').buffer];
  if(method==='parseGLB') {
   // Minimal valid GLB 2.0, one triangle; buffers are aligned to four bytes.
   const doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],buffers:[{byteLength:36}],bufferViews:[{buffer:0,byteOffset:0,byteLength:36}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]}]};
   let json=JSON.stringify(doc);json+=' '.repeat((4-json.length%4)%4);const bytes=new TextEncoder().encode(json),buf=new ArrayBuffer(12+8+bytes.length+8+36),dv=new DataView(buf);
   dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,buf.byteLength,true);dv.setUint32(12,bytes.length,true);dv.setUint32(16,0x4e4f534a,true);new Uint8Array(buf,20,bytes.length).set(bytes);const offset=20+bytes.length;dv.setUint32(offset,36,true);dv.setUint32(offset+4,0x004e4942,true);new Float32Array(buf,offset+8).set([0,0,0,1,0,0,0,1,0]);args=[buf];
  }
  if(method==='normalizeToPlinth')args=[api.parseOBJ(obj),3];
  if(method==='loadUrl')args=['data:text/plain;base64,'+btoa(obj),'.obj'];
 }
 if(name==='ThreeViz'){
  if(method==='toVec3')args=[[1,2,3],true];
  if(method==='loadModel')args=[host,{...opts,objText:obj}];
 }
 if(name==='FlowLayout'||name==='DiagramKit') {
  if(method==='isPortrait')args=[];
  if(method==='connect'||method==='connectBoxes')args=[svg,[{from:'#boxA',to:'#boxB',label:'A → B'}],{}];
  if(method==='animateSvgPackets')args=[svg,[{path:'#path',count:2}]];
  if(method==='archDiagram')args=[host,{...opts,nodes:[{id:'a',label:'Đầu vào',col:0},{id:'b',label:'Đầu ra',col:1}],edges:[{from:'a',to:'b'}]}];
 }
 if(name==='MotionKit'){
  const tl=w.gsap.timeline({paused:true});
  args=[tl,'#host',opts];
  if(method==='kineticHeadline'||method==='clipReveal'){host.textContent=text;}
  if(method==='cameraFocus')args=[tl,'#host','#boxA',opts];
  if(method==='packetFlow')args=[svg,'#path',{}];
  if(method==='choreograph')args=[[{target:'#boxA',at:0,end:1}]];
  if(method==='sync')args=[0.5];
 }
 if(name==='MetaphorViz'&&method==='choreograph')args=[[{target:'#boxA',at:0,end:1}]];
 if(name==='SimViz'&&method==='monotone')args=[[[0,0],[1,1],[2,4]]];
 if(name==='SimViz'&&method==='placeLabels8Dir')args=[[{x:100,y:100,label:text}],[],{width:640,height:400}];
 if(name==='HanziViz'&&method==='mount')args=[host,'好',opts];
 if(name==='DesignViz'&&method==='wcagRatio')args=['#000000','#ffffff'];
 if(name==='DesignViz'&&method==='rgbToCmyk')args=[255,0,0];
 if(name==='DesignViz'&&method==='hexToRgb')args=['#ff0000'];
 if(name==='InteriorViz'&&method==='kelvinToRgb')args=[3000];
 if(name==='ProjectViz'&&method==='solveCpm')args=[[{id:'A',dur:2},{id:'B',dur:3,deps:['A']}]];
 if(name==='CivilViz'&&method==='computeRebarMetrics')args=[{bMm:300,hMm:600,bottomBars:'4D20'}];
 if(name==='FinanceViz'&&method==='computeNpvIrr')args=[[-100,110],0];
 if(name==='HospitalityViz'&&method==='computeTourCosting')args=[{pax:10,foc:0,marginPct:20,items:[{name:'Fixed',mode:'fixed',cost:100},{name:'Variable',mode:'per-pax',cost:10}]}];
 if(name==='HospitalityViz'&&method==='computeRevPar')args=[{totalRooms:100,soldRooms:50,roomRevenue:5000}];
 const result=await api[method](...args);
 w.__auditController=result;
 const methods=result&&typeof result==='object'?Object.keys(result).filter(k=>typeof result[k]==='function'):[];
 const seek=methods.find(k=>['setProgress','update','seek'].includes(k));
 const states:any[]=[];
 if(seek)for(const p of [0,0.5,1,0.25,0.5]){result[seek](p);states.push({progress:p,html:host.innerHTML.length});}
 const output=result&&typeof result==='object'?Object.fromEntries(Object.entries(result).filter(([k,v])=>typeof v==='number'||typeof v==='string'||typeof v==='boolean'||v===null)):typeof result==='string'?result.slice(0,300):typeof result;
 return {methods,seek,states,output,domCount:host.querySelectorAll('*').length+svg.querySelectorAll('*').length,fixtureKind:variant,parametersVaryWithVariant:args.includes(opts)||args.some(a=>a&&typeof a==='object'&&a.title===text)};
}
