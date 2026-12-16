// Browser-side contract oracles. Mathematical expectations are independent fixtures;
// alias equivalence is explicitly NOT scientific validation of the parent simulation.
export async function testController({id,method}:{id:string;method:string}) {
 const w=window as any,c=w.__auditController,host=document.querySelector('#host') as HTMLElement,svg=document.querySelector('#svg')!;
 const assertions:any[]=[],observations:any[]=[];
 const check=(name:string,actual:any,expected:any,pass=JSON.stringify(actual)===JSON.stringify(expected))=>assertions.push({name,actual,expected,pass});
 const near=(name:string,actual:number,expected:number)=>check(name,actual,expected,Math.abs(actual-expected)<1e-7);
 const hash=(s:string)=>{let n=2166136261;for(let i=0;i<s.length;i++)n=Math.imul(n^s.charCodeAt(i),16777619);return(n>>>0).toString(16);};
 w.__auditCanvasSamples={};
 const snapshot=()=>({dom:hash(host.innerHTML+svg.outerHTML),canvas:[...host.querySelectorAll('canvas')].map(e=>{const png=e.toDataURL(),key=hash(png);w.__auditCanvasSamples[key]=png;return key;})});
 let scope='behavior-contract-only';
 if(typeof c?.[method]!=='function')throw new Error('Missing method '+id+'().'+method);
 if(method==='update'||method==='animate'){
  check('non-empty fixture',host.childElementCount+svg.childElementCount>0,true);
  for(const p of [0,.5,1,.25,.5]){
   c.setProgress(p);const expected=snapshot();c[method](p);const actual=snapshot();
   check('alias equals setProgress at '+p,actual,expected);
  }
  c[method](.5);const mid=snapshot();c[method](1);c[method](.5);check('repeat after reverse seek',snapshot(),mid);
  if(method==='animate'){
   const tl=w.gsap.timeline({paused:true});const ret=c.animate(tl);
   check('timeline returned',ret===tl,true);check('timeline populated',tl.getChildren().length>0,true);
   for(const p of [0,.5,1,.25,.5]){tl.progress(p);const actual=snapshot();c.setProgress(p);check('timeline progress '+p,actual,snapshot());}
   tl.kill();
  }
  for(const p of [-1,2,NaN]){try{c[method](p);observations.push({input:String(p),snapshot:snapshot(),nonFiniteMarkup:/\b(?:NaN|Infinity)\b/.test(host.innerHTML+svg.outerHTML)});}catch(e){observations.push({input:String(p),error:String(e)});}}
  c[method](1);
 }else if(id==='MathViz.createAxes2D'){
  scope='independent-coordinate-fixtures';
  if(['toX','sx','xScale'].includes(method))for(const [x,expected]of [[-5,60],[0,320],[5,580]])near('x '+x,c[method](x),expected);
  else if(['toY','sy','yScale'].includes(method))for(const [y,expected]of [[-3,350],[0,190],[3,30]])near('y '+y,c[method](y),expected);
  else for(const [x,y,px,py]of [[-5,-3,60,350],[0,0,320,190],[5,3,580,30]]){const a=c[method](x,y);near('point x',a.x,px);near('point y',a.y,py);}
 }else if(id.startsWith('MathViz.')&&method==='project'){
  scope='projection-invariants';
  const p=c.project([1,2,3]);check('array/object overloads',p,c.project({x:1,y:2,z:3}));check('scalar overload',p,c.project(1,2,3));
  if(id==='MathViz.createCamera3D'){const a=c.project(0,0,0);near('origin x',a.x,320);near('origin y',a.y,220);const z=c.project(0,0,1);near('vertical x',z.x,320);near('vertical y',z.y,220-78*Math.sqrt(2/3));}
  else for(const xyz of [[0,0,0],[1,0,0],[0,1,0],[0,0,1]]){const a=c.project(xyz);check('point inside padded viewport',a.x>=46-1e-6&&a.x<=594+1e-6&&a.y>=46-1e-6&&a.y<=354+1e-6,true);}
 }else if(id==='SketchViz.create'){
  const opts={seed:123,roughness:0,stroke:'#168060'},args:any={line:[20,20,140,100,opts],rectangle:[30,30,100,60,opts],circle:[90,90,60,opts],ellipse:[90,90,100,60,opts],polygon:[[[20,20],[100,20],[60,100]],opts],linearPath:[[[20,20],[100,20],[60,100]],opts],curve:[[[20,20],[50,80],[100,20]],opts],arc:[100,100,80,60,0,Math.PI,false,opts],path:['M20 20 L100 20 L60 100 Z',opts]};
  const a=c[method](...args[method]),b=c[method](...args[method]);
  check('returns SVG drawable',a?.namespaceURI,'http://www.w3.org/2000/svg');check('seeded repeatability',a.outerHTML,b.outerHTML);check('has finite path',a.querySelectorAll('path[d]').length>0&&!/NaN|Infinity/.test(a.outerHTML),true);svg.appendChild(a);
 }else if(method==='destroy'){
  const chart=c.chart;check('real chart instance',!!chart,true);c.destroy();
  check('instance released',id.startsWith('ECharts')?chart.isDisposed():chart.canvas===null&&chart.ctx===null,true);
  c.destroy();check('repeat destroy safe',true,true);
 }else if(id==='ThreeViz.createStage'){
  scope='3d-object-and-render-contracts';
  const point=[1,2,3],expected=[1,3,-2],vec=(a:any)=>a.toArray();
  if(method==='toVec3')check('math z-up to render y-up',vec(c.toVec3(point)),expected);
  else if(method==='createGroup'){const a=c.createGroup();check('group parent',a.parent===c.group,true);check('empty group',a.children.length,0);}
  else if(method==='orbit'){c.orbit({yaw:0,pitch:0,radius:5,target:[0,0,0]});near('camera x',c.camera.position.x,0);near('camera y',c.camera.position.y,0);check('camera positive z',c.camera.position.z>=5,true);const a=vec(c.camera.position);c.orbit({yaw:0,pitch:0,radius:5});check('repeat orbit',vec(c.camera.position),a);}
  else if(method==='resize'){host.style.minHeight='0';host.style.width='400px';host.style.height='300px';c.resize();const s=c.renderer.getSize(new w.THREE.Vector2());check('renderer size',s.toArray(),[400,300]);near('camera aspect',c.camera.aspect,4/3);}
  else if(method==='clear'){c.addPoint(point,{label:'REMOVE'});c.clear();check('cleared children',c.group.children.length,0);check('cleared labels',host.textContent?.includes('REMOVE'),false);c.clear();}
  else if(method==='render'){c.addSolid({type:'box'});c.render();const a=c.renderer.domElement.toDataURL();c.render();check('repeat render',c.renderer.domElement.toDataURL(),a);check('draw calls',c.renderer.info.render.calls>0,true);}
  else if(method==='addGrid'){const a=c.addGrid({size:4,divisions:4});check('parent',a.parent===c.group,true);check('grid points',a.geometry.attributes.position.count,20);}
  else if(method==='addAxes'){const n=c.group.children.length;c.addAxes({size:2,labels:['AX','AY','AZ']});check('three axes added',c.group.children.length-n,3);for(const t of ['AX','AY','AZ'])check(t,host.textContent?.includes(t),true);}
  else if(method==='addPoint'){const a=c.addPoint(point,{label:'POINT'});check('point coords',vec(a.position),expected);check('label',host.textContent?.includes('POINT'),true);}
  else if(method==='addSegment'){const a=c.addSegment([0,0,0],[0,0,2],{});check('segment attached',a.parent===c.group,true);near('segment midpoint',a.children[0].position.y,1);near('segment length',a.children[0].geometry.parameters.height,2);}
  else if(method==='addPlane'){const a=c.addPlane({width:2,height:3});check('plane attached',a.parent===c.group,true);check('plane geometry',a.children.some((v:any)=>v.isMesh),true);}
  else if(method==='addSolid'){const a=c.addSolid({type:'box',width:2,height:3,depth:4,position:point});check('solid attached',a.parent===c.group,true);check('solid coords',vec(a.position),expected);}
  else if(method==='addCurve'){const a=c.addCurve([[0,0,0],[1,1,1],[2,0,2]],{});check('curve attached',a.parent===c.group,true);check('curve vertices finite',Array.from(a.geometry.attributes.position.array).every(Number.isFinite),true);check('short curve rejected',c.addCurve([],{}),null);}
  else if(method==='addLabel'){c.addLabel(point,'Nhãn <kiểm thử>');check('literal label',host.textContent?.includes('Nhãn <kiểm thử>'),true);check('no injected element',host.querySelector('kiểm')===null,true);}
  else if(method==='addArchCallout'){const a=c.addArchCallout(point,{title:'CALLOUT'});check('callout position',vec(a.pos),expected);a.setPos([2,3,4]);check('callout moved',vec(a.pos),[2,4,-3]);}
  else if(method==='addDimension3D'){const a=c.addDimension3D([0,0,0],[0,0,2],'2 đơn vị');check('dimension ends',vec(a.b),[0,2,0]);check('dimension text',a.text,'2 đơn vị');}
  c.render();
 }else if(id==='FlowLayout.connect'&&method==='redraw'){
  // HTML anchors survive SVG redraw, unlike the earlier smoke fixture's SVG anchors.
  svg.innerHTML='';host.innerHTML='<div id="a" style="position:absolute;left:10px;top:20px;width:70px;height:40px">A</div><div id="b" style="position:absolute;left:220px;top:120px;width:70px;height:40px">B</div>';
  const cc=w.FlowLayout.connect(svg,[{from:'#a',to:'#b'}]);cc.redraw();const before=svg.innerHTML;
  (document.querySelector('#b') as HTMLElement).style.left='350px';cc.redraw();check('reroutes after anchor moved',svg.innerHTML!==before,true);const after=svg.innerHTML;cc.redraw();check('repeat redraw',svg.innerHTML,after);
 }else if(id==='MotionKit.codeWalkthrough'){
  const cc=w.MotionKit.codeWalkthrough(w.gsap.timeline({paused:true}),host,{lines:['a = 1','b = 2'],steps:[{lines:[1],message:'FIRST'},{lines:[2],message:'SECOND'}]});
  cc.applyStep(1);check('second line highlighted',(host.querySelector('[data-ln="2"]') as HTMLElement).style.background!=='transparent',true);
  cc.applyStep(-1);check('reset line opacity',[...host.querySelectorAll('.mk-code-line')].every((e:any)=>e.style.opacity==='1'),true);
 }else if(id==='MotionKit.tableSim'){c.setStatus('Đã kiểm <script>','green');check('literal status',host.querySelector('.mk-tbl-status')?.textContent,'Đã kiểm <script>');check('no script element',host.querySelector('script'),null);}
 else if(id==='AlgoViz.codeStepper'){
  if(method==='setStep'){c.setStep(0);check('first badge',host.querySelector('.av-step-badge')?.textContent,'Bước 1/4');c.setStep(3);check('last badge',host.querySelector('.av-step-badge')?.textContent,'Bước 4/4');c.setStep(-1);check('clamp low',host.querySelector('.av-step-badge')?.textContent,'Bước 1/4');}
  else {c[method](2,{answer:7},'ORACLE');check('note',host.querySelector('.av-step-badge')?.textContent,'ORACLE');check('variable',host.textContent?.includes('answer')&&host.textContent?.includes('7'),true);const row=host.querySelectorAll('.av-gutter')[2]?.parentElement;check('line highlighted',row?.style.background!=='transparent',true);}
 }else if(method==='getValues'){
  scope='independent-arithmetic';const a=c.getValues();near('weighted sum',a.z,1.1);near('ReLU',a.a,1.1);
  const cc=w.AlgoViz.singleNeuron(host,{inputs:[{val:2,w:-3}],bias:1,activation:'ReLU'});check('negative ReLU',cc.getValues(),{z:-5,a:0});
 }else if(['updateChannel','setChannel','setChannels'].includes(method)){
  scope='independent-zero-amplitude-oracle';
  const cc=w.PhysicsViz.oscilloscope(host,{channels:[{type:'sin',amp:.5,freq:1}]});cc.setProgress(1);
  const before=host.innerHTML;
  if(method==='setChannels')cc.setChannels([{type:'sin',amp:0,freq:1}]);else cc[method](0,{amp:0});
  check('parameter changes picture',host.innerHTML!==before,true);
  const waves=[...host.querySelectorAll('path[stroke-width="2.6"]')];check('one wave',waves.length,1);
  const values=(waves[0]?.getAttribute('d')??'').match(/-?\d+(?:\.\d+)?/g)?.map(Number)??[];
  const ys=values.filter((_,i)=>i%2===1);check('zero amplitude is horizontal',new Set(ys).size,1);
  observations.push({waveD:waves[0]?.getAttribute('d')});
 }else if(method==='computeRatio'){scope='independent-contrast-fixtures';near('black white',c.computeRatio('#000000','#ffffff'),21);near('equal colors',c.computeRatio('#888888','#888888'),1);}
 else if(method==='kelvinToRgb'){scope='qualitative-approximation-not-colorimetry';const warm=c.kelvinToRgb(2000),cool=c.kelvinToRgb(9000);check('warm red dominant',warm.r>warm.b,true);check('cool blue dominant',cool.b>cool.r,true);for(const k of [1500,4000,10000])check('channel range '+k,Object.values(c.kelvinToRgb(k)).every((x:any)=>Number.isInteger(x)&&x>=0&&x<=255),true);}
 else if(method==='updateNode'){
  scope='independent-head-minus-elevation';c.updateNode('N1',{headM:30,elevM:10,label:'ORACLE-NODE'});check('node label changed',host.textContent?.includes('ORACLE-NODE'),true);
  const nodeTexts=()=>[...host.querySelectorAll('svg g')].find(e=>[...e.querySelectorAll('text')].some(t=>t.textContent==='ORACLE-NODE'))?.querySelectorAll('text');
  check('pressure 30 minus 10',nodeTexts()?.[0].textContent,'20m');
  c.updateNode('N1',{pressure:0});check('zero pressure visible',nodeTexts()?.[0].textContent,'0m');
 }else if(method==='updatePipe'){
  c.updatePipe('Trạm bơm','N1',{dn:150,q:0});check('zero flow preserved',host.textContent?.includes('DN150 (0 L/s)'),true);c.updatePipe('N1','Trạm bơm',{diameter:200,flow:7});check('reverse endpoint aliases',host.textContent?.includes('DN200 (7 L/s)'),true);
 }else throw new Error('No independent adapter for '+id+'().'+method);
 return {assertions,observations,scope,status:assertions.length&&assertions.every(a=>a.pass)?'passed-contract':'failed-contract',text:host.innerText.slice(0,1000)};
}
