import {it,expect} from 'vitest';
import {planEpisodeVisualVariety} from '../episode-visual-variety';
import {resolveDomainSkillPack,buildScopedStoryboardCatalog,sanitizeBeatVisualPlan} from './resolver';
import {DOMAIN_SKILL_PACK_LIST} from './packs';

const beat=(title:string,id='a')=>({id,title,narration:title,visualMode:'h5-scene' as const});

it.each([
  ['Lập trình','Thuật toán sắp xếp nổi bọt mảng số','AlgoViz.arraySort'],
  ['Y khoa','Điện tâm đồ ECG nhịp xoang','BioMedViz.ecgMonitor'],
  ['Hóa học','Mô hình Bohr nguyên tử hydro','ChemViz.bohrAtom'],
  ['Đại cương','Tổng Riemann xấp xỉ tích phân','MathViz.plotRiemannSum'],
  ['Lịch sử','Ba mốc sự kiện trên trục năm 1905, 1908 và 1912','EditorialViz.timeline'],
  ['Điện tử','Dạng sóng điện áp trên dao động ký','PhysicsViz.oscilloscope'],
  ['Xây dựng','Mặt cắt cốt thép dầm bê tông','CivilViz.rebarSection'],
  ['Quản lý dự án','Tiến độ dự án trên đường găng CPM','ProjectViz.cpmGantt'],
  ['Thiết kế đồ họa','Điểm neo đường cong Bézier','DesignViz.bezierLab'],
  ['Ngoại ngữ','Tiếng Anh chia động từ bất quy tắc theo ngôi','LangViz.conjugationBoard'],
  ['Kế toán','Định khoản tài khoản chữ T 500 triệu','FinanceViz.tAccountLedger'],
  ['Du lịch','Bàn tiệc nhà hàng fine dining','HospitalityViz.tableSetting'],
  ['Vật lý','Hiệu vận tốc hai vectơ vận tốc cùng chiều','PhysicsViz.vectorDiagram'],
])('routes %s using the model, not the faculty name alone',(domain,title,method)=>{
  const pack=resolveDomainSkillPack({domain,projectTitle:title});
  expect(pack.allowedEngines).toContain(method);
  expect(planEpisodeVisualVariety([beat(title)],[],{domain})[0].teachingDesign?.engine).toBe(method);
});

it('resolves legacy methods without advertising them and keeps unrelated disciplines isolated',()=>{
  const pack=resolveDomainSkillPack({domain:'Điện tử'});
  expect(sanitizeBeatVisualPlan({visualPrimitive:'PhysicsViz.circuitSim'},pack)?.visualPrimitive).toBe('PhysicsViz.circuit');
  for(const p of DOMAIN_SKILL_PACK_LIST){
    expect(buildScopedStoryboardCatalog(p)).not.toMatch(/circuitSim|grammarCompare|sortingBars|functionPlot/);
    expect(p.allowedEngines.filter(id=>p.forbiddenEngines.includes(id))).toEqual([]);
  }
  expect(resolveDomainSkillPack({domain:'Đại cương'}).allowedEngines).not.toContain('BioMedViz.ecgMonitor');
  const trap={...beat('Kết nối máy chủ thu thập điện tâm đồ ECG'),engineHint:'BioMedViz.ecgMonitor'};
  const plan=planEpisodeVisualVariety([trap],[],{domain:'CNTT'})[0];
  expect(plan.teachingDesign?.engine).not.toBe(trap.engineHint);
  expect(plan.preferredSimEngine).not.toBe(trap.engineHint);
});

it('uses an applicable specialist preference to break a tie and never rotates into unrelated dialogue',()=>{
  const a={...beat('Tiếng Anh chia động từ bất quy tắc theo ngôi và ghép câu'),engineHint:'LangViz.legoSentence'};
  const [first,next]=planEpisodeVisualVariety([a,beat('Tiếng Anh ghép câu với trợ từ did','b')],[],{domain:'Ngoại ngữ'});
  expect(first.teachingDesign?.engine).toBe(a.engineHint);
  expect(next.teachingDesign?.engine).toBe('custom-svg-metaphor');
});

it.each([
  ['Kiến trúc','Đo bản vẽ tỉ lệ 1:100 bằng đường kích thước','SketchViz.drawDimensionLine'],
  ['Kinh tế','Đồ thị giao điểm hòa vốn của doanh thu và chi phí','MathViz.plotFunction'],
  ['Vật lý','Giao điểm trên đồ thị vị trí theo thời gian','MathViz.plotFunction'],
])('selects a tool for the specific drawing task in %s',(domain,title,method)=>{
  const [plan]=planEpisodeVisualVariety([beat(title)],[],{domain,lessonPrompt:title});
  expect(plan.teachingDesign?.engine).toBe(method);
  expect(plan.forbiddenSimEngines).not.toContain(method);
});

it('does not assign a symmetric beam model to an eccentric load',()=>{
  const title='Dầm chịu tải lệch tâm, tính mô-men uốn';
  const [plan]=planEpisodeVisualVariety([{...beat(title),engineHint:'PhysicsViz.beamStress'}],[],{domain:'Xây dựng',lessonPrompt:title});
  expect([plan.preferredSimEngine,plan.teachingDesign?.engine]).not.toContain('PhysicsViz.beamStress');
});

it('keeps operation counts distinct from a trace of the same search algorithm',()=>{
  const brief='Tìm kiếm nhị phân trên mảng tăng';
  const chart={...beat('So sánh số lần kiểm tra trên cùng mảng'),narration:brief+' cần 2 phép so sánh.',visualConcept:'Biểu đồ cột nhóm',sceneKind:'data-chart' as const};
  const [comparison,trace]=planEpisodeVisualVariety([chart,beat('Chạy từng dòng tìm kiếm nhị phân và theo dõi biến trong mảng','trace')],[],{domain:'CNTT',lessonPrompt:brief});
  expect(comparison.teachingDesign?.engine).not.toBe('AlgoViz.codeStepper');
  expect(trace.teachingDesign?.engine).toBe('AlgoViz.codeStepper');
});

it('keeps a sentence construction exercise out of the SQL join path',()=>{
  const b={...beat('Tiếng Anh – ghép câu phủ định'),engineHint:'LangViz.legoSentence',
    visualConcept:'Ghép Lego ngữ pháp. Hàng khối hiển thị chủ ngữ và động từ.'};
  const [plan]=planEpisodeVisualVariety([b],[],{domain:'Ngoại ngữ'});
  expect(plan.teachingDesign?.operation).not.toMatch(/^relational-/);
  expect(plan.teachingDesign?.engine).toBe('LangViz.legoSentence');
});
