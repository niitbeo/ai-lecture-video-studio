import {describe,it,expect} from 'vitest';
import {auditEpisodeCompositions, fingerprintH5Composition, compositionSimilarity, findCandidateSvgRepeat} from './visual-composition';
import {planEpisodeVisualVariety,auditH5VarietyCompliance} from './episode-visual-variety';
import {resolveAutomaticAppearance} from './automatic-appearance';
import {lectureReviewContent} from './lecture-review';
import {createStarterReelProject} from './video-dsl';
const html=(label='A',color='#047857')=>`<html><body><main data-shell="anything"><svg viewBox="0 0 600 300"><rect x="10" y="100" width="150" height="80" fill="${color}"/><path d="M160 140H230"/><rect x="230" y="100" width="150" height="80"/><path d="M380 140H450"/><rect x="450" y="100" width="140" height="80"/><text>${label}</text></svg></main></body></html>`;
const beat=(id:string)=>({id,title:`Ví dụ ${id}`,narration:'Giải thích một đại lượng trong bài.',visualMode:'h5-scene' as const});
describe('Presentation integrity',()=>{
 it('preserves chronological continuity when regenerating an earlier scene',()=>{
  const a={...beat('a'),h5Html:html()};
  const b={...beat('b'),h5Html:html('B'),visualContinuity:{fromBeatId:'a',reason:'Theo dõi cùng mô hình ở bước sau'}};
  expect(findCandidateSvgRepeat([a,b],a)).toBeUndefined();
  expect(findCandidateSvgRepeat([a,{...b,visualContinuity:undefined}],a)).toBeDefined();
 });
 it('finds duplicated authored geometry despite different color, labels and shell names',()=>{
  const a=fingerprintH5Composition(html())!,b=fingerprintH5Composition(html('B','#be123c').replace('anything','other-shell'))!;
  expect(compositionSimilarity(a,b)).toBe(1);
  const plan=planEpisodeVisualVariety([{...beat('a'),h5Html:html()},beat('b')])[1];
  expect(auditH5VarietyCompliance(html('B'),plan).violations.join()).toContain('LỖI LẶP CẤU TRÚC SVG');
 });
 it('detects same-wave siblings when both arrive, even though individual plans had no prior HTML',()=>{
  const original=[beat('a'),beat('b'),beat('c')];
  expect(planEpisodeVisualVariety(original)[1].priorCompositions).toEqual([]);
  const report=auditEpisodeCompositions(original.map((b,i)=>({...b,h5Html:html(String(i))})));
  expect(report.repeats.filter(r=>!r.intentional)).toHaveLength(3);
  expect(report.checked).toBe(3);
 });
 it('remembers actual geometry supplied by earlier nonpersisted client waves',()=>{
  const plans=planEpisodeVisualVariety([beat('a'),beat('b')],[],{renderedCompositions:{a:fingerprintH5Composition(html())!}});
  expect(auditH5VarietyCompliance(html('B'),plans[1]).ok).toBe(false);
 });
 it('excludes the regenerated scene itself and rejects invalid/future continuity links',()=>{
  const original=[{...beat('a'),h5Html:html(),visualContinuity:{fromBeatId:'b',reason:'future'}},beat('b')];
  const plans=planEpisodeVisualVariety(original,[],{regenerateBeatIndex:0});
  expect(plans[0].priorCompositions).toEqual([]);expect(plans[0].continuityFromBeatId).toBeUndefined();
 });
 it('allows an explicit sequence to retain its model while still detecting copies outside that sequence',()=>{
  const beats=[{...beat('a'),h5Html:html()},{...beat('b'),h5Html:html('B'),visualContinuity:{fromBeatId:'a',reason:'Giữ đồ thị để giải bước hai'}},{...beat('c'),h5Html:html('C'),visualContinuity:{fromBeatId:'b',reason:'Bước ba của cùng ví dụ'}},{...beat('d'),h5Html:html('D')}];
  const report=auditEpisodeCompositions(beats);
  expect(report.repeats.filter(r=>r.intentional)).toHaveLength(3);
  expect(report.repeats.filter(r=>!r.intentional)).toHaveLength(3);
  const plans=planEpisodeVisualVariety(beats.slice(0,3));
  expect(plans[1].stageShell).toBe(plans[0].stageShell);
  expect(plans[2].priorCompositions).toEqual([]);
  expect(plans[2].varietyPromptVi).toContain('TIẾP NỐI CÓ CHỦ ĐÍCH');
 });
 it('does not claim runtime canvas or tiny icons were verified and never hard-rejects generic HTML structure',()=>{
  expect(fingerprintH5Composition('<canvas></canvas><script>draw()</script>')).toBeUndefined();
  const cards='<main>'+Array.from({length:4},()=>'<div><h2>Heading</h2><p>text</p></div>').join('')+'</main>';
  const plans=planEpisodeVisualVariety([{...beat('a'),h5Html:cards},beat('b')]);
  expect(auditH5VarietyCompliance(cards,plans[1]).violations.join()).not.toContain('LỖI LẶP CẤU TRÚC SVG');
  expect(auditEpisodeCompositions([{...beat('x'),h5Html:'<canvas></canvas>'}]).unverifiedBeatIds).toEqual(['x']);
 });
 it('does not ignore parent transforms or accept malformed continuity metadata',()=>{
  const grouped=(x:number)=>html().replace('<rect x="10"',`<g transform="translate(${x},0)"><rect x="10"`).replace('</svg>','</g></svg>');
  expect(compositionSimilarity(fingerprintH5Composition(grouped(0))!,fingerprintH5Composition(grouped(100))!)).toBe(0);
  const invalid={...beat('b'),h5Html:html(),visualContinuity:{fromBeatId:'a',reason:undefined} as any};
  expect(auditEpisodeCompositions([{...beat('a'),h5Html:html()},invalid]).repeats[0].intentional).toBe(false);
 });
 it('does not mistake a genuinely different drawing for the same geometry',()=>{
  const circles='<svg>'+Array.from({length:5},(_,i)=>`<circle cx="${30+i*60}" cy="50" r="20"/>`).join('')+'</svg>';
  expect(compositionSimilarity(fingerprintH5Composition(html())!,fingerprintH5Composition(circles)!)).toBeLessThan(.92);
 });
 it('uses learning purposes and saves color choice instead of rotating it when other projects are created',()=>{
  const a=resolveAutomaticAppearance({title:'ĐẠO HÀM',domain:'Toán'});
  expect(a.artStyleId).toBe('classic-clean');
  expect(resolveAutomaticAppearance({title:'ĐẠO HÀM',domain:'Toán'})).toEqual(a);
  const topics=['Toán','Lập trình Python','Kiến trúc','Tài chính'];
  expect(new Set(topics.map(domain=>resolveAutomaticAppearance({domain}).artStyleId)).size).toBe(4);
  const plans=planEpisodeVisualVariety([beat('a'),{...beat('b'),title:'Thực hành'},beat('c')],[],{episodeOrdinal:7,preserveAppearance:true});
  expect(plans[1].teachingPurposeVi).toContain('Vận dụng');
  expect(plans.every(p=>!p.accentMoodVi)).toBe(true);
 });
 it('includes saved palette and intentional reuse in teacher-review invalidation without migrating legacy lessons',()=>{
  const legacy=createStarterReelProject();const old=lectureReviewContent(legacy);
  const updated={...legacy,...resolveAutomaticAppearance({title:legacy.title,domain:legacy.domain})};
  expect(lectureReviewContent(updated)).not.toBe(old);
  const next={...legacy,beats:legacy.beats.map((b,i)=>i===1?{...b,visualContinuity:{fromBeatId:legacy.beats[0].id,reason:'Giải tiếp ví dụ'}}:b)};
  expect(lectureReviewContent(next)).not.toBe(old);expect(lectureReviewContent(legacy)).toBe(old);
 });
 it('checks completed parallel outputs before saving and honors intentional continuity',()=>{
  const a={...beat('a'),h5Html:html()};
  expect(findCandidateSvgRepeat([a],{...beat('b'),h5Html:html('B')})?.previousBeatId).toBe('a');
  expect(findCandidateSvgRepeat([a],{...beat('b'),h5Html:html('B'),visualContinuity:{fromBeatId:'a',reason:'Theo dõi cùng mô hình ở trạng thái mới'}})).toBeUndefined();
 });

});
