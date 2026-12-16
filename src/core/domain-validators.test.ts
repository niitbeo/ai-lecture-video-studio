import { describe, expect, it } from 'vitest';
import {
  computeBoqTotals,
  computeNpvIrr,
  computeRebarSection,
  computeRevParMetrics,
  computeSecondOrderStepMetrics,
  computeTourCosting,
  computeWcagContrast,
  rgbToCmyk,
  solveCpmSchedule,
  validateKitchenTriangle,
  validateLedgerBalance,
} from '@/core/domain-validators';

describe('Deterministic Domain Validators (Design, Interior, Accounting, Construction CPM)', () => {
  it('computes exact W3C WCAG 2.1 contrast ratios and grades', () => {
    const aaa = computeWcagContrast('#0F172A', '#FFFFFF');
    expect(aaa.ratio).toBeGreaterThan(17);
    expect(aaa.grade).toBe('AAA');
    expect(aaa.passNormalText).toBe(true);

    const aa = computeWcagContrast('#FFFFFF', '#1D4ED8');
    expect(aa.ratio).toBeGreaterThan(6.5);
    expect(aa.passNormalText).toBe(true);

    const fail = computeWcagContrast('#94A3B8', '#FFFFFF');
    expect(fail.ratio).toBeLessThan(3.0);
    expect(fail.grade).toBe('FAIL');
    expect(fail.passNormalText).toBe(false);
  });

  it('converts RGB to exact CMYK print percentages', () => {
    expect(rgbToCmyk({ r: 0, g: 0, b: 0 })).toEqual({ c: 0, m: 0, y: 0, k: 100 });
    expect(rgbToCmyk({ r: 255, g: 255, b: 255 })).toEqual({ c: 0, m: 0, y: 0, k: 0 });
    expect(rgbToCmyk({ r: 0, g: 255, b: 255 })).toEqual({ c: 100, m: 0, y: 0, k: 0 });
    expect(rgbToCmyk({ r: 234, g: 88, b: 12 })).toEqual({ c: 0, m: 62, y: 95, k: 8 });
  });

  it('validates NKBA/Neufert Kitchen Work Triangle perimeter in meters', () => {
    const good = validateKitchenTriangle(
      { x: 520, y: 530 },
      { x: 2250, y: 470 },
      { x: 3730, y: 1940 },
    );
    expect(good.pass).toBe(true);
    expect(good.perimeterM).toBeGreaterThanOrEqual(3.6);
    expect(good.perimeterM).toBeLessThanOrEqual(7.9);

    const tooTight = validateKitchenTriangle(
      { x: 0, y: 0 },
      { x: 900, y: 0 },
      { x: 900, y: 900 },
    );
    expect(tooTight.pass).toBe(false);
  });

  it('validates double-entry accounting ledger balance (Total Debit === Total Credit)', () => {
    const ok = validateLedgerBalance([
      { account: '111', debit: 800 },
      { account: '511', credit: 800 },
      { account: '632', debit: 480 },
      { account: '156', credit: 480 },
    ]);
    expect(ok.balanced).toBe(true);
    expect(ok.totalDebit).toBe(1280);
    expect(ok.totalCredit).toBe(1280);

    const bad = validateLedgerBalance([
      { account: '111', debit: 800 },
      { account: '511', credit: 750 },
    ]);
    expect(bad.balanced).toBe(false);
    expect(bad.diff).toBe(50);
  });

  it('solves CPM critical path accurately and rejects cyclic graphs', () => {
    const res = solveCpmSchedule([
      { id: 'A', name: 'Đào móng', dur: 4, deps: [] },
      { id: 'B', name: 'Đài móng', dur: 3, deps: ['A'] },
      { id: 'C', name: 'Thép hình', dur: 5, deps: ['A'] },
      { id: 'D', name: 'Dựng khung', dur: 4, deps: ['B', 'C'] },
      { id: 'E', name: 'Hoàn thiện', dur: 3, deps: ['D'] },
    ]);
    expect(res.validDag).toBe(true);
    expect(res.totalDuration).toBe(16);
    expect(res.criticalPath).toEqual(['A', 'C', 'D', 'E']);
    const taskB = res.tasks.find((t) => t.id === 'B')!;
    expect(taskB.float).toBe(2);
    expect(taskB.critical).toBe(false);

    const cyclic = solveCpmSchedule([
      { id: 'X', dur: 2, deps: ['Y'] },
      { id: 'Y', dur: 3, deps: ['X'] },
    ]);
    expect(cyclic.validDag).toBe(false);
  });

  it('computes exact TCVN 5574 RC beam rebar area As, effective depth h0, and reinforcement ratio μ%', () => {
    // 4Ø20 in 300x600 beam, cover 25mm, stirrup Ø8 -> As = 4 * pi * 100 = 1256.6 mm², a = 43mm, h0 = 557mm
    const ok = computeRebarSection({
      bMm: 300,
      hMm: 600,
      coverMm: 25,
      stirrupD: 8,
      bottomBars: { n: 4, d: 20 },
      topBars: { n: 2, d: 16 },
    });
    expect(ok.asBotMm2).toBeCloseTo(1256.6, 1);
    expect(ok.asTopMm2).toBeCloseTo(402.1, 1);
    expect(ok.aMm).toBe(43);
    expect(ok.h0Mm).toBe(557);
    expect(ok.muPct).toBeCloseTo(0.75, 2);
    expect(ok.status).toBe('OK');

    // Under-reinforced brittle failure check (< 0.10%)
    const low = computeRebarSection({
      bMm: 500,
      hMm: 900,
      bottomBars: { n: 2, d: 10 },
    });
    expect(low.status).toBe('LOW');

    // Over-reinforced compression crushing check (> 2.50%)
    const high = computeRebarSection({
      bMm: 200,
      hMm: 300,
      bottomBars: { n: 6, d: 25 },
    });
    expect(high.status).toBe('HIGH');
  });

  it('computes exact Construction BOQ quantities, subtotal, VAT, and grand total', () => {
    const res = computeBoqTotals(
      [
        { code: 'AF.112', name: 'Bê tông đài móng', l: 2.4, w: 2.4, h: 0.9, count: 6, unitPrice: 1580000 },
        { code: 'AF.611', name: 'Cốt thép móng', qty: 3.5, unitPrice: 20000000 },
      ],
      8,
    );
    expect(res.items[0].qty).toBe(31.1);
    expect(res.items[0].amount).toBe(49138000);
    expect(res.items[1].amount).toBe(70000000);
    expect(res.subtotal).toBe(119138000);
    expect(res.vatAmount).toBe(9531040);
    expect(res.grandTotal).toBe(128669040);
  });

  it('computes exact Corporate Finance NPV, IRR, and Payback period', () => {
    const res = computeNpvIrr([-1000, 320, 380, 420, 460], 10);
    // PV = -1000 + 320/1.1 + 380/1.21 + 420/1.331 + 460/1.4641 = +234.67
    expect(res.npv).toBeCloseTo(234.67, 1);
    expect(res.irrPct).not.toBeNull();
    expect(res.irrPct!).toBeGreaterThan(19);
    expect(res.irrPct!).toBeLessThan(21);
    expect(res.paybackYears).toBeCloseTo(2.71, 2);
  });

  it('computes exact Hotel Revenue Management Occupancy%, ADR, and RevPAR === ADR × Occ%', () => {
    const m = computeRevParMetrics(120, 96, 240_000_000);
    expect(m.occupancyPct).toBe(80);
    expect(m.adr).toBe(2_500_000);
    expect(m.revpar).toBe(2_000_000);
    expect(Math.round((m.adr * m.occupancyPct) / 100)).toBe(m.revpar);
  });

  it('computes exact Tour Operator Net, Gross, FOC spread, Profit, and Break-Even pax', () => {
    const t = computeTourCosting(20, 1, 15, [
      { name: 'Xe + HDV', mode: 'fixed', cost: 18_500_000 },
      { name: 'KS + Ăn + Vé', mode: 'per-pax', cost: 2_850_000 },
    ]);
    // Total net = 18.5M + 2.85M * 21 = 78.35M -> / 20 = 3,917,500
    expect(t.netPerPax).toBe(3_917_500);
    expect(t.grossPerPax).toBe(Math.round(3_917_500 * 1.15));
    expect(t.totalProfit).toBe((t.grossPerPax - t.netPerPax) * 20);
    expect(t.breakEvenPax).toBeGreaterThan(10);
    expect(t.breakEvenPax).toBeLessThanOrEqual(20);
  });

  it('computes exact Control Systems 2nd-order step response overshoot Mp% and settling time Ts', () => {
    // Classic underdamped ζ = 0.5, ωn = 2 rad/s -> Mp = exp(-pi*0.5/sqrt(0.75)) = 16.30%, last ±2% crossing at t ≈ 4.038 s
    const u = computeSecondOrderStepMetrics(2, 0.5);
    expect(u.dampingClass).toBe('underdamped');
    expect(u.overshootPct).toBeCloseTo(16.3, 1);
    expect(u.settlingTime2PctSec).toBeCloseTo(4.038, 3);
    expect(u.peakTimeSec).not.toBeNull();

    // Critically damped ζ = 1.0 -> Mp = 0%
    const c = computeSecondOrderStepMetrics(4, 1.0);
    expect(c.dampingClass).toBe('critically-damped');
    expect(c.overshootPct).toBe(0);
    expect(c.settlingTime2PctSec).toBeCloseTo(5.83392 / 4, 5);
    const overdamped = computeSecondOrderStepMetrics(1, 2);
    expect(overdamped.dampingClass).toBe('overdamped');
    expect(overdamped.settlingTime2PctSec).toBeCloseTo(14.8779, 3);
    expect(computeSecondOrderStepMetrics(1, 0).settlingTime2PctSec).toBe(Infinity);
    expect(() => computeSecondOrderStepMetrics(0, 1)).toThrow(RangeError);
  });
});

