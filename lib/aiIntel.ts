// AI Energy Intelligence — รวมผลวิเคราะห์ฝั่งเซิร์ฟเวอร์สำหรับหน้า /ai
// หลักการ: ทุกตัวเลขมาจากสูตร/สถิติที่เปิดเผยได้ (ไม่มีการเรียก LLM ในไฟล์นี้) + ระบุ provenance และ confidence พร้อมกฎที่ใช้
// ⚠ ข้อมูลย้อนหลังเป็นข้อมูลจำลองจนกว่าจะอัปโหลดข้อมูลรายวัน → ผลทั้งหมดถูกติดป้าย "ข้อมูลจำลอง" และจำกัด confidence ไว้ที่ "ต่ำ"
import { aggregate, dateOf, DEFS, HISTORY_SOURCE, thDayIndex } from '@/lib/history';
import { dateOfDi, hasUploadedDaily, overrideRecord } from '@/lib/data/store';
import { mlReport, type MlSeries } from '@/lib/ml';
import { computeInsights } from '@/lib/insights';
import { costReport } from '@/lib/cost';
import { llmInfo } from '@/lib/llm';
import { getSnapshot } from '@/lib/source';
import { TARIFF, TARIFF_IS_SAMPLE } from '@/config/tariffs';
import { MANIFOLDS } from '@/lib/manifold';
import type { Snapshot, UtilityId } from '@/lib/types';

/* ------------------------------ ชนิดข้อมูล ------------------------------ */
export type ConfLevel = 'high' | 'medium' | 'low';
export interface Confidence { level: ConfLevel; rawLevel: ConfLevel; score: number; rule: string; capped?: string }
export interface Input { label: string; value: string }
/** kind = ป้ายที่แสดง · method = วิธีคำนวณ (เมื่อ kind='demo' ข้อมูลที่ใช้เป็นข้อมูลจำลอง แต่วิธียังเป็นสถิติ/กฎจริง) */
export interface Prov { kind: 'stat' | 'rule' | 'llm' | 'demo' | 'na'; method: 'stat' | 'rule'; why: string }
export interface Targets { boilerEff?: number; airSpec?: number; waterLoss?: number; peakKw?: number; pf?: number; o2Max?: number; stackMax?: number }
export interface TargetInfo { key: keyof Targets; label: string; unit: string; value: number; def: number; source: 'observed' | 'assumed' | 'user'; basis: string }

export interface AnomalyItem {
  id: string; kind: 'utility' | 'ratio'; date: string; name: string; metric: string; unit: string; dec: number;
  value: number; expected: number; devPct: number; z: number; dir: 'high' | 'low'; bad: boolean;
  support: Input[]; confidence: Confidence;
}
export interface SavingItem {
  id: string; title: string; status: 'gap' | 'ok' | 'info' | 'na';
  qty: { value: number; unit: string } | null; baht: number | null;
  formula: string; calc: string; inputs: Input[]; target: TargetInfo | null;
  action: string; note?: string; confidence: Confidence; prov: Prov;
}
export interface RecItem {
  id: string; equipment: string; status: 'ok' | 'watch'; findings: string[]; suggestions: string[];
  inputs: Input[]; confidence: Confidence; prov: Prov;
}
export interface DayPoint { date: string; v: number; lo?: number; hi?: number; fit?: number }

/* ------------------------------ ตัวช่วย ------------------------------ */
const SCORE: Record<ConfLevel, number> = { high: 90, medium: 60, low: 30 };
const ORD: ConfLevel[] = ['low', 'medium', 'high'];
export const SAFETY = 'ต้องให้ผู้รับผิดชอบอนุมัติก่อนปรับ — ห้ามข้าม Alarm/Interlock (เป็นข้อเสนอแนะ ไม่ใช่คำสั่งควบคุม ระบบนี้อ่านค่าอย่างเดียว)';
export const CONF_RULES = [
  'ข้อมูลจำลอง (ยังไม่มีข้อมูลรายวันที่อัปโหลดครบ ≥ 95% ของ 90 วันล่าสุด) → จำกัดไว้ที่ "ต่ำ" เสมอ',
  'พยากรณ์: Backtest MAPE ≤ 5% = สูง · ≤ 10% = กลาง · มากกว่านั้น = ต่ำ; ข้อมูลฝึก < 60 วัน → ไม่เกินกลาง; แบบจำลองแพ้วิธี "เท่ากับสัปดาห์ก่อน" (skill < 0) → ลดลง 1 ระดับ',
  'ความผิดปกติ: |Modified z| ≥ 6 = สูง · ≥ 4.5 = กลาง · 3.5–4.5 = ต่ำ (เกณฑ์ตรวจพบ 3.5)',
  'โอกาสประหยัด: ใช้เป้าหมายที่ "สังเกตได้จากข้อมูล" และข้อมูลย้อนหลัง ≥ 30 วัน = กลาง; ใช้เป้าหมายสมมติ/ผู้ใช้กำหนด = ต่ำ (ไม่มีระดับ "สูง" เพราะเป็นการประมาณ)',
  'คำแนะนำอุปกรณ์: ค่าสดและค่าเฉลี่ย 30 วันชี้ไปทางเดียวกัน = กลาง; มีเพียงอย่างเดียว = ต่ำ (ไม่มี "สูง" — ต้องตรวจหน้างานโดยผู้มีคุณวุฒิ)',
  'อุปกรณ์รายตัว (คำนวณในเบราว์เซอร์): ตัวอย่าง < 30 = ยังไม่ประเมิน · < 120 = ต่ำ · ≥ 120 = กลาง (หน้าต่างสั้น จึงไม่เป็น "สูง")',
];
function conf(raw: ConfLevel, rule: string, demo: boolean): Confidence {
  const level = demo ? 'low' : raw;
  return { level, rawLevel: raw, score: SCORE[level], rule, capped: demo && raw !== 'low' ? 'จำกัดที่ "ต่ำ" เพราะข้อมูลที่ใช้เป็นข้อมูลจำลอง' : undefined };
}
const downOne = (l: ConfLevel): ConfLevel => ORD[Math.max(0, ORD.indexOf(l) - 1)];
const num = (v: number, d = 1) => (Number.isFinite(v) ? v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—');
const inp = (label: string, value: string): Input => ({ label, value });

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** เปอร์เซนไทล์แบบ interpolate เชิงเส้น (R-7): h=(n−1)p ; v = s[⌊h⌋] + (h−⌊h⌋)(s[⌈h⌉] − s[⌊h⌋]) */
export function pctile(a: number[], p: number) {
  const s = [...a].sort((x, y) => x - y), h = (s.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h);
  return s[lo] + (h - lo) * (s[hi] - s[lo]);
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

/** สัดส่วนวันใน 90 วันล่าสุดที่มีข้อมูลอัปโหลดจริงของหมวดนั้น */
function coverage(u: UtilityId, last: number, n = 90) {
  let c = 0; for (let i = 0; i < n; i++) if (overrideRecord(u, last - i)) c++;
  return c / n;
}

/* ------------------------------ OLS (เหมือน lib/ml.ts: แนวโน้ม + วันในสัปดาห์) ------------------------------ */
const HOLD = 14, HORIZON = 7, Z_LIM = 3.5;
function solve(A: number[][], b: number[]): number[] {
  const n = b.length; const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / (M[c][c] || 1e-12); for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let k = i + 1; k < n; k++) s -= M[i][k] * x[k]; x[i] = s / (M[i][i] || 1e-12); }
  return x;
}
const feat = (t: number, dow: number) => [1, t / 100, ...[1, 2, 3, 4, 5, 6].map((k) => (dow === k ? 1 : 0))];
function fit(t: number[], dow: number[], y: number[], w?: boolean[]) {
  const p = 8; const A = Array.from({ length: p }, () => new Array(p).fill(0)), b = new Array(p).fill(0);
  t.forEach((ti, i) => { if (w && !w[i]) return; const x = feat(ti, dow[i]); for (let r = 0; r < p; r++) { b[r] += x[r] * y[i]; for (let c = 0; c < p; c++) A[r][c] += x[r] * x[c]; } });
  for (let r = 0; r < p; r++) A[r][r] += 1e-6;
  return solve(A, b);
}
const pred = (beta: number[], t: number, dow: number) => feat(t, dow).reduce((a, x, i) => a + x * beta[i], 0);

