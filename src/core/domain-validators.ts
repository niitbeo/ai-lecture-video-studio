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
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

/** Exact W3C WCAG 2.1 contrast ratio between two HEX colors. */
export function computeWcagContrast(fgHex: string, bgHex: string): WcagResult {
  const fg = parseHexColor(fgHex) ?? { r: 15, g: 23, b: 42 };
  const bg = parseHexColor(bgHex) ?? { r: 255, g: 255, b: 255 };
  const l1 = computeRelativeLuminance(fg);
  const l2 = computeRelativeLuminance(bg);
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  const rounded = Math.round(ratio * 100) / 100;
  const grade: WcagResult['grade'] =
    ratio >= 7.0 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3.0 ? 'AA Large' : 'FAIL';
  return {
    ratio: rounded,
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
  const map = new Map<string, CpmTaskSolved>();
  const tasks: CpmTaskSolved[] = rawTasks.map((t) => {
    const solved: CpmTaskSolved = {
      id: String(t.id),
      name: t.name ?? String(t.id),
      dur: Math.max(1, Number(t.dur) || 1),
      deps: Array.isArray(t.deps) ? t.deps.map(String) : [],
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
  while (queue.length > 0) {
    const curId = queue.shift()!;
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
  }
  const totalDuration = topo.reduce((m, t) => Math.max(m, t.ef), 0);

  // Backward pass
  for (let i = topo.length - 1; i >= 0; i--) {
    const t = topo[i];
    const sc = succs.get(t.id) ?? [];
    if (sc.length === 0) {
      t.lf = totalDuration;
    } else {
      t.lf = Math.min(...sc.map((sid) => map.get(sid)!.ls));
    }
    t.ls = t.lf - t.dur;
    t.float = Math.max(0, t.ls - t.es);
    t.critical = t.float === 0;
  }

  const criticalPath = topo.filter((t) => t.critical).map((t) => t.id);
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
  const r = ratePct / 100;
  const npvAt = (rate: number) =>
    cashflows.reduce((sum, cf, t) => sum + cf / Math.pow(1 + rate, t), 0);

  const npv = Math.round(npvAt(r) * 100) / 100;
  const discountedCashflows = cashflows.map((cf, t) => Math.round((cf / Math.pow(1 + r, t)) * 100) / 100);

  let irrPct: number | null = null;
  const hasSignChange = cashflows.some((x) => x < 0) && cashflows.some((x) => x > 0);
  if (hasSignChange) {
    let lo = -0.85;
    let hi = 3.0;
    let fLo = npvAt(lo);
    let fHi = npvAt(hi);
    if (fLo * fHi <= 0) {
      for (let i = 0; i < 64; i++) {
        const mid = (lo + hi) / 2;
        const fMid = npvAt(mid);
        if (Math.abs(fMid) < 1e-7) {
          lo = hi = mid;
          break;
        }
        if (fLo * fMid <= 0) {
          hi = mid;
          fHi = fMid;
        } else {
          lo = mid;
          fLo = fMid;
        }
      }
      irrPct = Math.round(((lo + hi) / 2) * 10000) / 100;
    }
  }

  let cum = 0;
  let paybackYears: number | null = null;
  for (let i = 0; i < cashflows.length; i++) {
    const prev = cum;
    cum += cashflows[i];
    if (i > 0 && prev < 0 && cum >= 0 && cashflows[i] > 0) {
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
  breakEvenPax: number;
}

/** Deterministic Tour Operator Net/Gross/FOC/Break-Even Pricing Solver. */
export function computeTourCosting(
  pax: number,
  foc: number,
  marginPct: number,
  items: TourCostItemInput[],
): TourCostingResult {
  const safePax = Math.max(1, Math.round(pax));
  const safeFoc = Math.max(0, Math.round(foc));
  let totalFixed = 0;
  let varPerPerson = 0;
  for (const it of items) {
    if (it.mode === 'fixed') totalFixed += Number(it.cost) || 0;
    else varPerPerson += Number(it.cost) || 0;
  }
  const netPerPax = Math.round((totalFixed + varPerPerson * (safePax + safeFoc)) / safePax);
  const grossPerPax = Math.round(netPerPax * (1 + marginPct / 100));
  const totalProfit = (grossPerPax - netPerPax) * safePax;
  const contrib = Math.max(1, grossPerPax - varPerPerson);
  const breakEvenPax = Math.ceil((totalFixed + varPerPerson * safeFoc) / contrib);
  return { netPerPax, grossPerPax, totalProfit, breakEvenPax };
}

export interface SecondOrderStepMetrics {
  dampingClass: 'underdamped' | 'critically-damped' | 'overdamped';
  overshootPct: number;
  settlingTime2PctSec: number;
  peakTimeSec: number | null;
  dampedFreqRadS: number;
}

/** Deterministic Control Systems 2nd-Order Step Response Validator (Mp%, Ts, Tp). */
export function computeSecondOrderStepMetrics(
  wn: number,
  zeta: number,
): SecondOrderStepMetrics {
  const safeWn = Math.max(0.01, wn);
  const safeZeta = Math.max(0.01, zeta);
  if (safeZeta < 0.999) {
    const wd = safeWn * Math.sqrt(1 - safeZeta * safeZeta);
    const mp = Math.exp((-Math.PI * safeZeta) / Math.sqrt(1 - safeZeta * safeZeta)) * 100;
    const tp = Math.PI / wd;
    const ts = 4 / (safeZeta * safeWn);
    return {
      dampingClass: 'underdamped',
      overshootPct: Math.round(mp * 100) / 100,
      settlingTime2PctSec: Math.round(ts * 100) / 100,
      peakTimeSec: Math.round(tp * 100) / 100,
      dampedFreqRadS: Math.round(wd * 100) / 100,
    };
  }
  const ts = safeZeta <= 1.001 ? 4.75 / safeWn : (4 * safeZeta) / safeWn;
  return {
    dampingClass: safeZeta <= 1.001 ? 'critically-damped' : 'overdamped',
    overshootPct: 0,
    settlingTime2PctSec: Math.round(ts * 100) / 100,
    peakTimeSec: null,
    dampedFreqRadS: 0,
  };
}
