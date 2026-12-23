import {describe,expect,it} from 'vitest';
import type {GenerateH5Input} from './h5-generator';
import {compileLessonScene} from './lesson-scene';

const lessonPrompt='Thiết kế poster chữ trên nền trắng. Đo độ tương phản chữ.';
const first='Tiêu đề Vườn cổ màu đen #000000. Chú thích Lối vào dùng xám #BDBDBD.';
const draw=(title:string,narration:string,history:string[]=[],future:string[]=[])=>{
  const make=(narration:string,i:number):GenerateH5Input['beat']=>({id:String(i),visualMode:'h5-scene',focusX:.5,focusY:.5,zoomFrom:1,zoomTo:1,annotations:[],durationMs:12000,title,narration});
  const beat=make(narration,history.length);
  const input:GenerateH5Input={domain:'Thiết kế',projectTitle:'Đọc mẫu chữ',aspectRatio:'16:9',lessonPrompt,groundingMode:'open-knowledge',h5Mode:history.length?'standard':'opening-intro',
    beatIndex:history.length,beat,sequence:[...history.map(make),beat,...future.map((n,i)=>make(n,history.length+i+1))]};
  return compileLessonScene(JSON.stringify({steps:['Nền trắng','Đọc thử']}),input);
};
const words=(html:string)=>[...html.matchAll(/<[^>]*data-wcag-specimen="1"[^>]*>([^<]*)</gu)].map(m=>m[1]);

describe('caption and heading retain their source through colour changes',()=>{
  it('extracts unquoted roles with a named tint and renders the original words',()=>{
    const html=draw('Poster hai cấp chữ',first+' Bạn đọc được không?');
    expect(words(html)).toEqual(['Vườn cổ','Lối vào']);
    expect(html).toContain('color:#BDBDBD!important');
  });
  it('retains the full current example, excluding the conjunction before a comparison',()=>{
    const html=draw('Đọc thử','Ta lặp đúng dòng Vào cửa tự do với cùng cỡ chữ. So sánh #000000 và #BDBDBD.',[first]);
    expect(words(html)).toEqual(['Vào cửa tự do','Vào cửa tự do']);
  });
  it('reuses only an earlier unambiguous specimen and never looks ahead',()=>{
    const narration='Hai màu #000000 và #BBBBBB trên nền #FFFFFF.';
    expect(words(draw('Đối chiếu tương phản',narration,[first]))).toEqual(['Lối vào','Lối vào']);
    expect(words(draw('Đối chiếu tương phản',narration,[],[first]))).not.toContain('Lối vào');
  });
  it('computes independent threshold decisions on the unchanged phrase',()=>{
    const html=draw('Ngưỡng AA','Hạ độ chói chữ Lối vào trên nền #FFFFFF. Thử #777777 và #767676.',[first]);
    expect(words(html)).toEqual(['Lối vào','Lối vào']);
    expect(html).toContain('4,48:1 · Không đạt');
    expect(html).toContain('4,54:1 · Đạt');
    expect(html).toContain('AA · chữ thường ≥ 4,5:1');
    expect(html).toContain('Nền #FFFFFF');
  });
  it('does not assume normal text when the target explicitly concerns large text',()=>{
    const html=draw('Ngưỡng AA chữ lớn','So sánh #777777 và #999999 trên nền #FFFFFF.',[first]);
    expect(html).toContain('AA · chữ lớn ≥ 3:1');
    expect(html).toContain('4,48:1 · Đạt');
    expect(html).toContain('2,85:1 · Không đạt');
  });
});

it('preserves poster copy supplied on the slide with matching foregrounds, including later colour edits',()=>{
  const intro={title:'Poster gốc',narration:'Poster nền trắng có tiêu đề #000000 và chú thích #BDBDBD. Bạn thấy rõ không?',
    diagramLabels:['Tiêu đề #000000: PHÒNG TRƯNG BÀY','Chú thích #BDBDBD: Tầng một']};
  const closing={title:'Đọc lại',narration:'Đổi Tầng một từ #BDBDBD sang #666666, giữ tiêu đề #000000.'};
  const sequence:GenerateH5Input['beat'][]=[intro,closing].map((b,i)=>({...b,id:String(i),visualMode:'h5-scene',focusX:.5,focusY:.5,zoomFrom:1,zoomTo:1,annotations:[],durationMs:12000}));
  const render=(beatIndex:number)=>compileLessonScene(JSON.stringify({steps:['Tiêu đề','Chú thích']}),{
    domain:'Thiết kế',projectTitle:'Đọc mẫu chữ',aspectRatio:'16:9',lessonPrompt:'Thiết kế poster hai cấp chữ trên nền trắng. Đo độ tương phản chữ.',
    groundingMode:'open-knowledge',h5Mode:beatIndex?'standard':'opening-intro',beatIndex,beat:sequence[beatIndex],sequence,
  });
  expect(words(render(0))).toEqual(['PHÒNG TRƯNG BÀY','Tầng một']);
  expect(words(render(1))).toEqual(['Tầng một','Tầng một','PHÒNG TRƯNG BÀY']);
});