export interface OlsResult {
  fitted: number[]; forecast: { v: number; lo: number; hi: number }[]; sigma: number;
  mape: number; naiveMape: number; skillPct: number; mae: number; rmse: number; trainN: number; n: number; outliers: number;
}
/** y = ค่ารายวันเรียงเก่า→ใหม่, dow = วันในสัปดาห์ของแต่ละค่า (0=อา), nextDow = วันในสัปดาห์ของวันที่พยากรณ์ */
export function olsForecast(y: number[], dow: number[], nextDow: number[]): OlsResult {
  const n = y.length, t = y.map((_, i) => i), nTr = n - HOLD;
  const bt = fit(t.slice(0, nTr), dow.slice(0, nTr), y.slice(0, nTr));
  const errs = Array.from({ length: HOLD }, (_, k) => { const i = nTr + k; return y[i] - pred(bt, t[i], dow[i]); });
  const naive = Array.from({ length: HOLD }, (_, k) => { const i = nTr + k; return y[i] - y[i - 7]; });
  const mape = (e: number[]) => (e.reduce((a, v, k) => a + Math.abs(v) / Math.max(1e-9, Math.abs(y[nTr + k])), 0) / e.length) * 100;
  const m1 = mape(errs), m2 = mape(naive);
  let beta = fit(t, dow, y);
  let res = y.map((v, i) => v - pred(beta, t[i], dow[i]));
  const med = median(res), md = median(res.map((r) => Math.abs(r - med))) || 1e-9;
  const z = res.map((r) => (0.6745 * (r - med)) / md);
  beta = fit(t, dow, y, z.map((v) => Math.abs(v) <= Z_LIM));
  res = y.map((v, i) => v - pred(beta, t[i], dow[i]));
  const med2 = median(res), md2 = median(res.map((r) => Math.abs(r - med2))) || 1e-9; const z2 = res.map((r) => (0.6745 * (r - med2)) / md2);
  const inl = res.filter((_, i) => Math.abs(z2[i]) <= Z_LIM); const sigma = Math.sqrt(inl.reduce((a, r) => a + r * r, 0) / Math.max(1, inl.length));
  const forecast = nextDow.map((dw, k) => { const v = Math.max(0, pred(beta, n + k, dw)); return { v, lo: Math.max(0, v - 1.96 * sigma), hi: v + 1.96 * sigma }; });
  return {
    fitted: y.map((_, i) => pred(beta, t[i], dow[i])), forecast, sigma, mape: m1, naiveMape: m2, skillPct: m2 ? (1 - m1 / m2) * 100 : 0,
    mae: errs.reduce((a, e) => a + Math.abs(e), 0) / HOLD, rmse: Math.sqrt(errs.reduce((a, e) => a + e * e, 0) / HOLD), trainN: nTr, n, outliers: z2.filter((v) => Math.abs(v) > Z_LIM).length,
  };
}
function forecastConf(m: { mape: number; skillPct: number; trainN: number }, demo: boolean): Confidence {
  let raw: ConfLevel = m.mape <= 5 ? 'high' : m.mape <= 10 ? 'medium' : 'low';
  if (m.trainN < 60 && raw === 'high') raw = 'medium';
  if (m.skillPct < 0) raw = downOne(raw);
  return conf(raw, `Backtest MAPE ${num(m.mape)}% (14 วันล่าสุดที่ไม่เคยเห็น) · skill เทียบสัปดาห์ก่อน ${num(m.skillPct, 0)}% · ข้อมูลฝึก ${m.trainN} วัน`, demo);
}

/* ------------------------------ ผลลัพธ์รวม ------------------------------ */
const UTIL_OF_RATIO: Record<string, UtilityId> = { boiler: 'steam', waterloss: 'water', airspec: 'air' };

