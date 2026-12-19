import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scenesForRecheck,scopeWarnings} from './lecture-recheck.mts';

test('flags universal claims but keeps conditional explanations',()=>{
  assert.deepEqual(scopeWarnings('Hễ câu có did, động từ chính luôn nguyên mẫu.'),['auxiliary-scope']);
  assert.deepEqual(scopeWarnings('Khi dùng trợ động từ did, động từ chính ở dạng nguyên mẫu.'),[]);
  assert.deepEqual(scopeWarnings('Phân tầng theo lớp bảo đảm đo đúng tỷ lệ phản hồi.'),['response-denominator']);
  assert.deepEqual(scopeWarnings('Phân tầng không đảm bảo đo đúng tỷ lệ phản hồi.'),[]);
});

const diagram='<svg viewBox="0 0 400 400">'+Array.from({length:12},(_,i)=>'<text x="60" y="'+i*30+'">'+i+' A</text>').join('')+'</svg>';
const beats=[
  {id:'voltage',narration:'Điện áp 12 vôn',h5Html:diagram},
  {id:'current',narration:'Dòng 6 ampe',h5Html:diagram.replaceAll('<','\\u003c').replaceAll('>','\\u003e')},
];
const view=(height:number)=>({scenes:beats.map(()=>({frames:[{art:{labelHeight:height}},{art:{labelHeight:18}}]}))});
test('checks actual coloured cells against the stated count and percentage',()=>{
  const script=[{id:'selection',narration:'',h5Html:''}];
  const probe=(grids:number[][])=>({scenes:[{frames:[{grids,labels:[{text:'50 ô · 1 ô = 4 người',px:17},{text:'6 ô · 12%',px:17}]}]}]});
  const good=probe([[6,44]]);
  assert.deepEqual(scenesForRecheck(script,[good,probe([[43,7]])]),{selection:['grid-count-mismatch']});
  assert.deepEqual(scenesForRecheck(script,[good,probe([[44,6],[9,1]])]),{});
});
test('distinguishes an unproven percentage from a false value',()=>{
  const script=[{id:'result',narration:'Chưa thể kết luận 37,5% chọn A.',h5Html:''}];
  const probe=(text:string)=>({scenes:[{frames:[{labels:[{text,px:16}]}]}]});
  const qualified=probe('Suy rộng 37,5% (SAI)');
  assert.deepEqual(scenesForRecheck(script,[qualified,probe('37.5% SAI')]),{result:['uncertainty-as-false']});
  assert.deepEqual(scenesForRecheck(script,[qualified,probe('5% sai')]),{});
});
test('keeps the better matching diagram regardless of serialization or scene order',()=>{
  for(const list of [beats,beats.slice().reverse()]){
    assert.deepEqual(scenesForRecheck(list,[view(15),view(14)]),{voltage:['repeated-svg']});
  }
});
test('checks both orientations and earlier phases without rejecting small shared icons',()=>{
  const icons=beats.map(b=>({...b,h5Html:'<svg><text>i</text></svg>'}));
  assert.deepEqual(scenesForRecheck(icons,[view(14),view(13.5)]),{voltage:['small-svg-labels'],current:['small-svg-labels']});
  assert.throws(()=>scenesForRecheck(icons,[view(16)]),/Incomplete/);
});
test('checks secondary diagrams and sparse labels even when the main median is large',()=>{
  const unique=beats.map(b=>({...b,h5Html:''}));
  const detail={scenes:[{frames:[{art:{labelHeight:22},labels:[{px:18},{px:5}]}]},{frames:[{labels:[{px:14}]}]}]};
  assert.deepEqual(scenesForRecheck(unique,[view(20),detail]),{voltage:['small-svg-labels']});
});
test('recognises a repeated mounted board even when its scripts and styles differ',()=>{
  const pair=beats.map((b,i)=>({...b,h5Html:'<div id="board-'+i+'"></div>'}));
  const sample=(lines:string[][])=>({scenes:lines.map(line=>({frames:[{labels:line.map(text=>({px:19,text}))}]}))});
  const labels=['Tỷ lệ sử dụng','Doanh thu','Số lượng','Giá trung bình','Lợi nhuận','Chi phí'];
  const board=sample([labels,labels]);
  const tri=sample([['A','C','C′','8 cm','15 cm'],['A','C',"C'","AC = 8 cm","CC' = 15 cm","17 cm","64 + 225 = 289","AC′² = 8² + 15²"]]);
  const series=['0','2','1','4','2','8','3','16','4','32','5','64'];
  const indexed=sample([['a',...series,'left=0'],['b',...series,'left=4']]);
  const headings=['2002','2003','2007','Đánh giá năm 2002','Báo cáo năm 2007'];
  const choices=sample([[...headings,'A','B'],[...headings,'Chọn B']]);
  for(const view of [tri,board,indexed,choices])expectRepeat(view);
  const horizontal=sample([series,['0','1','2','3','4','5','2','4','8','16','32','64']]);
  assert.deepEqual(scenesForRecheck(pair,[horizontal,horizontal]),{});
  function expectRepeat(view:ReturnType<typeof sample>){
    assert.deepEqual(scenesForRecheck(pair,[view,view]),{current:['repeated-mounted-labels']});
  }
  assert.deepEqual(scenesForRecheck(pair,[board,view(20)]),{});
  const diff=sample([['A','B','C','5 cm','8 cm'],['A','B','C','8 cm','15 cm']]);
  assert.deepEqual(scenesForRecheck(pair,[diff,diff]),{});
});
test('counts only the distinct sticks inside a tied group of ten',()=>{
  const scene=(n:number)=>({id:'count',narration:'Bó một chục que rời.',
    h5Html:'<svg><rect x="0" y="0" width="110" height="100"/><line x1="0" x2="110" y1="50" y2="50"/>'+
      Array.from({length:n},(_,i)=>'<line x1="'+(i+1)*10+'" x2="'+(i+1)*10+'" y1="0" y2="100"/>').join('')+
      '<line x1="100" x2="100" y1="0" y2="100" marker-end="url(#arrow)"/>'+
      '<line x1="120" x2="120" y1="0" y2="100"/></svg>'});
  const one={scenes:[{frames:[{}]}]};
  assert.deepEqual(scenesForRecheck([scene(9)],[one,one]),{count:['incomplete-ten']});
  assert.deepEqual(scenesForRecheck([scene(10)],[one,one]),{});
});
