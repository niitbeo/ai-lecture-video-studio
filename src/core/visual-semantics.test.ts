import {describe, expect, it} from 'vitest';
import {photoSourceFromId, createStarterReelProject} from './video-dsl';
import {representationIssues, visualRequirement} from './visual-semantics';
import {planEpisodeVisualVariety} from './episode-visual-variety';
import {sourceClaimIssues} from './source-validation';
import {buildBeatTruthAudit} from './truth-audit';

describe('Teaching intent and evidence', () => {
  it.each([
    ['Đồ thị độ tan theo nhiệt độ','xy','WaveViz.timing()'],
    ['Đặc tuyến điện áp Vout theo D','xy','WaveViz.timing()'],
    ['Đồ thị hàm số có bước nhảy','discontinuity','EChartsViz.line("#a", {categories:[0,1,1,2]})'],
    ['Biểu đồ mô-men bằng cộng tác dụng','superposition','MetaphorViz.nestedLayers()'],
    ['Áp lực dưới đáy móng','contact-pressure','PhysicsViz.beamStress()'],
  ])('rejects a mismatched model for %s',(title,kind,call)=>{
    const beat={id:'new',title,narration:title,visualMode:'h5-scene' as const};
    expect(visualRequirement(beat)?.kind).toBe(kind);
    expect(planEpisodeVisualVariety([beat])[0].teachingDesign?.operation).toBe(kind);
    expect(representationIssues(beat,'<div id="a"></div><script>'+call+'</script>')).toHaveLength(1);
  });
  it('distinguishes a time trace and a subnet step from a jump in a graph',()=>{
    for (const title of ['Đồ thị điện áp theo thời gian','Sơ đồ mạng con có bước nhảy 64']) {
      expect(visualRequirement({title,narration:title})).toBeUndefined();
    }
  });
  it('preserves old upload IDs and repairs stock photo metadata',()=>{
    expect(photoSourceFromId('pexels_123','wikimedia')).toBe('pexels');
    expect(photoSourceFromId('wiki_123','wikimedia')).toBe('wikimedia');
    expect(photoSourceFromId('pexels_123','upload')).toBe('upload');
    expect(photoSourceFromId('other','unknown')).toBeUndefined();
  });
  it('matches spoken unit aliases without losing the sign or prefix',()=>{
    expect(sourceClaimIssues('Vin = 12 V.', 'Đầu vào là 12 vôn.')).toEqual([]);
    for(const claim of ['-12 vôn','12 kV','12 W']) expect(sourceClaimIssues('Vin = 12 V.',claim).length).toBeGreaterThan(0);
  });
  it('does not treat a matching quote as evidence for a contrary number',()=>{
    const p=createStarterReelProject();
    const sourceExcerpt='Nguồn điện có điện áp 12 V trong suốt thí nghiệm.';
    const beat={...p.beats[0],sourceRef:'Trang 1',sourceExcerpt,narration:'Nguồn điện có điện áp 16 V.'};
    const asset={...p.assets[0],id:'lesson',name:'note',kind:'document' as const,mimeType:'text/plain',extractedText:'[Trang 1]\n'+sourceExcerpt};
    const check=buildBeatTruthAudit(beat,0,[asset]);
    expect(check.status).not.toBe('verified');
    expect(check.issues.some(i=>i.code==='SOURCE_CONFLICT')).toBe(true);
  });
});

it('keeps a numeric crossing on axes even if a rescue adds decorative SVG', () => {
  const beat = {title:'Đồ thị Doanh thu và Tổng chi phí', narration:'Hai đường cắt nhau tại 30 sản phẩm.'};
  const venn = '<svg><path d="M0 0L8 8"/></svg><script>EditorialViz.venn("#sim", {})</script>';
  expect(visualRequirement(beat)?.kind).toBe('xy');
  expect(representationIssues(beat,venn)).toHaveLength(1);
  expect(representationIssues(beat,'<script>EChartsViz.line("#plot",{})</script>')).toEqual([]);
  expect(representationIssues({title:'Giao của hai tập hợp',narration:'Biểu đồ Venn'},venn)).toEqual([]);
});