export async function aiIntel(now = Date.now(), targetsIn: Targets = {}) {
  const snap: Snapshot = await getSnapshot();
  const today = thDayIndex(now), last = today - 1;
  const days = (n: number) => Array.from({ length: n }, (_, i) => last - n + 1 + i);
  const d90 = days(90), d30 = days(30);
  const utils: UtilityId[] = ['electric', 'solar', 'water', 'steam', 'air'];
  const cov = Object.fromEntries(utils.map((u) => [u, coverage(u, last)])) as Record<UtilityId, number>;
  const demoU = (...us: UtilityId[]) => us.some((u) => cov[u] < 0.95);
  const liveDemo = snap.source === 'mock';
  const dataDemo = utils.some((u) => cov[u] < 0.95);
  const prov = (method: 'stat' | 'rule', demo: boolean, why: string): Prov => ({ kind: demo ? 'demo' : method, method, why });
  const mkProv = (method: 'stat' | 'rule', us: UtilityId[], live = false) => {
    const reasons: string[] = [];
    const uDemo = us.filter((u) => cov[u] < 0.95);
    if (uDemo.length) reasons.push(`ข้อมูลย้อนหลัง (${uDemo.join(', ')}) เป็นข้อมูลจำลอง — ครอบคลุมข้อมูลจริง ${num(Math.min(...uDemo.map((u) => cov[u])) * 100, 0)}% ของ 90 วัน`);
    if (live && liveDemo) reasons.push('ค่าสดจากมิเตอร์เป็นข้อมูลจำลอง (DATA_SOURCE=mock)');
    return prov(method, reasons.length > 0, reasons.join(' · ') || (method === 'stat' ? 'คำนวณด้วยสถิติจากข้อมูลจริงที่อัปโหลด' : 'คำนวณด้วยกฎ/สูตรจากข้อมูลจริง'));
  };

  const ml = mlReport(now);
  const cr = costReport(now);
  const g = (id: string, k: string) => snap.meters.find((m) => m.id === id)?.v[k] ?? 0;
  const mOnline = (id: string) => !!snap.meters.find((m) => m.id === id)?.online;

  /* ===== 1) ความผิดปกติ (mlReport) ===== */
  const anomalies: AnomalyItem[] = [];
  for (const s of ml.series) {
    for (const a of s.anomalies) {
      const az = Math.abs(a.z); const raw: ConfLevel = az >= 6 ? 'high' : az >= 4.5 ? 'medium' : 'low';
      anomalies.push({
        id: `${s.u}-${a.date}`, kind: 'utility', date: a.date, name: s.name, metric: s.label, unit: s.unit, dec: s.dec,
        value: a.v, expected: a.expected, devPct: a.devPct, z: a.z, dir: a.dir, bad: a.bad,
        support: [
          inp('ค่าจริง', `${num(a.v, s.dec)} ${s.unit}`), inp('ค่าคาดหวัง (OLS แนวโน้ม + วันในสัปดาห์)', `${num(a.expected, s.dec)} ${s.unit}`),
          inp('ส่วนเบี่ยงเบน', `${a.devPct >= 0 ? '+' : ''}${num(a.devPct)}%`), inp('Modified z = 0.6745×(r−median)/MAD', num(a.z, 2)),
          inp('เกณฑ์ตรวจพบ', `|z| > ${ml.params.Z_LIM} (Iglewicz–Hoaglin)`), inp('หน้าต่างฝึก', `${ml.params.TRAIN} วันล่าสุด (ตัดจุดผิดปกติแล้ว refit)`),
          inp('Backtest MAPE ของแบบจำลองหมวดนี้', `${num(s.metrics.mape)}%`),
        ],
        confidence: conf(raw, `|z| = ${num(az, 2)} (≥6 สูง · ≥4.5 กลาง · มิฉะนั้นต่ำ)`, demoU(s.u)),
      });
    }
  }
  for (const r of ml.ratios) {
    const u = UTIL_OF_RATIO[r.key];
    for (const p of r.points) {
      const az = Math.abs(p.z); const raw: ConfLevel = az >= 6 ? 'high' : az >= 4.5 ? 'medium' : 'low';
      anomalies.push({
        id: `${r.key}-${p.date}`, kind: 'ratio', date: p.date, name: r.name, metric: r.name, unit: r.unit, dec: r.dec,
        value: p.v, expected: r.median, devPct: r.median ? (p.v / r.median - 1) * 100 : 0, z: p.z, dir: p.v > r.median ? 'high' : 'low', bad: true,
        support: [
          inp('ค่าจริง', `${num(p.v, r.dec)} ${r.unit}`), inp('Median 60 วัน', `${num(r.median, r.dec)} ${r.unit}`),
          inp('Modified z = 0.6745×(x−median)/MAD', num(p.z, 2)), inp('เกณฑ์ตรวจพบ', `|z| > ${ml.params.Z_LIM} ทิศทางที่ไม่ดี = ${r.badDir === 'low' ? 'ต่ำ' : 'สูง'}`),
        ],
        confidence: conf(raw, `|z| = ${num(az, 2)} (≥6 สูง · ≥4.5 กลาง · มิฉะนั้นต่ำ) · ตัวอย่าง 60 วัน`, demoU(u)),
      });
    }
  }
  anomalies.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : Math.abs(b.z) - Math.abs(a.z)));
  const anomalyBlock = {
    prov: mkProv('stat', utils), total: anomalies.length, bad: anomalies.filter((a) => a.bad).length,
    items: anomalies.slice(0, 24), windowDays: 30,
    method: 'OLS แนวโน้ม + วันในสัปดาห์ (ฝึก 90 วัน) → ส่วนต่าง (residual) → Modified z-score ด้วย median/MAD; ตัวชี้วัดอัตราส่วนใช้ median/MAD ของ 60 วันล่าสุด',
  };

  /* ===== 2) Insight รายวัน (rule-based) ===== */
  const insights = computeInsights(snap);
  const insightBlock = { prov: mkProv('rule', utils, true), items: insights };

  /* ===== เป้าหมาย (default จากข้อมูลที่สังเกตได้ / ค่าสมมติ ที่ผู้ใช้แก้ได้) ===== */
  const dayRec = (u: UtilityId, d: number) => aggregate(u, d, d + 1);
  const effDaily = d90.map((d) => DEFS.steam.s(dayRec('steam', d)));
  const airDaily = d90.map((d) => DEFS.air.s(dayRec('air', d)));
  const lossDaily = d90.map((d) => DEFS.water.s(dayRec('water', d)));
  const gpDaily = d30.map((d) => { const e = dayRec('electric', d); return e.kwh > 0 ? e.peak * (e.grid / e.kwh) : 0; });
  const okNum = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : undefined);
  const tin = {
    boilerEff: okNum(targetsIn.boilerEff, 50, 99), airSpec: okNum(targetsIn.airSpec, 20, 400), waterLoss: okNum(targetsIn.waterLoss, 0, 50),
    peakKw: okNum(targetsIn.peakKw, 1, 100000), pf: okNum(targetsIn.pf, 0.7, 1), o2Max: okNum(targetsIn.o2Max, 0.5, 15), stackMax: okNum(targetsIn.stackMax, 80, 600),
  };
  const T = (key: keyof Targets, label: string, unit: string, def: number, basis: string, kind: 'observed' | 'assumed'): TargetInfo => {
    const u = tin[key]; return { key, label, unit, value: u ?? def, def, source: u != null ? 'user' : kind, basis: u != null ? 'ผู้ใช้กำหนด (เป้าหมายสมมติ เก็บใน localStorage ของเบราว์เซอร์)' : basis };
  };
  const targets: Record<keyof Targets, TargetInfo> = {
    boilerEff: T('boilerEff', 'ประสิทธิภาพ Boiler เป้าหมาย', '%', pctile(effDaily, 0.9), 'ค่า P90 ของประสิทธิภาพรายวัน 90 วันล่าสุด (ค่าที่เคยทำได้บ่อยที่สุดระดับดี)', 'observed'),
    airSpec: T('airSpec', 'Specific Energy ลมอัดเป้าหมาย', 'kWh/1000Nm³', pctile(airDaily, 0.1), 'ค่า P10 (ดีที่สุด 10%) ของรายวัน 90 วันล่าสุด', 'observed'),
    waterLoss: T('waterLoss', 'ส่วนต่างมิเตอร์น้ำหลัก–ย่อย เป้าหมาย', '%', median(lossDaily), 'ค่า Median ของรายวัน 90 วันล่าสุด (ระดับปกติที่เคยเป็น)', 'observed'),
    peakKw: T('peakKw', 'Peak Demand ฝั่ง Grid เป้าหมาย', 'kW', pctile(gpDaily, 0.9), 'ค่า P90 ของ Peak รายวันฝั่ง Grid 30 วันล่าสุด (ตัดยอดสูงสุด ~10% ของวัน)', 'observed'),
    pf: T('pf', 'Power Factor เป้าหมาย', '', 0.9, 'เป้าหมายสมมติ (ไม่ได้อ้างเกณฑ์ค่าปรับของการไฟฟ้า) — แก้ให้ตรงกับสัญญาจริง', 'assumed'),
    o2Max: T('o2Max', 'O₂ ปล่อง Boiler สูงสุดที่ยอมรับ', '%', 4, 'เป้าหมายสมมติ — ใช้ค่าตามคู่มือผู้ผลิต/ผู้ปรับหัวเผา', 'assumed'),
    stackMax: T('stackMax', 'อุณหภูมิก๊าซปล่องสูงสุดที่ยอมรับ', '°C', 230, 'เป้าหมายสมมติ — ใช้ค่าตามคู่มือผู้ผลิต/ผลตรวจรับ', 'assumed'),
  };
  const tconf = (t: TargetInfo, n: number, demo: boolean, text: string) =>
    conf(t.source === 'observed' && n >= 30 ? 'medium' : 'low', `${text} · เป้าหมาย: ${t.source === 'observed' ? 'สังเกตจากข้อมูลย้อนหลัง' : 'ค่าสมมติ/ผู้ใช้กำหนด'} · ข้อมูล ${n} วัน`, demo);

  /* ===== 3) โอกาสประหยัด ===== */
  const savings: SavingItem[] = [];
  // 3.1 Boiler efficiency gap
  {
    const a = aggregate('steam', d30[0], last + 1); const eff30 = DEFS.steam.s(a); const tg = targets.boilerEff.value;
    const fuelTarget = a.fuel * (eff30 / tg), saveL30 = Math.max(0, a.fuel - fuelTarget), perYr = (saveL30 * 365) / 30, baht = perYr * TARIFF.fuel;
    const gap = eff30 < tg;
    const live = snap.kpi.boilerEffPct, fuelLh = g('FO-01', 'flow');
    savings.push({
      id: 'boiler-eff', title: 'ช่องว่างประสิทธิภาพ Boiler เทียบเป้าหมาย', status: gap ? 'gap' : 'ok',
      qty: { value: perYr, unit: 'L/ปี (น้ำมันเตา)' }, baht,
      formula: 'L/ปี = Fuel₃₀ × (1 − η₃₀ / η_เป้า) × 365/30 ; ฿/ปี = L/ปี × ราคาน้ำมัน (฿/L) — ที่ปริมาณไอน้ำเท่าเดิม Fuel ∝ 1/η จึงไม่ต้องใช้ ΔH/ค่าความร้อนน้ำมัน (ตัดกัน)',
      calc: gap ? `${num(a.fuel, 0)} × (1 − ${num(eff30, 2)} / ${num(tg, 2)}) × 365/30 = ${num(perYr, 0)} L/ปี ; × ${num(TARIFF.fuel, 2)} ฿/L = ${num(baht, 0)} ฿/ปี` : `η₃₀ ${num(eff30, 2)}% ≥ เป้า ${num(tg, 2)}% → ไม่พบช่องว่าง`,
      inputs: [inp('Fuel 30 วัน (Σ)', `${num(a.fuel, 0)} L`), inp('ไอน้ำ 30 วัน (Σ)', `${num(a.tons, 1)} t`), inp('η₃₀ = ไอน้ำ×ΔH ÷ (Fuel×LHV)', `${num(eff30, 2)} % (ประมาณ)`), inp('η เป้าหมาย', `${num(tg, 2)} %`),
        inp('ราคาน้ำมัน', `${num(TARIFF.fuel, 2)} ฿/L${TARIFF_IS_SAMPLE ? ' (อัตราตัวอย่าง)' : ''}`), inp('ค่าสดขณะนี้ η', `${num(live, 1)} % · Fuel ${num(fuelLh, 1)} L/h`),
        inp('ถ้าถึงเป้าที่โหลดขณะนี้ (สด)', `${num(Math.max(0, fuelLh * (1 - live / tg)), 1)} L/h`)],
      target: targets.boilerEff, action: 'ตรวจ O₂/อุณหภูมิก๊าซปล่อง, Blowdown, อุณหภูมิน้ำป้อนและน้ำมันเตา, สภาพหัวเผา/ฉนวน — ' + SAFETY,
      note: 'η ใช้ ΔH และค่าความร้อนน้ำมันที่สมมติใน lib/kpi.ts (ค่าสัมบูรณ์เป็นการประมาณ) แต่ผลประหยัดเชิงสัดส่วนไม่ขึ้นกับค่าทั้งสอง ถ้าเป้าหมายอยู่บนฐานเดียวกัน',
      confidence: tconf(targets.boilerEff, 30, demoU('steam'), `ช่องว่าง ${num(Math.max(0, tg - eff30), 2)} จุด%`), prov: mkProv('rule', ['steam'], false),
    });
  }
  // 3.2 Compressed air specific power
  {
    const a = aggregate('air', d30[0], last + 1); const s30 = DEFS.air.s(a); const tg = targets.airSpec.value;
    const saveKwh30 = Math.max(0, s30 - tg) * (a.nm3 / 1000), perYr = (saveKwh30 * 365) / 30, baht = perYr * TARIFF.elec; const gap = s30 > tg;
    const liveSp = snap.kpi.airSpecific * (1000 / 60);
    savings.push({
      id: 'air-spec', title: 'Specific Energy ลมอัดสูงกว่าค่าที่ดีที่สุดที่เคยทำได้', status: gap ? 'gap' : 'ok',
      qty: { value: perYr, unit: 'kWh/ปี' }, baht,
      formula: 'kWh/ปี = (SE₃₀ − SE_เป้า) × Nm³₃₀/1000 × 365/30 ; ฿/ปี = kWh/ปี × ค่าไฟ (฿/kWh) ; SE = kWh ÷ (Nm³/1000)',
      calc: gap ? `(${num(s30, 2)} − ${num(tg, 2)}) × ${num(a.nm3 / 1000, 1)} × 365/30 = ${num(perYr, 0)} kWh/ปี ; × ${num(TARIFF.elec, 2)} = ${num(baht, 0)} ฿/ปี` : `SE₃₀ ${num(s30, 2)} ≤ เป้า ${num(tg, 2)} → ไม่พบช่องว่าง`,
      inputs: [inp('Nm³ 30 วัน (Σ)', num(a.nm3, 0)), inp('kWh คอมเพรสเซอร์ 30 วัน (Σ)', num(a.kwh, 0)), inp('SE₃₀', `${num(s30, 2)} kWh/1000Nm³`), inp('SE เป้าหมาย', `${num(tg, 2)} kWh/1000Nm³`),
        inp('ค่าไฟเฉลี่ย', `${num(TARIFF.elec, 2)} ฿/kWh${TARIFF_IS_SAMPLE ? ' (อัตราตัวอย่าง)' : ''}`), inp('ค่าสด AC-01 ÷ AM-01', `${num(snap.kpi.airSpecific, 2)} kW/(Nm³/min) = ${num(liveSp, 1)} kWh/1000Nm³`)],
      target: targets.airSpec, action: 'ตรวจลมรั่ว, ความดันตั้งสูงเกินความจำเป็น, การทำงาน Load/Unload ของ Compressor — ' + SAFETY,
      confidence: tconf(targets.airSpec, 30, demoU('air'), `SE₃₀ สูงกว่าเป้า ${num(Math.max(0, s30 - tg), 2)} kWh/1000Nm³`), prov: mkProv('rule', ['air'], false),
    });
  }
  // 3.3 Peak demand shaving
  {
    const maxGp = Math.max(...gpDaily), tg = targets.peakKw.value, kw = Math.max(0, maxGp - tg), baht = kw * TARIFF.demand * 12;
    savings.push({
      id: 'peak-demand', title: 'ลด Peak Demand (ตัดยอดสูงสุดให้เหลือระดับเป้าหมาย)', status: kw > 0 ? 'gap' : 'ok',
      qty: { value: kw, unit: 'kW (Demand ฝั่ง Grid)' }, baht,
      formula: '฿/ปี = (Peak_max30 − Peak_เป้า) × อัตรา Demand (฿/kW·เดือน) × 12 ; Peak ฝั่ง Grid = Peak รวม × (kWh Grid ÷ kWh รวม)',
      calc: kw > 0 ? `(${num(maxGp, 1)} − ${num(tg, 1)}) × ${num(TARIFF.demand, 0)} × 12 = ${num(baht, 0)} ฿/ปี` : `Peak_max30 ${num(maxGp, 1)} ≤ เป้า ${num(tg, 1)} → ไม่พบช่องว่าง`,
      inputs: [inp('Peak Grid สูงสุด 30 วัน', `${num(maxGp, 1)} kW`), inp('Peak เป้าหมาย', `${num(tg, 1)} kW`), inp('อัตรา Demand', `${num(TARIFF.demand, 0)} ฿/kW·เดือน${TARIFF_IS_SAMPLE ? ' (อัตราตัวอย่าง)' : ''}`),
        inp('Peak Grid ปัจจุบัน (สด)', `${num(snap.kpi.gridKw, 0)} kW`), inp('สมมติฐาน', 'Peak สูงสุดใน 30 วันล่าสุดเป็นตัวแทนของ Peak รายเดือน')],
      target: targets.peakKw, action: 'หาวัน/ช่วงเวลาที่เกิด Peak แล้วเหลื่อมเวลาสตาร์ทโหลดใหญ่ (เตาหลอม, Compressor, ปั๊ม) — ต้องไม่กระทบความปลอดภัย/คุณภาพ — ' + SAFETY,
      confidence: tconf(targets.peakKw, 30, demoU('electric'), 'ยอด Peak เกิดจากไม่กี่วัน'), prov: mkProv('rule', ['electric'], false),
    });
  }
  // 3.4 Water balance loss
  {
    const a = aggregate('water', d30[0], last + 1); const l30 = DEFS.water.s(a); const tg = targets.waterLoss.value;
    const m3_30 = Math.max(0, l30 - tg) / 100 * a.main, perYr = (m3_30 * 365) / 30, baht = perYr * TARIFF.water;
    const live: string[] = [];
    for (const c of Object.values(MANIFOLDS)) { if (!c) continue; const mm = g(c.main, 'flow'), ss = c.subs.reduce((x, id) => x + g(id, 'flow'), 0); if (mm > 0.05) live.push(`${c.label} ${num(((mm - ss) / mm) * 100, 1)}%`); }
    const alerts = snap.alerts.filter((x) => x.id.startsWith('bal-')).map((x) => x.text);
    savings.push({
      id: 'water-balance', title: 'น้ำสูญเสีย: มิเตอร์หลักสูงกว่าผลรวมมิเตอร์ย่อย', status: l30 > tg ? 'gap' : 'ok',
      qty: { value: perYr, unit: 'm³/ปี' }, baht,
      formula: 'm³/ปี = (Loss%₃₀ − Loss%_เป้า)/100 × m³₃₀ × 365/30 ; ฿/ปี = m³/ปี × ค่าน้ำ (฿/m³) ; Loss% = (หลัก − Σย่อย) ÷ หลัก',
      calc: l30 > tg ? `(${num(l30, 2)} − ${num(tg, 2)})/100 × ${num(a.main, 0)} × 365/30 = ${num(perYr, 0)} m³/ปี ; × ${num(TARIFF.water, 2)} = ${num(baht, 0)} ฿/ปี` : `Loss₃₀ ${num(l30, 2)}% ≤ เป้า ${num(tg, 2)}% → ไม่พบช่องว่าง`,
      inputs: [inp('น้ำเข้า 30 วัน (Σ)', `${num(a.main, 0)} m³`), inp('Loss%₃₀', `${num(l30, 2)} %`), inp('Loss% เป้าหมาย', `${num(tg, 2)} %`), inp('ค่าน้ำ', `${num(TARIFF.water, 2)} ฿/m³${TARIFF_IS_SAMPLE ? ' (อัตราตัวอย่าง)' : ''}`),
        inp('ส่วนต่างสดขณะนี้ (manifold)', live.join(' · ') || '—'), inp('Alert ส่วนต่างตอนนี้', alerts.join(' | ') || 'ไม่มี')],
      target: targets.waterLoss, action: 'ตรวจท่อรั่ว/จุดใช้น้ำที่ไม่มีมิเตอร์ และสอบเทียบมิเตอร์ (ส่วนต่างอาจมาจากความคลาดเคลื่อนของมิเตอร์ ไม่ใช่การรั่วเสมอไป)',
      confidence: tconf(targets.waterLoss, 30, demoU('water'), `Loss₃₀ สูงกว่าเป้า ${num(Math.max(0, l30 - tg), 2)} จุด%`), prov: mkProv('rule', ['water'], false),
    });
  }
  // 3.5 Power factor (kvar sizing เท่านั้น — ไม่มีอัตราค่าปรับใน config)
  {
    const kw = g('EM-01', 'kw'), pf = g('EM-01', 'pf'), tg = targets.pf.value;
    const ok = !mOnline('EM-01') || pf <= 0 || pf >= tg;
    const kvar = ok ? 0 : kw * (Math.tan(Math.acos(pf)) - Math.tan(Math.acos(tg)));
    savings.push({
      id: 'pf', title: 'ความเสี่ยง Power Factor ต่ำ (ขนาด Capacitor โดยประมาณ)', status: ok ? 'ok' : 'na',
      qty: ok ? null : { value: kvar, unit: 'kvar' }, baht: null,
      formula: 'Q_c (kvar) = P (kW) × [tan(arccos PF_ปัจจุบัน) − tan(arccos PF_เป้า)] — ไม่ประเมิน ฿ เพราะ config/tariffs.ts ไม่มีอัตราค่าปรับ PF',
      calc: ok ? `PF ${num(pf, 3)} ≥ เป้า ${num(tg, 2)} → ไม่พบความเสี่ยงตามเป้าสมมติ` : `${num(kw, 1)} × [tan(arccos ${num(pf, 3)}) − tan(arccos ${num(tg, 2)})] = ${num(kvar, 1)} kvar`,
      inputs: [inp('P Main Incomer (EM-01)', `${num(kw, 1)} kW`), inp('PF ปัจจุบัน', num(pf, 3)), inp('PF เป้าหมาย', num(tg, 2)), inp('อัตราค่าปรับ PF', 'ไม่พร้อมใช้งาน (ไม่มีใน config)')],
      target: targets.pf, action: 'ตรวจ Capacitor bank / โหลดมอเตอร์ที่ทำงานเบา — งานไฟฟ้าต้อง LOTO และช่างมีคุณวุฒิ',
      note: 'ตัวเลข kvar เป็นขนาดทางทฤษฎีที่ค่าสดขณะนี้ ใช้เลือกขนาดจริงต้องให้วิศวกรไฟฟ้าคำนวณจากโหลดตลอดวัน', confidence: conf('low', 'ใช้ค่าสดจุดเดียว + เป้าหมายสมมติ', liveDemo), prov: mkProv('rule', [], true),
    });
  }
  // 3.6 Solar (ข้อมูลประกอบ — ไม่ใช่ช่องว่างที่ประเมินได้)
  {
    const share = snap.kpi.solarSharePct, a = aggregate('solar', d30[0], last + 1), kwh30 = a.kwh, baht = (kwh30 * 365 / 30) * TARIFF.elec;
    savings.push({
      id: 'solar', title: 'Solar: สัดส่วนที่ช่วยลดค่าไฟ (ผลที่ได้อยู่แล้ว ไม่ใช่โอกาสใหม่)', status: 'info', qty: { value: (kwh30 * 365) / 30, unit: 'kWh/ปี (ผลิตได้ ถ้าเท่า 30 วันล่าสุด)' }, baht: null,
      formula: 'มูลค่าที่ได้/ปี ≈ kWh Solar₃₀ × 365/30 × ค่าไฟ (฿/kWh) · Solar share = Solar kW ÷ (Grid kW + Solar kW)',
      calc: `${num(kwh30, 0)} × 365/30 × ${num(TARIFF.elec, 2)} = ${num(baht, 0)} ฿/ปี (มูลค่าที่ได้อยู่แล้ว)`,
      inputs: [inp('Solar share สด', `${num(share, 1)} %`), inp('Solar 30 วัน (Σ)', `${num(kwh30, 0)} kWh`), inp('มูลค่าประหยัด Solar 12 เดือน (cost report)', `${num(cr.solarSaving12, 0)} ฿ (การประมาณ)`)],
      target: null, action: 'การย้ายโหลดที่เลื่อนได้ไปช่วงกลางวันอาจเพิ่มการใช้ Solar — ยังไม่ประเมินเป็นตัวเลข เพราะไม่มีข้อมูลโหลดที่เลื่อนได้',
      note: 'ไม่ประเมิน "ส่วนต่างผลผลิตเทียบวันที่ดีที่สุด" เพราะปนกับสภาพอากาศ', confidence: conf('low', 'เป็นข้อมูลประกอบ ไม่ได้ประเมินช่องว่าง', demoU('solar')), prov: mkProv('rule', ['solar'], true),
    });
  }
  const gapItems = savings.filter((s) => s.status === 'gap' && s.baht != null);
  const top = gapItems.length ? gapItems.reduce((a, b) => ((b.baht ?? 0) > (a.baht ?? 0) ? b : a)) : null;
  const savingBlock = { prov: mkProv('rule', ['steam', 'air', 'electric', 'water', 'solar'], true), items: savings, targets, totalBaht: gapItems.reduce((a, s) => a + (s.baht ?? 0), 0), top: top ? { id: top.id, title: top.title, baht: top.baht! } : null };

  /* ===== 5) พยากรณ์ Peak Demand 7 วัน (OLS บนฟิลด์ peak) ===== */
  const peakY = d90.map((d) => dayRec('electric', d).peak);
  const nextDis = Array.from({ length: HORIZON }, (_, k) => last + 1 + k);
  const pk = olsForecast(peakY, d90.map((d) => dateOf(d).getUTCDay()), nextDis.map((d) => dateOf(d).getUTCDay()));
  const e30 = aggregate('electric', d30[0], last + 1); const gridRatio = e30.kwh > 0 ? e30.grid / e30.kwh : 1;
  const pkFc: DayPoint[] = pk.forecast.map((f, k) => ({ date: dateOfDi(nextDis[k]), v: f.v, lo: f.lo, hi: f.hi }));
  const pkMax = pkFc.reduce((a, b) => (b.v > a.v ? b : a));
  const gridPkMax = pkMax.v * gridRatio, curGridPeak = cr.current.peakKw, extraKw = Math.max(0, gridPkMax - curGridPeak);
  const peakBlock = {
    prov: mkProv('stat', ['electric']), unit: 'kW', series: 'Peak Demand โดยประมาณรายวัน (โหลดรวม Grid + Solar) — ฟิลด์ peak ของข้อมูลไฟฟ้า',
    history: d90.slice(-28).map((d, k) => ({ date: dateOfDi(d), v: peakY[62 + k], fit: pk.fitted[62 + k] })) as DayPoint[], forecast: pkFc,
    max: { date: pkMax.date, v: pkMax.v, lo: pkMax.lo, hi: pkMax.hi },
    metrics: { mape: pk.mape, naiveMape: pk.naiveMape, skillPct: pk.skillPct, mae: pk.mae, rmse: pk.rmse, trainN: pk.trainN, holdout: HOLD, sigma: pk.sigma, outliers: pk.outliers },
    demandImpact: { gridRatio, forecastGridKw: gridPkMax, currentMonthGridPeakKw: curGridPeak, extraKw, extraBahtPerMonth: extraKw * TARIFF.demand, rate: TARIFF.demand },
    confidence: forecastConf({ mape: pk.mape, skillPct: pk.skillPct, trainN: pk.trainN }, demoU('electric')),
    note: 'พยากรณ์เชิงสถิติ (OLS แนวโน้ม + วันในสัปดาห์) ไม่ใช่การรับประกัน ไม่รู้แผนผลิต/สภาพอากาศ — ช่วงเชื่อมั่น 95% = ±1.96σ ของ residual',
  };

  /* ===== 6) พยากรณ์ค่าใช้จ่าย ===== */
  const bySeries = Object.fromEntries(ml.series.map((s) => [s.u, s])) as Record<UtilityId, MlSeries>;
  const st30 = aggregate('steam', d30[0], last + 1); const fuelPerTon = st30.tons > 0 ? st30.fuel / st30.tons : 0;
  const week = nextDis.map((d, k) => {
    const el = bySeries.electric.forecast[k].v, so = bySeries.solar.forecast[k].v, wa = bySeries.water.forecast[k].v, ste = bySeries.steam.forecast[k].v;
    const grid = Math.max(0, el - so), fuelL = ste * fuelPerTon;
    const cE = grid * TARIFF.elec, cW = wa * TARIFF.water, cF = fuelL * TARIFF.fuel;
    return { date: dateOfDi(d), kwhTotal: el, kwhSolar: so, kwhGrid: grid, waterM3: wa, steamT: ste, fuelL, costElec: cE, costWater: cW, costFuel: cF, cost: cE + cW + cF };
  });
  const week7 = week.reduce((a, w) => a + w.cost, 0);
  const prevCost = (() => { const f = last - 6, e = aggregate('electric', f, last + 1), w = aggregate('water', f, last + 1), s = aggregate('steam', f, last + 1); return e.grid * TARIFF.elec + w.main * TARIFF.water + s.fuel * TARIFF.fuel; })();
  const cur = cr.current;
  const worst = [bySeries.electric, bySeries.solar, bySeries.water, bySeries.steam].reduce((a, b) => (b.metrics.mape > a.metrics.mape ? b : a));
  const monthShare = cur.daysPassed / cur.daysInMonth;
  const costBlock = {
    prov: mkProv('stat', ['electric', 'solar', 'water', 'steam']), tariffIsSample: TARIFF_IS_SAMPLE, tariff: TARIFF,
    monthEnd: {
      forecast: cur.forecast, spent: cur.total, daysPassed: cur.daysPassed, daysInMonth: cur.daysInMonth, scale: cur.daysInMonth / cur.daysPassed, demand: cur.demand,
      energyParts: { electric: cur.electric, water: cur.water, fuel: cur.fuel }, lastMonthTotal: cr.months[cr.months.length - 1].total, vsLastPct: cur.forecastVsLastPct, label: cur.label,
      formula: 'พยากรณ์สิ้นเดือน = (ไฟฟ้า + น้ำ + น้ำมัน)ถึงเมื่อวาน × วันในเดือน ÷ วันที่ผ่านไป + ค่า Demand (ใช้ Peak ที่เห็นแล้ว) — มาจาก costReport()',
      confidence: conf(monthShare >= 0.5 ? 'high' : monthShare >= 0.25 ? 'medium' : 'low', `ผ่านมา ${cur.daysPassed}/${cur.daysInMonth} วัน (${num(monthShare * 100, 0)}% ของเดือน; ≥50% สูง · ≥25% กลาง · น้อยกว่านั้นต่ำ)`, demoU('electric', 'water', 'steam')),
    },
    next7: {
      days: week, total: week7, prev7: prevCost, vsPrevPct: prevCost ? ((week7 - prevCost) / prevCost) * 100 : null, fuelPerTon,
      formula: 'วันละ ฿ = (kWh รวมพยากรณ์ − kWh Solar พยากรณ์) × ค่าไฟ + m³ น้ำพยากรณ์ × ค่าน้ำ + (t ไอน้ำพยากรณ์ × L/t เฉลี่ย 30 วัน) × ราคาน้ำมัน — ไม่รวมค่า Demand (คิดรายเดือน)',
      confidence: forecastConf({ mape: worst.metrics.mape, skillPct: worst.metrics.skillPct, trainN: worst.metrics.train }, demoU('electric', 'solar', 'water', 'steam')),
      worstSeries: worst.name,
    },
  };

  /* ===== 7) คำแนะนำสมรรถนะอุปกรณ์ ===== */
  const recs: RecItem[] = [];
  const recConf = (both: boolean, text: string, hdemo: boolean) => conf(both ? 'medium' : 'low', text, hdemo || liveDemo);
  {
    const eff = snap.kpi.boilerEffPct, a = aggregate('steam', d30[0], last + 1), eff30 = DEFS.steam.s(a);
    const o2 = g('CE-01', 'o2'), stack = g('CE-01', 'temp'), tg = targets.boilerEff.value, find: string[] = [], sug: string[] = [];
    const lowEff = mOnline('SM-01') && snap.kpi.steamTph > 0 && (eff < tg - 1 || eff < eff30 - 2);
    if (lowEff) { find.push(`η สด ${num(eff, 1)}% ต่ำกว่าเป้า ${num(tg, 1)}% หรือต่ำกว่าเฉลี่ย 30 วัน (${num(eff30, 1)}%) (การประมาณ)`); sug.push('ตรวจสภาพหัวเผา อัตราส่วนอากาศ/เชื้อเพลิง Blowdown และฉนวน'); }
    if (mOnline('CE-01') && o2 > targets.o2Max.value) { find.push(`O₂ ปล่อง ${num(o2, 1)}% สูงกว่าเกณฑ์สมมติ ${num(targets.o2Max.value, 1)}% → อาจมี Excess air มาก`); sug.push('ให้ผู้ปรับหัวเผาตรวจ/ปรับสัดส่วนอากาศตามคู่มือผู้ผลิต — อย่าลด O₂ จนต่ำเกินไป เสี่ยง CO/เขม่าและการเผาไหม้ไม่สมบูรณ์'); }
    if (mOnline('CE-01') && stack > targets.stackMax.value) { find.push(`อุณหภูมิก๊าซปล่อง ${num(stack, 0)} °C สูงกว่าเกณฑ์สมมติ ${num(targets.stackMax.value, 0)} °C`); sug.push('ตรวจคราบ/เขม่าที่ผิวแลกเปลี่ยนความร้อน และอุณหภูมิน้ำป้อน (ข้อเสนอแนะ)'); }
    if (!find.length) find.push('ไม่พบค่าที่เกินเป้า/เกณฑ์สมมติในขณะนี้');
    recs.push({
      id: 'boiler', equipment: 'Boiler (ไอน้ำ)', status: sug.length ? 'watch' : 'ok', findings: find, suggestions: sug.length ? sug : ['ติดตามแนวโน้มต่อเนื่อง'],
      inputs: [inp('η สด (ประมาณ)', `${num(eff, 1)} %`), inp('η เฉลี่ย 30 วัน', `${num(eff30, 1)} %`), inp('η เป้าหมาย', `${num(tg, 1)} % (${targets.boilerEff.source === 'observed' ? 'P90 ที่สังเกตได้' : 'เป้าหมายสมมติ'})`), inp('O₂ ปล่อง', `${num(o2, 1)} % (เกณฑ์สมมติ ≤ ${num(targets.o2Max.value, 1)})`), inp('อุณหภูมิก๊าซปล่อง', `${num(stack, 0)} °C (เกณฑ์สมมติ ≤ ${num(targets.stackMax.value, 0)})`), inp('ไอน้ำ / น้ำมัน', `${num(snap.kpi.steamTph, 2)} t/h / ${num(g('FO-01', 'flow'), 1)} L/h`)],
      confidence: recConf(lowEff && eff30 < tg, 'ค่าสดและเฉลี่ย 30 วันชี้ไปทางเดียวกัน = กลาง; อย่างใดอย่างหนึ่ง = ต่ำ', demoU('steam')), prov: mkProv('rule', ['steam'], true),
    });
  }
  {
    const a = aggregate('air', d30[0], last + 1), s30 = DEFS.air.s(a), tg = targets.airSpec.value, liveSp = snap.kpi.airSpecific * (1000 / 60);
    const high = mOnline('AC-01') && snap.kpi.airFlow > 0 && (liveSp > tg * 1.03 || s30 > tg * 1.03);
    const find = high ? [`Specific power สด ${num(liveSp, 1)} / เฉลี่ย 30 วัน ${num(s30, 1)} kWh/1000Nm³ สูงกว่าเป้า ${num(tg, 1)}`] : ['ไม่พบค่าที่สูงกว่าเป้าเกิน 3%'];
    recs.push({
      id: 'compressor', equipment: 'Air Compressor', status: high ? 'watch' : 'ok', findings: find,
      suggestions: high ? ['ตรวจลมรั่วด้วยอัลตราโซนิก/ช่วงไม่ผลิต', 'ทบทวนความดันตั้ง/ลำดับการทำงานเครื่อง (ต้องไม่ต่ำกว่าความดันที่กระบวนการต้องการ)', 'ตรวจ Filter/ระบายความร้อน'] : ['ติดตามแนวโน้มต่อเนื่อง'],
      inputs: [inp('กำลังไฟ AC-01', `${num(g('AC-01', 'kw'), 1)} kW`), inp('ลม AM-01', `${num(snap.kpi.airFlow, 2)} Nm³/min`), inp('Specific สด', `${num(snap.kpi.airSpecific, 2)} kW/(Nm³/min) = ${num(liveSp, 1)} kWh/1000Nm³`), inp('Specific 30 วัน', `${num(s30, 2)} kWh/1000Nm³`), inp('เป้าหมาย', `${num(tg, 2)} (${targets.airSpec.source === 'observed' ? 'P10 ที่สังเกตได้' : 'เป้าหมายสมมติ'})`), inp('ความดันลม', `${num(g('AM-01', 'pressure'), 2)} bar`)],
      confidence: recConf(liveSp > tg * 1.03 && s30 > tg * 1.03, 'ค่าสดและเฉลี่ย 30 วันสูงกว่าเป้าทั้งคู่ = กลาง; อย่างใดอย่างหนึ่ง = ต่ำ', demoU('air')), prov: mkProv('rule', ['air'], true),
    });
  }
  {
    const feeders = snap.meters.filter((m) => m.id.startsWith('EM-') && m.online && (m.v.pf ?? 0) > 0).map((m) => ({ id: m.id, name: m.name, kw: m.v.kw, pf: m.v.pf })).sort((x, y) => x.pf - y.pf);
    const tg = targets.pf.value, low = feeders.filter((f) => f.pf < tg);
    const fur = feeders.find((f) => f.id === 'EM-02');
    recs.push({
      id: 'furnace-electric', equipment: 'เตาหลอม Furnace / ระบบไฟฟ้า', status: low.length ? 'watch' : 'ok',
      findings: low.length ? low.slice(0, 4).map((f) => `${f.id} ${f.name}: PF ${num(f.pf, 2)} ต่ำกว่าเป้าสมมติ ${num(tg, 2)}`) : ['PF ทุกฟีดเดอร์ที่ออนไลน์ไม่ต่ำกว่าเป้าสมมติ'],
      suggestions: low.length ? ['ตรวจ Capacitor bank/ระบบชดเชย PF และโหลดมอเตอร์ที่เดินเบา', 'งานไฟฟ้าต้อง LOTO + Permit to Work และช่างมีคุณวุฒิ'] : ['ติดตามต่อเนื่อง'],
      inputs: [inp('เตาหลอม EM-02', fur ? `${num(fur.kw, 0)} kW · PF ${num(fur.pf, 2)}` : 'ไม่มีข้อมูล'), inp('PF ต่ำสุดที่ออนไลน์', feeders[0] ? `${feeders[0].id} = ${num(feeders[0].pf, 2)}` : '—'), inp('PF เป้าหมาย', `${num(tg, 2)} (เป้าหมายสมมติ)`), inp('หมายเหตุ', 'ไม่มีข้อมูลอุณหภูมิ/พฤติกรรมเตาในระบบ จึงให้คำแนะนำเฉพาะด้านไฟฟ้า')],
      confidence: conf('low', 'ใช้ค่าสดจุดเดียว (PF) + เป้าหมายสมมติ = ต่ำ', liveDemo), prov: mkProv('rule', [], true),
    });
  }
  const recBlock = { prov: mkProv('rule', ['steam', 'air'], true), items: recs, safety: SAFETY };

  /* ===== สรุป ===== */
  const summary = {
    anomalyCount: anomalyBlock.total, anomalyBad: anomalyBlock.bad, topSaving: savingBlock.top, forecastPeak: { kw: pkMax.v, date: pkMax.date }, monthEnd: { baht: cur.forecast, vsLastPct: cur.forecastVsLastPct, label: cur.label },
  };
  return {
    ts: now, summary,
    data: { snapshotSource: snap.source, historySource: HISTORY_SOURCE, dailyUploaded: hasUploadedDaily(), coverage: cov, historyIsDemo: dataDemo, liveIsDemo: liveDemo, tariffIsSample: TARIFF_IS_SAMPLE },
    llm: llmInfo(), confidenceRules: CONF_RULES, safety: SAFETY,
    anomalies: anomalyBlock, insights: insightBlock, savings: savingBlock, peak: peakBlock, cost: costBlock, recommendations: recBlock,
  };
}
export type AiIntel = Awaited<ReturnType<typeof aiIntel>>;
