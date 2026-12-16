import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {describe,it,expect} from 'vitest';
function load(name:string,globalName:string):any {
 const context:any={window:{},console};vm.runInNewContext(fs.readFileSync(path.join(process.cwd(),'public/vendor',name),'utf8'),context);return context.window[globalName];
}
describe('independent numeric examples for public simulation helpers',()=>{
 const finance=load('finance-viz.js','FinanceViz'),hotel=load('hospitality-viz.js','HospitalityViz'),project=load('project-viz.js','ProjectViz');
 it('preserves a zero discount rate and distinguishes it from an omitted default',()=>{
  expect(finance.computeNpvIrr([-100,110],0)).toMatchObject({npv:10,ratePct:0,irrPct:10,pvs:[-100,110]});
  expect(finance.computeNpvIrr([-100,110],10).npv).toBe(0);
  expect(finance.computeNpvIrr([-100,110]).ratePct).toBe(10);
  for(const rate of [-100,-101,NaN,Infinity])expect(()=>finance.computeNpvIrr([-100,110],rate)).toThrow();
 });
 it('preserves sign changes and reports a single IRR only for a uniquely bracketed root',()=>{
  expect(finance.computeNpvIrr([-100,500],0)).toMatchObject({npv:400,irrPct:400,irrStatus:'unique'});
  expect(finance.computeNpvIrr([-100,10],0)).toMatchObject({npv:-90,irrPct:-90,irrStatus:'unique'});
  // -100(1+r)^2 + 230(1+r) - 132 = 0 gives r = 10% and 20%.
  expect(finance.computeNpvIrr([-100,230,-132],0)).toMatchObject({npv:-2,irrPct:null,irrStatus:'non-conventional'});
  for(const flows of [[],[-100,'?'],[-100,null],[-100,Infinity]]) {
   expect(()=>finance.computeNpvIrr(flows,0)).toThrow();
  }
 });
 it('keeps percentage units explicit, including one percent and zero ADR',()=>{
  for(const key of ['occPct','occupancyPct'])expect(hotel.computeRevPar({[key]:1,adr:100,totalRooms:100})).toMatchObject({occupancyPct:1,soldRooms:1,revpar:1,roomRevenue:100});
  expect(hotel.computeRevPar({occupancy:0.5,adr:100})).toMatchObject({occupancyPct:50,revpar:50});
  expect(hotel.computeRevPar({occPct:50,adr:0})).toMatchObject({adr:0,revpar:0,roomRevenue:0});
  expect(hotel.computeRevPar({totalRooms:100,soldRooms:50,roomRevenue:5000})).toMatchObject({adr:100,revpar:50,occupancyPct:50});
 });
 it('reports only hotel KPIs justified by the supplied figures and currency',()=>{
  expect(hotel.computeRevPar({totalRooms:8,soldRooms:4})).toMatchObject({
   occupancyPct:50, roomRevenue:null, adr:null, revpar:null,
  });
  expect(hotel.computeRevPar({occPct:25,adr:80})).toMatchObject({
   soldRooms:null, totalRooms:null, roomRevenue:null, revpar:20, unit:' đv tiền',
  });
  expect(hotel.computeRevPar({totalRooms:3,soldRooms:0,roomRevenue:0})).toMatchObject({adr:null,revpar:0});
  expect(hotel.computeRevPar({totalRooms:0,soldRooms:0,roomRevenue:0})).toMatchObject({adr:null,revpar:null,occupancyPct:null});
  const fractional=hotel.computeRevPar({totalRooms:3,soldRooms:2,occPct:66.7,roomRevenue:10,currency:'USD'});
  expect(fractional).toMatchObject({adr:5,unit:' USD'});
  expect(fractional.revpar).toBeCloseTo(10/3,12);
  expect(fractional.occupancyPct).toBeCloseTo(200/3,12);
  expect(hotel.computeRevPar({totalRooms:300,occPct:33,adr:10,roomRevenue:1000})).toMatchObject({soldRooms:null});
  expect(hotel.computeRevPar({totalRooms:3,occPct:67,adr:5,roomRevenue:10})).toMatchObject({soldRooms:2});
 });
 it('rejects invalid or conflicting reported hotel data',()=>{
  for(const input of [
   {totalRooms:4,soldRooms:3,occPct:25,adr:80},
   {totalRooms:4,soldRooms:3,adr:80,roomRevenue:300},
   {totalRooms:3,soldRooms:4},{soldRooms:1.5},{totalRooms:-1},{adr:''},{adr:null},{roomRevenue:Infinity},
   {occPct:50,occupancy:0.9},{occPct:120},{soldRooms:0,roomRevenue:1},
   {totalRooms:3,occPct:67,adr:5,roomRevenue:150},
  ]) expect(()=>hotel.computeRevPar(input)).toThrow(/RevPAR/);
 });
 it('computes a hand-worked diamond network, independent of input order; preserves zero-duration milestones',()=>{
  const tasks=[{id:'D',dur:1,deps:['B','C']},{id:'C',dur:3,deps:['A']},{id:'B',dur:5,deps:['A']},{id:'A',dur:2},{id:'M',dur:0,deps:['D']}];
  const result=project.solveCpm(tasks);expect(result.totalDuration).toBe(8);
  const byId=Object.fromEntries(result.tasks.map((t:any)=>[t.id,t]));
  expect(byId.C).toMatchObject({es:2,ef:5,ls:4,lf:7,float:2,critical:false});
  expect(byId.M).toMatchObject({dur:0,es:8,ef:8});
  expect([...result.criticalPath].sort()).toEqual(['A','B','D','M']);
 });
 it('rejects cycles, unknown predecessors, duplicates and invalid durations',()=>{
  for(const input of [[{id:'A',deps:['B']},{id:'B',deps:['A']}],[{id:'A',deps:['missing']}],[{id:'A'},{id:'A'}],[{id:'A',dur:-1}],[{id:'A',dur:Infinity}]])expect(()=>project.solveCpm(input)).toThrow();
  expect(project.solveCpm([{id:'__proto__',dur:2},{id:'B',dur:1,deps:['__proto__']}]).totalDuration).toBe(3);
 });
});
