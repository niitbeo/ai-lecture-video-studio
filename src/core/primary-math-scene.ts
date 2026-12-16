import { type PrimaryModel } from './primary-math';

const escape = (s:string) => s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

const stageStyle = `
*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%}body{font:600 clamp(14px,3.1vmin,37px)/1.2 system-ui,sans-serif;color:#173b38;background:#fffbef}
main{height:100%;padding:3vh 5vw 11vh;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly;gap:1vh}
h1{font-size:1.35em;text-align:center;margin:0}#figure{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1em;width:100%;min-height:0}
.row,.rack,nav{display:flex;align-items:center;justify-content:center;gap:.42em;flex-wrap:wrap}
button{font:inherit;color:inherit;background:white;border:2px solid #669487;border-radius:.65em;padding:.32em .65em;cursor:pointer}
button:focus-visible{outline:4px solid #a64e00}button[aria-pressed=true],.active{background:#ffe082!important;color:#39280a!important;outline:3px solid #a75100;z-index:1}
#state{min-height:1.45em;text-align:center;color:#185c58;margin:.15em 0}#reset{font-size:.8em}
.board{display:block;width:min(57vh,80vw);height:auto;aspect-ratio:1}
.cell{background:#daf3e7;border-radius:16%;display:grid;place-items:center;font-size:clamp(10px,2.9vmin,32px);font-variant-numeric:tabular-nums}
.track{display:flex;width:min(86vw,42em);align-items:center;border-bottom:4px solid #366369;padding-bottom:.5em;position:relative}
.tip{width:.65em;align-self:flex-end;transform:translateY(.65em)}
.tick{position:relative;text-align:center;flex:1;padding:.35em 0}.tick.active:before{content:'🐸';position:absolute;bottom:115%;left:50%;transform:translateX(-50%);font-size:1.7em}.tick:after{content:'';position:absolute;height:.4em;width:2px;background:#366369;bottom:-.5em;left:50%}
.tokens{display:flex;gap:.55em;align-items:flex-end;justify-content:center;flex-wrap:wrap}.rod,.loose{display:grid;gap:2px;grid-template-rows:repeat(5,1fr);grid-auto-flow:column}
.rod{border:2px solid #207360;padding:2px;border-radius:.3em}.dot{display:block;width:clamp(7px,2vmin,20px);aspect-ratio:1;border-radius:35%;background:#29806d}.loose .dot{background:#d16b30}
.group-label{text-align:center;margin:.35em 0;font-size:.87em}.panel{padding:.55em;max-width:100%}.big{font-size:1.65em}.tile{background:#d9f3e9;border-radius:.45em;padding:.3em .55em}
@media(max-aspect-ratio:1/1){main{padding:6vh 4vw 12vh}.board{width:min(90vw,55vh)}#figure{gap:2em}.row{row-gap:.65em}.track{width:87vw}.tokens{gap:.35em}.dot{width:2.6vmin}nav{gap:.65em}button{padding:.55em .7em}}
`;

