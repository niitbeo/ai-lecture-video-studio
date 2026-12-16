import {afterAll,expect,it} from 'vitest';
import {planTeachingDesign} from '@/core/teaching-design';
import {citedWhiteboard,sourceWhiteboardScene} from '@/core/whiteboard-source';
import {closeBrowserH5Verifier,verifyH5InBrowser} from './browser-h5-verifier';

const source='Chu trình: Soạn → Đọc → Sửa → Soạn';
const options={steps:[{label:'Soạn',note:'Giữ giá trị 0.'},{label:'Đọc'},{label:'Sửa'}],cyclic:true};
function scene(method:string,opts:object,change='') {
  return '<!doctype html><html><body><main class="h5-stage"><h1>Biên tập bản nháp</h1><div id="board" style="width:100%;height:62vh"></div></main><script>const c=WhiteboardViz.'+
    method+'("#board",'+JSON.stringify(opts)+');window.__seek=p=>{c.setProgress(p);'+change+'};window.__seek(0);</script></body></html>';
}
it('uses only an unambiguous diagram declaration in the cited excerpt or page',()=>{
  expect(citedWhiteboard('WhiteboardViz.board(',source,source)?.edges).toEqual([['Soạn','Đọc'],['Đọc','Sửa'],['Sửa','Soạn']]);
  expect(citedWhiteboard('WhiteboardViz.sketchFlow(',source,'Trình tự: A → B')?.edges).toEqual([['A','B']]);
  expect(citedWhiteboard('WhiteboardViz.board(',source+'\nQuy trình: A → B')).toBeUndefined();
  expect(citedWhiteboard('OtherViz.board(',source)).toBeUndefined();
});
it('selects the library for a requested source diagram and preserves the closing edge in recovery',()=>{
  const beat={id:'edit',title:'Bảng trắng diễn giải chu trình biên tập',narration:'Đọc lại bản nháp.',visualMode:'h5-scene' as const,sourceExcerpt:source};
  expect(planTeachingDesign(beat,0,1,[]).engine).toBe('WhiteboardViz.sketchFlow');
  expect(planTeachingDesign({...beat,title:'Tự đọc bản nháp'},0,1,[]).engine).not.toBe('WhiteboardViz.sketchFlow');
  expect(planTeachingDesign({...beat,title:'Không dùng bảng trắng'},0,1,[]).engine).not.toBe('WhiteboardViz.sketchFlow');
  expect(sourceWhiteboardScene('WhiteboardViz.sketchFlow',beat.title,source)).toContain('"cyclic":true');
});
afterAll(closeBrowserH5Verifier);
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('compares the painted shafts, arrowheads and node labels with the source in both orientations',async()=>{
  const pin={centerLabel:'Văn bản',branches:[{label:'Trích dẫn'},{label:'Diễn giải'}]};
  const mapSource='Chủ đề: Văn bản\nCác nhánh: Trích dẫn | Diễn giải';
  for(const [html,excerpt,valid] of [
    [scene('sketchFlow',options),source,true],
    [scene('board',{steps:['Soạn','Đọc','Sửa'],cyclic:false}),'Trình tự: Soạn → Đọc → Sửa',true],
    [scene('conceptPin',pin),mapSource,true],
    [scene('sketchFlow',{...options,cyclic:false}),source,false],
    [scene('board',{...options,steps:['Đọc','Soạn','Sửa']}),source,false],
    [scene('conceptPin',{...pin,centerLabel:'Bản dịch'}),mapSource,false],
    [scene('sketchFlow',options,'document.querySelector("[data-board-from]").setAttribute("d","M 5 5 L 19 19")'),source,false],
    [scene('conceptPin',pin,'document.querySelector("[data-board-from]").nextElementSibling.style.visibility="hidden"'),mapSource,false],
  ] as const){
    const result=await verifyH5InBrowser({html,themeId:'cream-editorial',aspectRatio:'16:9',beatDurationMs:18000,
      expectedWhiteboard:citedWhiteboard(html,excerpt),checkBothAspectRatios:true,forceRun:true});
    expect(result.skipped).not.toBe(true);
    if(valid)expect(result.ok,JSON.stringify(result.issues)).toBe(true);
    else expect(new Set(result.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR').map(i=>i.viewport))).toEqual(new Set(['16:9','9:16']));
  }
},90000);
