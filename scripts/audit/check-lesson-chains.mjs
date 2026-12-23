import {join} from 'node:path';
import {readFileSync,statSync} from 'node:fs';
import assert from 'node:assert/strict';

// Fixed case identities prevent a different set of missing scenes from
// silently replacing the regression suite as the compiler evolves.
const alignment='01-4 02-3 02-4 02-5 03-1 03-2 03-5 05-2 06-2 06-6 09-1 09-2 11-4 11-5 11-6 12-1 12-2 12-5 14-3 14-4 14-5 14-6'.split(' ');
const expected='01-2 03-2 03-4 03-5 04-3 05-2 06-4 06-5 08-3 08-5 09-2 10-4 10-6 12-1 14-4 14-6'.split(' ');
const contracts='01-4 02-2 03-2 03-3 03-4 03-5 03-6 04-3 05-1 06-4 07-1 07-4 08-6 09-6 10-1 10-2 10-5 12-1 12-3 12-6'.split(' ');
export function checkLessonChains(root,sourceHash,current=false){
  const ids=current==='alignment'?alignment:current?contracts:expected;
  const report=JSON.parse(readFileSync(join(root,'visuals.json'),'utf8'));
  assert(sourceHash&&report.ok&&report.sourceHash===sourceHash&&!report.errors.length,'Chưa đạt bộ kiểm tra '+ids.length+' cảnh trên bản dựng hiện tại.');
  assert.deepEqual(report.reports.map(r=>r.id).sort(),ids);
  for(const row of report.reports){
    assert(!row.issues.length&&!row.pair?.repeat,row.id);
    assert.deepEqual(row.views.map(v=>v.ratio).sort(),['16:9','9:16']);
    for(const view of row.views){
      assert.deepEqual(view.frames.map(f=>f.phase),[.15,.55,.95,.55]);
      for(const [i,f] of view.frames.entries()){
        assert.equal(f.image,row.id+'-'+(view.ratio==='16:9'?960:540)+'-'+i+'.jpg');
        assert(f.art&&!f.art.small&&statSync(join(root,f.image)).size>0,f.image);
      }
      assert.equal(view.frames[1].text,view.frames[3].text,row.id);
    }
  }
  return ids.length;
}
