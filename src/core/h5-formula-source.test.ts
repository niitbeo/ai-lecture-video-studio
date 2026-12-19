import {it,expect} from 'vitest';
import {applyH5FormulaEdits,hasH5DelimitedMath,replaceLatexInH5Html} from './h5-formula-source';
it('identifies delimited math in lesson text and ignores code samples and prices',()=>{
  for(const math of ['$0$','$-2$','\\(x\\)','\\[0\\]','$$x^2$$','$80-20=60\\text{ km/h}$','$2\\mathrm{ kg}$'])
    expect(hasH5DelimitedMath('<p>'+math+'</p>')).toBe(true);
  expect(hasH5DelimitedMath('<pre><code>$x$</code></pre><p>Giá $100 và $120.</p>')).toBe(false);
});
it('updates the selected literal without altering numbers or duplicate formulas elsewhere',()=>{
  const html='<p id="0">0</p><script>MathViz.renderTex("#a",0);MathViz.renderTex("#b",0)</script>';
  expect(replaceLatexInH5Html(html,'0','-2','b').html).toBe(html.replace('"#b",0','"#b","-2"'));
  const src='<p>$x$ và $y$, rồi $x$.</p>';
  expect(applyH5FormulaEdits(src,[
    {origTex:'x',nextTex:'y',inline:{left:'$',index:0,count:2}},
    {origTex:'y',nextTex:'z',inline:{left:'$',index:0,count:1}},
    {origTex:'x',nextTex:'-3',inline:{left:'$',index:1,count:2}},
  ])).toEqual({html:'<p>$y$ và $z$, rồi $-3$.</p>',applied:3});
  expect(replaceLatexInH5Html('<b id="a" data-tex="x"></b>','x','x < 2','a').html).toContain('data-tex="x &lt; 2"');
});

it('selects the installed formula renderer for sourced substitution exercises across faculties',async()=>{
  const {planTeachingDesign,auditTeachingOutput}=await import('./teaching-design');
  const {createStarterReelProject}=await import('./video-dsl');
  const beat={...createStarterReelProject().beats[0],title:'Trung bình cộng của hai số có dấu',narration:'Ta cộng hai số rồi chia tổng cho hai.',sourceExcerpt:'Ví dụ $m=1/2$ với hai số đã cho.',visualConcept:'',animationAction:''};
  const {sourceFormulaScene}=await import('./h5-formula-source');
  const recovered=sourceFormulaScene(beat.title,beat.sourceExcerpt)!;
  expect(recovered).toContain(' với hai số đã cho.');
  expect(auditTeachingOutput(recovered,beat,planTeachingDesign(beat,0,1,[])).ok).toBe(true);
  expect(planTeachingDesign(beat,0,1,[]).engine).toBe('MathViz.renderTex');
  expect(planTeachingDesign({...beat,title:'Thay số vào công thức tính chi phí'},0,1,[]).engine).toBe('MathViz.renderTex');
  expect(planTeachingDesign({...beat,sourceExcerpt:'Các khái niệm.'},0,1,[]).engine).not.toBe('MathViz.renderTex');
});
