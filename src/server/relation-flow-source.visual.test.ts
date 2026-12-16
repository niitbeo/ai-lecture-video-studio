import {afterAll,expect,it} from 'vitest';
import {citedRelations,relationSource,sourceRelationScene} from '@/core/relation-flow-source';
import {verifyH5InBrowser,closeBrowserH5Verifier} from './browser-h5-verifier';

const source='Thực thể: Bản nháp | Soát nguồn | Bản in\nTừ | Đến | Quan hệ\nSoát nguồn | Bản nháp | Yêu cầu sửa\nSoát nguồn | Bản in | Duyệt in';
it('preserves isolated entities, direction and link annotations from the cited page',()=>{
  expect(relationSource('Thực thể: A | B\nLiên kết: không có')).toEqual({nodes:['A','B'],edges:[]});
  expect(relationSource(source.replace('Soát nguồn | Bản in | Duyệt in','Soát nguồn | C | Duyệt in'))).toEqual({invalid:true});
  expect(citedRelations(source.replace('Duyệt in','In ngay'),source)).toEqual(relationSource(source));
});
afterAll(closeBrowserH5Verifier);
it.skipIf(process.env.H5_VISUAL_REGRESSION!=='1')('rejects reversed, mislabeled or displaced arrows after seeking in both frame sizes',async()=>{
  const ref=relationSource(source)!;
  for(const engine of ['MetaphorViz.flowGraph','MetaphorViz.entityFlow']){
    const html=sourceRelationScene(engine,'Luồng biên tập',ref)!;
    for(const [caseName,scene] of [
      ['correct',html],
      ['wrong end',html.replace('"from":"Soát nguồn","to":"Bản nháp"','"from":"Bản nháp","to":"Soát nguồn"')],
      ['wrong action',html.replace('Yêu cầu sửa','Đã duyệt')],
      ['moved after drawing',html.replace('p=>graph.setProgress(p)',"p=>{graph.setProgress(p);document.querySelector('[data-relation-edge]').setAttribute('transform','translate(33 37)')}")],
    ]){
      const audit=await verifyH5InBrowser({html:scene,expectedRelations:ref,checkBothAspectRatios:true,forceRun:true,themeId:'cream-editorial',beatDurationMs:18000});
      expect(audit.skipped).not.toBe(true);
      if(caseName==='correct')expect(audit.ok,engine+JSON.stringify(audit.issues)).toBe(true);
      else expect(new Set(audit.issues.filter(i=>i.code==='VENDOR_CONTRACT_ERROR').map(i=>i.viewport)),caseName).toEqual(new Set(['16:9','9:16']));
    }
  }
},90000);

it('embeds both offline icon catalogs before mounting a single entityFlow scene',async()=>{
  const {resolveRequiredVendorSpecs}=await import('@/core/vendor-registry');
  const ids=resolveRequiredVendorSpecs('MetaphorViz.entityFlow(target, options)').map(s=>s.id);
  expect(ids).toEqual(expect.arrayContaining(['tech-icons','domain-icons','metaphor']));
  expect(ids.indexOf('tech-icons')).toBeLessThan(ids.indexOf('metaphor'));
  expect(ids.indexOf('domain-icons')).toBeLessThan(ids.indexOf('metaphor'));
});