it('returns a real critical path under ties, zero milestones and a permutation of tasks',()=>{
 const rows=[{id:'Z',dur:0,deps:['L','R']},{id:'R',dur:1,deps:['A']},{id:'A',dur:.5},{id:'L',dur:1,deps:['A']}];
 for(const tasks of [rows,[...rows].reverse()]){
  const result=solveCpmSchedule(tasks);
  expect(result.validDag).toBe(true);expect(result.totalDuration).toBe(1.5);
  expect(result.criticalPath).toEqual(['A','L','Z']);
  expect(result.tasks.filter(t=>t.critical)).toHaveLength(4);
 }
 for(const tasks of [[{id:'x',dur:2,deps:['?']}],[{id:'x',dur:1},{id:'x',dur:2}],[{id:'A',dur:-1}]])
  expect(solveCpmSchedule(tasks).validDag).toBe(false);
});

describe('Chiết tính theo tổng chi phí của đoàn', () => {
  it('subtracts actual group cost and rounds the quoted per-pax selling price once', () => {
    const items = [{name:'Xe',mode:'fixed' as const,cost:100},{name:'Vé',mode:'per-pax' as const,cost:20}];
    expect(computeTourCosting(3,0,25,items)).toEqual({netPerPax:160/3,grossPerPax:67,totalProfit:41,breakEvenPax:3});
    expect(computeTourCosting(4,0,0,[{...items[0],cost:1},items[1]])).toEqual({netPerPax:20.25,grossPerPax:20,totalProfit:-1,breakEvenPax:null});
    expect(() => computeTourCosting(0,0,25,items)).toThrow();
  });
});
