import {it,expect} from 'vitest';
import {checkDimensionLabels} from '@/core/lesson-bindings';
import {lessonProgram} from '@/core/lesson-program';
import {projectRelation} from './lesson-projections';
import {spokenRelation} from './lesson-semantics';
import {visualMeaningIssues} from '@/core/lesson-claims';
import type {GenerateH5Input} from './h5-generator';

it('rejects swapped side labels even if both diagonals have the correct length',()=>{
  const speech='AB dài 7 cm, BC bằng 24 cm.';
  const rows=[['text',10,300,'A'],['text',450,300,'B'],['text',450,100,'C'],
    ['text',230,350,'24 cm'],['text',501,200,'7 cm']];
  expect(()=>checkDimensionLabels(rows,speech)).toThrow(/AB/);
  rows[3][3]='7 cm'; rows[4][3]='24 cm';
  expect(()=>checkDimensionLabels(rows,speech)).not.toThrow();
});

it.each([[7,24,60],[8,6,20],[9,12,36]])('fits labels and geometry from the same dimensions %s by %s',(a,b,h)=>{
  const source='Hình hộp chữ nhật có đáy '+a+' cm × '+b+' cm và chiều cao '+h+' cm. Tính đường chéo.';
  const beat={title:'Góc vuông ở mặt đáy',narration:'Hình chữ nhật ABCD có AB vuông góc với BC.'};
  const program=lessonProgram(source,[beat]);
  expect(program.shots[0]?.view).toBe('base-plane');
  const view=projectRelation({beat,lessonPrompt:source} as GenerateH5Input,'base-plane',program.values,[])!;
  const labels=view.layers.flat().filter(row=>row[0]==='text');
  const point=(name:string)=>labels.find(row=>row[3]===name)!;
  const [ab,bc]=view.layers.flat().filter(row=>row[0]==='line'&&['accent','teal'].includes(String(row[5])));
  expect((Number(ab[3])-Number(ab[1]))/(Number(bc[2])-Number(bc[4]))).toBeCloseTo(a/b);
  expect(point(a+' cm')[2]).toBeGreaterThan(Number(point('B')[2]));
  expect(point(b+' cm')[1]).toBeGreaterThan(Number(point('C')[1]));
});

it('requires actual speech evidence and never treats a negation as an edge',()=>{
  const beam=(narration:string)=>spokenRelation({beat:{narration},varietyPlan:{teachingDesign:{model:{representation:'directed-flow'}}}} as GenerateH5Input,['Ba bước']);
  expect(beam('Máy chủ gửi dữ liệu đến thiết bị.')?.transfer?.to).toBe('thiết bị');
  expect(beam('Máy chủ không gửi dữ liệu đến thiết bị.')).toBeUndefined();
  expect(visualMeaningIssues(['Hai ô giao tử mang alen a của mỗi cây Aa.'])).toHaveLength(1);
  expect(visualMeaningIssues(['Mỗi bên góp một giao tử mang alen a.'])).toHaveLength(0);
});

import {compileLessonScene} from './lesson-scene';

it('rebuilds an owned relation from the cited passage even if the model supplies a different diagram',()=>{
  const sourceExcerpt='Hình hộp chữ nhật có đáy 8 cm × 6 cm và chiều cao 20 cm. Tính đường chéo.';
  const beat={title:'Góc vuông ở mặt đáy',narration:'Hình chữ nhật ABCD có AB vuông góc với BC.'};
  const input={beat,groundingMode:'strict-source',lessonPrompt:sourceExcerpt.replace('8 cm','7 cm'),sourceExcerpt,
    fullSourceText:'Chương hai. '+sourceExcerpt,disableInteractiveControls:true} as GenerateH5Input;
  const html=compileLessonScene(JSON.stringify({steps:['Đáy ABCD','Góc vuông','Nối AC'],layers:[
    [['text',300,200,'Sai cạnh 77 cm','ink',30]]]}),input);
  expect(html).toContain('8 cm');
  expect(html).toContain('6 cm');
  expect(html).not.toContain('77 cm');
});

it('does not print a false equality for rounded currents or an inconsistent force balance',()=>{
  const input={beat:{title:'',narration:''}} as GenerateH5Input;
  expect(projectRelation(input,'branch-sum',{i1:1/3,i2:2/3,current:1},[])).toBeUndefined();
  expect(projectRelation(input,'pivot-check',{Ay:10,span:8,at:3,load:16,momentB:70},[])).toBeUndefined();
});

it('keeps a prediction separate from the later computed proportions',()=>{
  const source='A quy định hoa đỏ trội hoàn toàn so với a quy định hoa vàng. Phép lai Aa × Aa, hai loại giao tử có xác suất bằng nhau và kết hợp độc lập.';
  const beat={title:'Dự đoán phép lai',narration:'Lai Aa với Aa, tỷ lệ kiểu hình có chắc chắn không?'};
  const p=lessonProgram(source,[beat,{title:'Tỷ lệ kiểu hình',narration:'Kiểu hình hoa đỏ 75%, hoa vàng 25%.'}]);
  expect(p.shots.map(s=>s?.view)).toEqual(['parent-cross','phenotype']);
  const input={lessonPrompt:source,beat} as GenerateH5Input;
  expect(JSON.stringify(projectRelation(input,'parent-cross',p.values,[]))).not.toContain('%');
  const colors=JSON.stringify(projectRelation(input,'phenotype',p.values,[]));
  expect(colors).toContain('#e02838');
  expect(colors).toContain('#facc15');
});

it('binds an unquoted specimen to its role and foreground, without adding poster decorations',()=>{
  const input={lessonPrompt:'Chỉ có hai cấp chữ trên nền trắng. Độ tương phản chữ trong poster.',
    h5Mode:'opening-intro',beat:{title:'Poster tương phản hai cấp chữ',
    narration:'Tiêu đề Hạ vàng màu đen và chú thích Đi bộ màu #CCCCCC. Có rõ không?'}} as GenerateH5Input;
  const html=compileLessonScene(JSON.stringify({steps:['Nền trắng','Tiêu đề','Chú thích']}),input);
  expect(html).toContain('>Hạ vàng</div>');
  expect(html).toContain('>Đi bộ</div>');
  expect(html).not.toContain('class="print-mark"');
});

it('recovers a named caption when the next utterance changes its colour without quotes',()=>{
  const beat:GenerateH5Input['beat']={id:'b',visualMode:'h5-scene',focusX:0.5,focusY:0.5,zoomFrom:1,zoomTo:1,annotations:[],durationMs:12000,title:'Kiểm tra lại poster',narration:'Chỉ đổi Ngày hội từ #CCCCCC sang #595959. Giữ tiêu đề màu đen.'};
  const input={domain:'Thiết kế',projectTitle:'Mẫu chữ',aspectRatio:'16:9',lessonPrompt:'Thiết kế poster có hai cấp chữ trên nền trắng. So độ tương phản màu chữ.',
    groundingMode:'open-knowledge',beat,sequence:[{...beat,id:'a',title:'Tên poster',narration:'Tiêu đề Mùa hạ màu đen và chú thích Ngày hội màu #CCCCCC.'},beat],beatIndex:1} satisfies GenerateH5Input;
  const html=compileLessonScene(JSON.stringify({steps:['Trước','Sau','Giữ tiêu đề']}),input);
  expect(html).toContain('>Ngày hội</div>');
  expect(html).toContain('>Mùa hạ</div>');
  expect(html).not.toContain('>Aa</div>');
});
