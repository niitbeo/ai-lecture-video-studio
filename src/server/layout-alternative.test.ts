import {it,expect,vi} from 'vitest';
import {planEpisodeVisualVariety,enforceStageShellInHtml,reflowRepeatedWidget} from '@/core/episode-visual-variety';
import {diversifyHtmlLayout} from './layout-alternative';

const wrapper='<div><div><h1>A</h1></div><div><div></div><div></div></div></div>';
const comparison='<section><article><p>A</p></article><article><p>B</p></article></section>';
const beat={id:'a',title:'Tiếng Anh chia động từ bất quy tắc',visualMode:'h5-scene' as const,narration:'Bảng chia động từ tiếng Anh'};
const plan=planEpisodeVisualVariety([{...beat,id:'b',title:'Ví dụ',narration:'Câu gốc',h5Html:wrapper},beat])[1];
const first={h5Html:wrapper.replace('A','B'),usedFallback:false,usage:{provider:'test',model:'test',createdAt:'',inputTokens:3,outputTokens:2,totalTokens:5,costUsd:1,costVnd:25000}};
const distinct=async()=>undefined;

it('redraws a repeated HTML layout once and preserves the subject and cost of both calls',async()=>{
  const result=await diversifyHtmlLayout(first,plan,async next=>{
    expect(next.teachingDesign?.engine).toBe('LangViz.conjugationBoard');
    expect(next.teachingDesign?.directiveVi).toContain('Thay đổi tổ chức không gian');
    return {...first,h5Html:comparison};
  },distinct);
  expect(result.h5Html).toBe(comparison);
  expect(result.usage).toMatchObject({totalTokens:10,inputTokens:6,costUsd:2,costVnd:50000});
});
it('keeps accepted content on ambiguous markup, real repeat or provider error and skips deliberate continuity',async()=>{
  const generate=vi.fn(async()=>({...first,h5Html:comparison}));
  const keep=await diversifyHtmlLayout(first,plan,generate,async()=>({beatId:'b'}));
  expect(keep.h5Html).toBe(first.h5Html);
  expect(keep.warningVi).toBeTruthy();
  await diversifyHtmlLayout(first,{...plan,continuityFromBeatId:'b'},generate,distinct);
  expect(generate).toHaveBeenCalledTimes(1);
  const failed=await diversifyHtmlLayout(first,plan,async()=>{throw Error('offline')},distinct);
  expect(failed.h5Html).toBe(first.h5Html);
  expect(failed.warningVi).toBeTruthy();
});

it('keeps a plugin and the caption intact when moving the repeated stack to a side panel',()=>{
  const html='<body><div class="h5-stage" data-shell="journey-timeline"><div class="h5-hdr"><h1>Title</h1></div><div class="h5-body"><div class="st-timeline" id="sim"></div><div class="st-caption">Use <strong>go</strong></div></div></div><script>LangViz.conjugationBoard("#sim",opts)</script></body>';
  const [_,p]=planEpisodeVisualVariety([{...beat,id:'b',h5Html:html},beat]);
  const result=enforceStageShellInHtml(html,p);
  expect(result).toContain('data-shell="sim-left-notes-right"');
  expect(result).toContain('<section class="h5-sim-pane" aria-label="Minh họa"><div class="st-timeline" id="sim"></div>');
  expect(result).toContain('<section class="h5-notes-pane" aria-label="Giải thích"><div class="st-note"><div class="st-caption">Use <strong>go</strong>');
  expect(result).toContain('<script>LangViz.conjugationBoard("#sim",opts)</script>');
  expect(reflowRepeatedWidget(result,p)).toBe(result);
  expect(reflowRepeatedWidget(html,{...p,continuityFromBeatId:'b'})).toBe(html);
});

it('prefers breaking a local repetition while still rejecting an actual visual duplicate',async()=>{
  const comparison='<main><section><article><p>A</p></article><article><p>B</p></article></section></main>';
  const older=planEpisodeVisualVariety([{...beat,id:'older',h5Html:comparison},beat])[1];
  const mixed=planEpisodeVisualVariety([{...beat,id:'b',h5Html:wrapper},beat],[],{
    priorCompositions:older.priorCompositions,
  })[1];
  const redraw=async()=>({...first,h5Html:comparison});
  const result=await diversifyHtmlLayout(first,mixed,redraw,distinct);
  expect(result.h5Html).toBe(comparison);
  expect(result.warningVi).toContain('một bài khác');
  const rejected=await diversifyHtmlLayout(first,mixed,redraw,async()=>({beatId:'older'}));
  expect(rejected.h5Html).toBe(first.h5Html);
});
