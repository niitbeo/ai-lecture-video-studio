/**
 * Deterministic Domain Validators (Validator-in-the-Loop)
 *
 * Pure TypeScript mathematical solvers shared by tests, server-side H5 auditing,
 * and structured DSL validation — eliminating AI arithmetic, color contrast,
 * ergonomic dimension, and CPM scheduling hallucinations.
 */

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface CmykColor {
  c: number;
  m: number;
  y: number;
  k: number;
}

export interface WcagResult {
  ratio: number;
  grade: 'AAA' | 'AA' | 'AA Large' | 'FAIL';
  passNormalText: boolean;
  passLargeText: boolean;
}

export function parseHexColor(hex: string): RgbColor | null {
  const raw = String(hex || '').trim().replace(/^#/, '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  const n = parseInt(full, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function computeRelativeLuminance(rgb: RgbColor): number {
  const toLinear = (v: number) => {
    const c = Math.max(0, Math.min(255, v)) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

/** Exact W3C WCAG 2.1 contrast ratio between two HEX colors. */
export function computeWcagContrast(fgHex: string, bgHex: string): WcagResult {
  const fg = parseHexColor(fgHex);
  const bg = parseHexColor(bgHex);
  if (!fg || !bg) throw new TypeError('Cần màu sRGB dạng HEX 3 hoặc 6 chữ số.');
  const l1 = computeRelativeLuminance(fg);
  const l2 = computeRelativeLuminance(bg);
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  const grade: WcagResult['grade'] =
    ratio >= 7.0 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3.0 ? 'AA Large' : 'FAIL';
  return {
    ratio,
    grade,
    passNormalText: ratio >= 4.5,
    passLargeText: ratio >= 3.0,
  };
}

/** Exact RGB (0..255) -> CMYK (0..100%) conversion for print/graphic design lectures. */
export function rgbToCmyk(rgb: RgbColor): CmykColor {
  const rp = Math.max(0, Math.min(255, rgb.r)) / 255;
  const gp = Math.max(0, Math.min(255, rgb.g)) / 255;
  const bp = Math.max(0, Math.min(255, rgb.b)) / 255;
  const k = 1 - Math.max(rp, gp, bp);
  if (k >= 0.9999) return { c: 0, m: 0, y: 0, k: 100 };
  return {
    c: Math.round(((1 - rp - k) / (1 - k)) * 100),
    m: Math.round(((1 - gp - k) / (1 - k)) * 100),
    y: Math.round(((1 - bp - k) / (1 - k)) * 100),
    k: Math.round(k * 100),
  };
}

export interface Point2DMm {
  x: number;
  y: number;
}

export interface KitchenTriangleValidation {
  legsM: [number, number, number];
  perimeterM: number;
  pass: boolean;
  reasonVi: string;
}

/**
 * Validates the classic NKBA / Neufert Kitchen Work Triangle (Fridge – Sink – Stove) in mm.
 * Standard: each leg between 1.2m and 2.7m, total perimeter between 3.6m and 7.9m.
 */
export function validateKitchenTriangle(
  fridgeMm: Point2DMm,
  sinkMm: Point2DMm,
  stoveMm: Point2DMm,
): KitchenTriangleValidation {
  const d12 = Math.hypot(sinkMm.x - fridgeMm.x, sinkMm.y - fridgeMm.y) / 1000;
  const d23 = Math.hypot(stoveMm.x - sinkMm.x, stoveMm.y - sinkMm.y) / 1000;
  const d31 = Math.hypot(fridgeMm.x - stoveMm.x, fridgeMm.y - stoveMm.y) / 1000;
  const perimeterM = Math.round((d12 + d23 + d31) * 100) / 100;
  const legsM: [number, number, number] = [
    Math.round(d12 * 100) / 100,
    Math.round(d23 * 100) / 100,
    Math.round(d31 * 100) / 100,
  ];
  const pass = perimeterM >= 3.6 && perimeterM <= 7.9;
  const reasonVi = pass
    ? `Chu vi ${perimeterM.toFixed(2)}m đạt chuẩn nhân trắc học (3.6m – 7.9m).`
    : perimeterM < 3.6
      ? `Chu vi ${perimeterM.toFixed(2)}m quá chật (< 3.6m), dễ va chạm khi nấu.`
      : `Chu vi ${perimeterM.toFixed(2)}m quá rộng (> 7.9m), gây mỏi khi di chuyển.`;
  return { legsM, perimeterM, pass, reasonVi };
}

export interface LedgerEntry {
  account: string;
  debit?: number;
  credit?: number;
}

export interface LedgerBalanceResult {
  totalDebit: number;
  totalCredit: number;
  diff: number;
  balanced: boolean;
}

/** Deterministic Accounting Double-Entry Validator (Total Debit === Total Credit). */
export function validateLedgerBalance(entries: LedgerEntry[]): LedgerBalanceResult {
  let totalDebit = 0;
  let totalCredit = 0;
  for (const e of entries) {
    totalDebit += Number(e.debit) || 0;
    totalCredit += Number(e.credit) || 0;
  }
  const diff = Math.round((totalDebit - totalCredit) * 100) / 100;
  return {
    totalDebit: Math.round(totalDebit * 100) / 100,
    totalCredit: Math.round(totalCredit * 100) / 100,
    diff,
    balanced: Math.abs(diff) < 0.005,
  };
}

export interface CpmTaskInput {
  id: string;
  name?: string;
  dur: number;
  deps?: string[];
}

export interface CpmTaskSolved extends CpmTaskInput {
  es: number;
  ef: number;
  ls: number;
  lf: number;
  float: number;
  critical: boolean;
}

export interface CpmScheduleResult {
  validDag: boolean;
  totalDuration: number;
  criticalPath: string[];
  tasks: CpmTaskSolved[];
}

/** Deterministic CPM Forward/Backward Pass Solver with Cycle Detection. */
export function solveCpmSchedule(rawTasks: CpmTaskInput[]): CpmScheduleResult {
  const invalid:CpmScheduleResult = {validDag:false,totalDuration:0,criticalPath:[],tasks:[]};
  if (!Array.isArray(rawTasks) || rawTasks.some(t=>!t || t.id==null || !String(t.id).trim() || !Number.isFinite(t.dur) || t.dur<0 || (t.deps!==undefined && !Array.isArray(t.deps)))) return invalid;
  const map = new Map<string, CpmTaskSolved>();
  const tasks: CpmTaskSolved[] = rawTasks.map((t) => {
    const solved: CpmTaskSolved = {
      id: String(t.id).trim(),
      name: t.name ?? String(t.id),
      dur: t.dur,
      deps: [...new Set((t.deps ?? []).map(d=>String(d).trim()))],
      es: 0,
      ef: 0,
      ls: 0,
      lf: 0,
      float: 0,
      critical: false,
    };
    map.set(solved.id, solved);
    return solved;
  });

  if (map.size!==tasks.length || tasks.some(t=>t.deps!.some(id=>!map.has(id)))) return invalid;
  // Kahn's topological sort to guarantee acyclic DAG
  const inDeg = new Map<string, number>();
  const succs = new Map<string, string[]>();
  for (const t of tasks) {
    inDeg.set(t.id, 0);
    succs.set(t.id, []);
  }
  for (const t of tasks) {
    for (const d of t.deps ?? []) {
      if (map.has(d)) {
        succs.get(d)!.push(t.id);
        inDeg.set(t.id, (inDeg.get(t.id) ?? 0) + 1);
      }
    }
  }
  const queue: string[] = [];
  for (const [id, deg] of inDeg.entries()) {
    if (deg === 0) queue.push(id);
  }
  const topo: CpmTaskSolved[] = [];
  for (let i=0;i<queue.length;i++) {
    const curId = queue[i];
    const cur = map.get(curId)!;
    topo.push(cur);
    for (const nextId of succs.get(curId) ?? []) {
      const nextDeg = (inDeg.get(nextId) ?? 1) - 1;
      inDeg.set(nextId, nextDeg);
      if (nextDeg === 0) queue.push(nextId);
    }
  }
  if (topo.length !== tasks.length) {
    return { validDag: false, totalDuration: 0, criticalPath: [], tasks };
  }

  // Forward pass
  for (const t of topo) {
    let es = 0;
    for (const d of t.deps ?? []) {
      const prev = map.get(d);
      if (prev) es = Math.max(es, prev.ef);
    }
    t.es = es;
    t.ef = es + t.dur;
    if (!Number.isFinite(t.ef)) return invalid;
  }
  const totalDuration = topo.reduce((m, t) => Math.max(m, t.ef), 0);

  const epsilon = totalDuration*Number.EPSILON*8;
  // Backward pass
  for (let i = topo.length - 1; i >= 0; i--) {
    const t = topo[i];
    const sc = succs.get(t.id) ?? [];
    if (sc.length === 0) {
      t.lf = totalDuration;
    } else {
      t.lf = sc.reduce((finish,id)=>Math.min(finish,map.get(id)!.ls),totalDuration);
    }
    t.ls = t.lf - t.dur;
    t.float = Math.max(0, t.ls - t.es);
    t.critical = Math.abs(t.ls-t.es)<=epsilon;
    if(t.critical) {t.float=0;t.ls=t.es;t.lf=t.ef;}
  }

  const criticalPath:string[]=[];
  let id:string|undefined = topo.filter(t=>!t.deps?.length && t.critical).map(t=>t.id).sort()[0];
  while (id!==undefined) {
    criticalPath.push(id);
    const task:CpmTaskSolved = map.get(id)!;
    id=(succs.get(id) ?? []).filter(next=>map.get(next)!.critical && Math.abs(map.get(next)!.es-task.ef)<=epsilon).sort()[0];
  }
  return { validDag: true, totalDuration, criticalPath, tasks: topo };
}

export interface RebarSectionInput {
  bMm: number;
  hMm: number;
  coverMm?: number;
  stirrupD?: number;
  bottomBars: { n: number; d: number };
  topBars?: { n: number; d: number };
  muMinPct?: number;
  muMaxPct?: number;
}

export interface RebarSectionResult {
  asBotMm2: number;
  asTopMm2: number;
  aMm: number;
  h0Mm: number;
  muPct: number;
  status: 'OK' | 'LOW' | 'HIGH';
}

/** Deterministic TCVN 5574 Reinforced Concrete Section Validator (As, h0, μ%). */
export function computeRebarSection(input: RebarSectionInput): RebarSectionResult {
  const bMm = Math.max(150, Number(input.bMm) || 300);
  const hMm = Math.max(200, Number(input.hMm) || 600);
  const coverMm = Math.max(15, Number(input.coverMm) || 25);
  const stirrupD = Math.max(6, Number(input.stirrupD) || 8);
  const nBot = Math.max(1, Math.round(Number(input.bottomBars?.n) || 4));
  const dBot = Math.max(8, Number(input.bottomBars?.d) || 20);
  const nTop = Math.max(0, Math.round(Number(input.topBars?.n) || 0));
  const dTop = Math.max(8, Number(input.topBars?.d) || 16);
  const muMinPct = input.muMinPct ?? 0.1;
  const muMaxPct = input.muMaxPct ?? 2.5;

  const asBot = (nBot * Math.PI * dBot * dBot) / 4;
  const asTop = (nTop * Math.PI * dTop * dTop) / 4;
  const aMm = coverMm + stirrupD + dBot / 2;
  const h0Mm = Math.max(50, hMm - aMm);
  const muPct = (asBot / (bMm * h0Mm)) * 100;
  const status: RebarSectionResult['status'] =
    muPct < muMinPct ? 'LOW' : muPct > muMaxPct ? 'HIGH' : 'OK';

  return {
    asBotMm2: Math.round(asBot * 10) / 10,
    asTopMm2: Math.round(asTop * 10) / 10,
    aMm: Math.round(aMm * 10) / 10,
    h0Mm: Math.round(h0Mm * 10) / 10,
    muPct: Math.round(muPct * 100) / 100,
    status,
  };
}

export interface BoqItemInput {
  code?: string;
  name: string;
  unit?: string;
  qty?: number;
  l?: number;
  w?: number;
  h?: number;
  count?: number;
  unitPrice: number;
}

export interface BoqTotalsResult {
  items: Array<{ name: string; qty: number; amount: number }>;
  subtotal: number;
  vatAmount: number;
  grandTotal: number;
}

/** Deterministic Construction Bill of Quantities (BOQ / Dự toán) Arithmetic Solver. */
export function computeBoqTotals(rawItems: BoqItemInput[], vatPct = 8): BoqTotalsResult {
  const items = rawItems.map((it) => {
    const rawQty =
      it.qty !== undefined && it.qty !== null
        ? Number(it.qty)
        : Number(it.l ?? 1) * Number(it.w ?? 1) * Number(it.h ?? 1) * Number(it.count ?? 1);
    const qty = Math.round(rawQty * 100) / 100;
    const amount = Math.round(qty * (Number(it.unitPrice) || 0));
    return { name: it.name, qty, amount };
  });
  const subtotal = items.reduce((s, r) => s + r.amount, 0);
  const vatAmount = Math.round(subtotal * (vatPct / 100));
  return { items, subtotal, vatAmount, grandTotal: subtotal + vatAmount };
}

export interface NpvIrrResult {
  npv: number;
  irrPct: number | null;
  paybackYears: number | null;
  discountedCashflows: number[];
}

/** Deterministic NPV, IRR (bisection solver), and Payback Period for Corporate Finance / Banking lectures. */
export function computeNpvIrr(cashflows: number[], ratePct: number): NpvIrrResult {
  if (!Array.isArray(cashflows) || !cashflows.length || !Array.from(cashflows).every(Number.isFinite))
    throw new RangeError('Cần dòng tiền hữu hạn cho từng kỳ.');
  if (!Number.isFinite(ratePct) || ratePct <= -100) throw new RangeError('Lãi suất phải lớn hơn -100%.');
  const factor = 1 + ratePct / 100;
  const present = cashflows.map((cf,t)=>cf===0 ? 0 : cf / Math.pow(factor,t));
  const total = present.reduce((sum,pv)=>sum+pv,0);
  if (!Number.isFinite(total)) throw new RangeError('Hiện giá vượt phạm vi biểu diễn.');
  const npv = Number(total.toFixed(2)) || 0;
  const discountedCashflows = present.map(pv=>Number(pv.toFixed(2)));

  const nonzero = cashflows.filter(cf=>cf!==0);
  const changes = nonzero.slice(1).filter((cf,i)=>Math.sign(cf)!==Math.sign(nonzero[i])).length;
  let irrPct: number | null = null;
  if (changes===1) {
    const magnitude = nonzero.reduce((max,cf)=>Math.max(max,Math.abs(cf)),0);
    const first = cashflows.findIndex(cf=>cf!==0);
    const last = cashflows.length-1-[...cashflows].reverse().findIndex(cf=>cf!==0);
    // Rescale every term by the same positive factor to keep its sign at extreme rates.
    const terms = cashflows.slice(first,last+1);
    const balance = (logRate:number)=>terms.reduce((sum,cf,i)=>
      sum+(cf/magnitude)*Math.exp((logRate<0 ? last-first-i : -i)*logRate),0);
    let low=-36,high=36;
    const lowSign=Math.sign(balance(low));
    if (lowSign!==Math.sign(balance(high))) {
      for(let i=0;i<90;i++){
        const mid=(low+high)/2;
        const sign=Math.sign(balance(mid));
        if(!sign){low=high=mid;break;}
        if(sign===lowSign)low=mid;else high=mid;
      }
      irrPct=Number((100*Math.expm1((low+high)/2)).toFixed(2));
    }
  }

  let cum = 0;
  let paybackYears: number | null = null;
  for (let i = 0; i < cashflows.length; i++) {
    const prev = cum;
    cum += cashflows[i];
    if (cashflows[0] < 0 && i > 0 && prev < 0 && cum >= 0 && cashflows[i] > 0) {
      paybackYears = Math.round(((i - 1) + Math.abs(prev) / cashflows[i]) * 100) / 100;
      break;
    }
  }

  return { npv, irrPct, paybackYears, discountedCashflows };
}

export interface RevParResult {
  occupancyPct: number;
  adr: number;
  revpar: number;
}

/** Deterministic Hotel Revenue Management KPI Validator (RevPAR === ADR × Occupancy%). */
export function computeRevParMetrics(
  totalRooms: number,
  soldRooms: number,
  roomRevenue: number,
): RevParResult {
  const safeTotal = Math.max(1, Math.round(totalRooms));
  const safeSold = Math.max(0, Math.min(safeTotal, Math.round(soldRooms)));
  const occupancyPct = Math.round((safeSold / safeTotal) * 10000) / 100;
  const adr = safeSold > 0 ? Math.round(roomRevenue / safeSold) : 0;
  const revpar = Math.round(roomRevenue / safeTotal);
  return { occupancyPct, adr, revpar };
}

export interface TourCostItemInput {
  name: string;
  mode: 'fixed' | 'per-pax';
  cost: number;
}

export interface TourCostingResult {
  netPerPax: number;
  grossPerPax: number;
  totalProfit: number;
  breakEvenPax: number | null;
}

/** Deterministic Tour Operator Net/Gross/FOC/Break-Even Pricing Solver. */
export function computeTourCosting(
  pax: number,
  foc: number,
  marginPct: number,
  items: TourCostItemInput[],
): TourCostingResult {
  if (!Number.isSafeInteger(pax) || pax <= 0 || !Number.isSafeInteger(foc) || foc < 0 ||
      !Number.isFinite(marginPct) || marginPct < 0 || !items.length) {
    throw new RangeError('Thiếu số khách trả tiền, khách miễn phí, tỷ lệ cộng hoặc bảng chi phí hợp lệ.');
  }
  let fixed = 0;
  let variable = 0;
  for (const item of items) {
    if (!Number.isFinite(item.cost) || item.cost < 0 || !['fixed', 'per-pax'].includes(item.mode)) {
      throw new RangeError('Chi phí tour hoặc cách phân bổ không hợp lệ.');
    }
    if (item.mode === 'fixed') fixed += item.cost;
    else variable += item.cost;
  }
  const overhead = fixed + foc * variable;
  const total = overhead + pax * variable;
  const netPerPax = total / pax;
  // This validator quotes in whole monetary units, as in the original VND API.
  const grossPerPax = Math.round(netPerPax * (100 + marginPct) / 100);
  const totalProfit = grossPerPax * pax - total;
  const contribution = grossPerPax - variable;
  let breakEvenPax: number | null = null;
  if (contribution > 0) breakEvenPax = Math.max(1, Math.ceil(overhead / contribution));
  else if (contribution === 0 && overhead === 0) breakEvenPax = 1;
  if (![netPerPax, grossPerPax, totalProfit].every(Number.isFinite) ||
      (breakEvenPax !== null && !Number.isSafeInteger(breakEvenPax))) {
    throw new RangeError('Kết quả giá tour vượt phạm vi số.');
  }
  return {netPerPax, grossPerPax, totalProfit, breakEvenPax};
}

export interface SecondOrderStepMetrics {
  dampingClass: 'undamped' | 'underdamped' | 'critically-damped' | 'overdamped';
  overshootPct: number;
  settlingTime2PctSec: number;
  peakTimeSec: number | null;
  dampedFreqRadS: number;
}

/** Unit step, unity DC gain, no zeros. Time to the last crossing of the ±2% band. */
export function computeSecondOrderStepMetrics(wn: number, zeta: number): SecondOrderStepMetrics {
  if (!Number.isFinite(wn) || wn <= 0 || !Number.isFinite(zeta) || zeta < 0) {
    throw new RangeError('Cần ωn > 0 và ζ ≥ 0.');
  }
  if (zeta === 0) return {
    dampingClass: 'undamped', overshootPct: 100, settlingTime2PctSec: Infinity,
    peakTimeSec: Math.PI / wn, dampedFreqRadS: wn,
  };
  // Work in dimensionless time x = ωn t.
  let low = 0;
  let high: number;
  let error: (x: number) => number;
  const q = zeta < 1 ? Math.sqrt((1-zeta)*(1+zeta)) : 0;
  if (zeta < 1) {
    const halfCycle = Math.PI / q;
    const lastOutsidePeak = Math.max(0, Math.ceil(Math.log(50) / (zeta * halfCycle)) - 1);
    low = lastOutsidePeak * halfCycle;
    high = low + (Math.PI - Math.acos(zeta)) / q;
    error = x => Math.exp(-zeta*x) * (Math.cos(q*x) + zeta*Math.sin(q*x)/q);
  } else {
    const gap = Math.sqrt(zeta-1)*Math.sqrt(zeta+1);
    const slow = 1 / (zeta+gap);
    error = zeta === 1 ? x => Math.exp(-x)*(1+x) :
      x => Math.exp(-slow*x)*(1 - slow*Math.expm1(-2*gap*x)/(2*gap));
    high = 8 / slow;
  }
  for (let i = 0; i < 80; i++) {
    const mid = low + (high-low)/2;
    if (Math.abs(error(mid)) > 0.02) low = mid;
    else high = mid;
  }
  return {
    dampingClass: zeta < 1 ? 'underdamped' : zeta === 1 ? 'critically-damped' : 'overdamped',
    overshootPct: q ? 100*Math.exp(-Math.PI*zeta/q) : 0,
    settlingTime2PctSec: high / wn,
    peakTimeSec: q ? Math.PI / (wn*q) : null,
    dampedFreqRadS: wn*q,
  };
}