const script = `
const figure=document.querySelector('#figure'),actions=document.querySelector('#actions'),state=document.querySelector('#state');
let pos,stage,chosen,picks,manual=false,feedback='',lastView='';
function button(text,fn,pressed){const b=document.createElement('button');b.textContent=text;b.onclick=()=>{manual=true;fn();draw()};if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));actions.append(b);return b}
function tiles(items){return '<div data-keep-columns class="row">'+items.map(x=>'<span class="tile big">'+x+'</span>').join('')+'</div>'}
function blocks(n){const dots=k=>'<i class="dot"></i>'.repeat(k);return '<div data-keep-columns class="tokens">'+('<span class="rod">'+dots(10)+'</span>').repeat(Math.floor(n/10))+'<span class="loose">'+dots(n%10)+'</span></div>'}
function reset(){pos=m.kind==='board'?m.start:m.center;stage=0;chosen=null;picks=[];feedback='';draw()}
function draw(){
 actions.replaceChildren();let msg='';
 if(m.kind==='board'){
   figure.innerHTML='<canvas class="board" width="700" height="700" role="img" aria-label="Bảng từ 1 đến 100 theo mười hàng, mỗi hàng mười số. Ô đang chọn: '+pos+'"></canvas>';
   const ctx=figure.firstChild.getContext('2d');
   ctx.font='600 35px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
   for(let i=0;i<100;i++){
     const x=i%10*70,y=Math.floor(i/10)*70,active=i+1===pos;
     ctx.fillStyle=active?'#ffd065':Math.floor(i/10)%2?'#dbf3e6':'#edf6ec';ctx.fillRect(x+2,y+2,66,66);
     if(active){ctx.strokeStyle='#9d4700';ctx.lineWidth=4;ctx.strokeRect(x+4,y+4,62,62)}
     ctx.fillStyle='#173b38';ctx.fillText(String(i+1),x+35,y+36);
   }
   msg='Ô đang sáng: '+pos;
   button('Sang phải →',()=>{pos++}).disabled=pos%10===0;
   button('Xuống dưới ↓',()=>{pos+=10}).disabled=pos>90;
 }else if(m.kind==='line'){
   figure.innerHTML='<div data-keep-columns class="track">'+Array.from({length:m.last-m.first+1},(_,i)=>'<span class="tick '+(m.first+i===pos?'active':'')+'">'+(m.first+i)+'</span>').join('')+'<svg width="12" height="12" class="tip" viewBox="0 0 12 12" aria-hidden="true"><path d="M0 0 L12 6 L0 12Z" fill="#366369"/></svg></div>';
   msg='Đang đứng ở '+pos;
   button('← Lùi 1 vạch',()=>{pos--}).disabled=pos===m.first;
   button('Tiến 1 vạch →',()=>{pos++}).disabled=pos===m.last;
 }else if(m.kind==='bundles'){
   const tens=Math.floor(m.total/10),ones=m.total%10,grouped=Math.min(tens,stage);
   let shapes='';
   for(let i=0;i<m.total;i++){
     const inBag=i<grouped*10,group=Math.floor(i/10),offset=i%10;
     const x=inBag?16+group*28+(offset%2)*10:15+((i-grouped*10)%16)*16;
     const y=inBag?12+Math.floor(offset/2)*12:93+Math.floor((i-grouped*10)/16)*13;
     if(inBag && offset===0)shapes+='<rect x="'+(x-7)+'" y="3" width="24" height="67" rx="6" fill="#d2eddf" stroke="#227663"/>';
     shapes+=m.unit==='viên kẹo'?'<g transform="translate('+x+' '+y+')"><path d="M-6 -3L0 0L-6 3ZM6 -3L0 0L6 3Z" fill="#aa496d"/><circle r="4" fill="#df7391"/></g>':'<rect x="'+(x-4)+'" y="'+(y-4)+'" width="8" height="8" rx="1.5" fill="'+(inBag?'#207360':'#cf642f')+'"/>';
   }
   figure.innerHTML='<svg viewBox="0 0 298 155" style="width:min(85vw,95vh);height:auto;max-height:48vh" role="img" aria-label="'+grouped+' bó và '+(m.total-grouped*10)+' '+m.unit+' rời">'+shapes+'</svg>';
   msg=grouped+' bó chục và '+(m.total-grouped*10)+' '+m.unit+' rời'+(grouped===tens?' = '+m.total:'');
   button(stage===tens?'Tách các bó':'Gom 10 '+m.unit,()=>{stage=stage===tens?0:stage+1});
 }else if(m.kind==='compare'){
   const pair=m.pairs[stage];figure.innerHTML='<div data-keep-columns class="row">'+pair.map(n=>'<div class="panel">'+blocks(n)+'<div class="group-label">'+n+'</div></div>').join('')+'</div>';
   msg=feedback||'Bên nào có nhiều khối hơn?';pair.forEach(n=>button(String(n),()=>{feedback=n===Math.max(...pair)?'Đúng rồi! '+Math.max(...pair)+' > '+Math.min(...pair):'Em đếm các bó chục, rồi đếm các khối lẻ nhé.'}));
   if(m.pairs.length>1)button('Đổi cặp số',()=>{stage=(stage+1)%m.pairs.length;feedback=''});
 }else if(m.kind==='order'){
   const sorted=[...m.values].sort((a,b)=>a-b);
   figure.innerHTML=tiles(sorted.map((_,i)=>picks[i]??'□'));
   msg=feedback||(picks.length===sorted.length?'Em đã xếp đúng thứ tự!':'Chọn số bé nhất còn lại.');
   m.values.forEach(n=>{button(String(n),()=>{if(n===sorted[picks.length]){picks.push(n);feedback=''}else feedback='Còn một số bé hơn. Em nhìn hàng chục nhé.'}).disabled=picks.includes(n)});
 }else if(m.kind==='digits'){
   const values=[9,10,99,100],n=values[stage];
   figure.innerHTML=tiles(String(n).split(''));msg=(n<10?'Từ 0 đến 9':n<100?'Từ 10 đến 99':'Số 100')+' · '+String(n).length+' chữ số';
   button('Xem số tiếp theo →',()=>{stage=(stage+1)%values.length});
 }else if(m.kind==='missing'){
   const firstAnswer=m.sequence[m.gap],answer=stage===0?firstAnswer:m.tens*10+m.ones;
   figure.innerHTML=stage===0?tiles(m.sequence.map((n,i)=>i===m.gap?'?':n)):blocks(answer);
   msg=stage===0?'Số nào còn thiếu?':m.tens+' chục và '+m.ones+' đơn vị là bao nhiêu?';
   const options=[...new Set([answer-1,answer+1,answer].filter(n=>n>=0))];
   options.forEach(n=>{const b=button(String(n),()=>{chosen=n;feedback=''},chosen===n);b.dataset.learningChoice=''});
   button('Kiểm tra',()=>{feedback=chosen===answer?'Đúng rồi! '+answer+(stage===1?' · '+answer+(answer>firstAnswer?' > ':answer<firstAnswer?' < ':' = ')+firstAnswer:''):'Em thử đếm lại nhé.'}).disabled=chosen===null;
   if(stage===0 && feedback && chosen===answer)button('Câu tiếp theo →',()=>{stage=1;chosen=null;feedback=''});
 }
 state.textContent=msg;
 if(m.kind==='missing'){const answerEl=document.createElement('span');answerEl.dataset.learningAnswer='';answerEl.hidden=!feedback;answerEl.textContent=feedback?' '+feedback:'';state.append(answerEl)}
}
document.querySelector('#reset').onclick=()=>{manual=true;reset()};
window.__seek=function(progress){
 if(manual || !Number.isFinite(progress))return;
 const p=Math.min(1,Math.max(0,progress));
 if(m.kind==='board')pos=p<.25?m.start:p<.48?m.start+1:p<.6?m.start:Math.min(100,m.start+(p>=.8&&m.start<=80?20:10));
 if(m.kind==='line')pos=m.center+(p<.3?0:p<.55?-1:p<.68?0:1);
 if(m.kind==='bundles')stage=Math.floor(Math.min(1,p/.8)*Math.floor(m.total/10));
 if(m.kind==='compare')stage=Math.min(m.pairs.length-1,Math.floor(p*m.pairs.length));
 if(m.kind==='missing')stage=p<.55?0:1;
 if(m.kind==='digits')stage=Math.min(3,Math.floor(p*4));
 if(m.kind==='order')picks=[...m.values].sort((a,b)=>a-b).slice(0,Math.floor(p*m.values.length));
 const view=[pos,stage,picks.join(',')].join('|');if(lastView!==view){lastView=view;draw()}
};
window.addEventListener('message',e=>{if(e.data?.type==='seek')window.__seek(e.data.progress)});
reset();`;

export function primaryMathScene(model:PrimaryModel,title:string,extraLabels:string[]=[]){
  // Reading special two-digit numbers is secondary to place value in some scenes.
  const readings=extraLabels.filter(s=>/\d+\s*:\s*(?:hai|ba|bốn|năm|sáu|bảy|tám|chín) mươi/i.test(s));
  return '<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+stageStyle+'</style></head><body><main data-primary-math="'+model.kind+'"><h1>'+escape(title)+'</h1><section id="figure"></section><div id="state" data-learning-state aria-live="polite"></div>'+(readings.length?'<aside>'+readings.map(escape).join(' · ')+'</aside>':'')+'<nav><span class="row" id="actions"></span><button id="reset">Đặt lại</button></nav></main><script>const m='+JSON.stringify(model).replace(/</g,'\\u003c')+';'+script+'</script></body></html>';
}
