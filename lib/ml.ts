// โมดูลวิเคราะห์เชิงสถิติ/ML ขนาดเล็ก (รันบนเซิร์ฟเวอร์ ไม่ต้องพึ่งบริการภายนอก)
//  1) พยากรณ์ปริมาณรายวัน 7 วัน: ถดถอยเชิงเส้น (OLS) = แนวโน้ม + ผลของวันในสัปดาห์ ฝึกจากข้อมูลล่าสุด 90 วัน
//     ประเมินด้วย Backtest (ฝึกด้วยข้อมูลก่อนหน้า แล้วทำนาย 14 วันล่าสุดที่ไม่เคยเห็น) เทียบกับวิธีง่าย ๆ "เท่ากับวันเดียวกันของสัปดาห์ก่อน"
//  2) ตรวจความผิดปกติ: Modified z-score = 0.6745 × (r − median) / MAD ของส่วนต่างจากแบบจำลอง; |z| > 3.5 ถือว่าผิดปกติ (เกณฑ์ของ Iglewicz & Hoaglin)
// ⚠ นี่คือแบบจำลองทางสถิติแบบง่าย ไม่ใช่ deep learning; ผลขึ้นกับคุณภาพข้อมูล (ขณะนี้อาจเป็นข้อมูลจำลอง) และต้องให้วิศวกรทบทวนก่อนใช้ตัดสินใจ
import { DEFS, aggregate, dateOf, thDayIndex, type Def } from '@/lib/history';
import { dateOfDi } from '@/lib/data/store';
import { hasUploadedDaily } from '@/lib/data/store';
import type { UtilityId } from '@/lib/types';
import { UTILITIES } from '@/lib/utilities';

const TRAIN = 90, HOLD = 14, HORIZON = 7, Z_LIM = 3.5;
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mad = (a: number[]) => { const m = median(a); return median(a.map((x) => Math.abs(x - m))); };

function solve(A: number[][], b: number[]): number[] { // Gauss elimination (pivot บางส่วน)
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
  for (let r = 0; r < p; r++) A[r][r] += 1e-6; // ridge เล็กน้อยกันเมทริกซ์เอกฐาน
  return solve(A, b);
}
const pred = (beta: number[], t: number, dow: number) => feat(t, dow).reduce((a, x, i) => a + x * beta[i], 0);

export interface MlSeries {
  u: UtilityId; name: string; label: string; unit: string; dec: number; color: string;
  history: { date: string; v: number; fit: number }[]; forecast: { date: string; v: number; lo: number; hi: number }[];
  metrics: { mape: number; mae: number; rmse: number; naiveMape: number; skillPct: number; holdout: number; train: number };
  anomalies: { date: string; v: number; expected: number; devPct: number; z: number; dir: 'high' | 'low'; bad: boolean }[];
  trendPctPerMonth: number;
}
export interface RatioAnomaly { key: string; name: string; unit: string; dec: number; color: string; badDir: 'high' | 'low'; median: number; points: { date: string; v: number; z: number }[]; latest: number }
const clean = (b: boolean) => b;

export function analyze(u: UtilityId, now = Date.now()): MlSeries {
  const def: Def = DEFS[u]; const today = thDayIndex(now); const last = today - 1;
  const dis = Array.from({ length: TRAIN }, (_, i) => last - TRAIN + 1 + i);
  const y = dis.map((d) => def.p(aggregate(u, d, d + 1))); const dow = dis.map((d) => dateOf(d).getUTCDay()); const t = dis.map((_, i) => i);
  // Backtest
  const nTr = TRAIN - HOLD; const bt = fit(t.slice(0, nTr), dow.slice(0, nTr), y.slice(0, nTr));
  const errs = Array.from({ length: HOLD }, (_, k) => { const i = nTr + k; return y[i] - pred(bt, t[i], dow[i]); });
  const naive = Array.from({ length: HOLD }, (_, k) => { const i = nTr + k; return y[i] - y[i - 7]; });
  const mape = (e: number[], off: number) => (e.reduce((a, v, k) => a + Math.abs(v) / Math.max(1e-9, Math.abs(y[off + k])), 0) / e.length) * 100;
  const m1 = mape(errs, nTr), m2 = mape(naive, nTr);
  // ฝึกจริง 2 รอบ: ตัดจุดผิดปกติ (|z|>3.5) ออกก่อน refit เพื่อไม่ให้ค่าสูงผิดปกติดึงแบบจำลอง
  let beta = fit(t, dow, y);
  let res = y.map((v, i) => v - pred(beta, t[i], dow[i]));
  const med = median(res), md = mad(res) || 1e-9;
  const z = res.map((r) => (0.6745 * (r - med)) / md);
  beta = fit(t, dow, y, z.map((v) => Math.abs(v) <= Z_LIM));
  res = y.map((v, i) => v - pred(beta, t[i], dow[i]));
  const med2 = median(res), md2 = mad(res) || 1e-9; const z2 = res.map((r) => (0.6745 * (r - med2)) / md2);
  const inl = res.filter((_, i) => Math.abs(z2[i]) <= Z_LIM); const sigma = Math.sqrt(inl.reduce((a, r) => a + r * r, 0) / Math.max(1, inl.length));
  const forecast = Array.from({ length: HORIZON }, (_, k) => { const d = last + 1 + k; const v = Math.max(0, pred(beta, TRAIN + k, dateOf(d).getUTCDay())); return { date: dateOfDi(d), v, lo: Math.max(0, v - 1.96 * sigma), hi: v + 1.96 * sigma }; });
  const anomalies = dis.map((d, i) => ({ d, i })).filter(({ i }) => Math.abs(z2[i]) > Z_LIM && i >= TRAIN - 30).map(({ d, i }) => {
    const expected = pred(beta, t[i], dow[i]); const dir = y[i] > expected ? 'high' as const : 'low' as const;
    return { date: dateOfDi(d), v: y[i], expected, devPct: (y[i] / expected - 1) * 100, z: z2[i], dir, bad: clean(dir === 'high' ? def.upBad : !def.upBad) };
  }).reverse();
  const ui = UTILITIES.find((x) => x.id === u)!;
  const mean = y.reduce((a, b) => a + b, 0) / y.length;
  return {
    u, name: ui.short, label: def.primary.label, unit: def.primary.unit, dec: def.primary.dec, color: ui.color,
    history: dis.slice(-28).map((d, k) => ({ date: dateOfDi(d), v: y[TRAIN - 28 + k], fit: pred(beta, TRAIN - 28 + k, dow[TRAIN - 28 + k]) })), forecast,
    metrics: { mape: m1, mae: errs.reduce((a, e) => a + Math.abs(e), 0) / HOLD, rmse: Math.sqrt(errs.reduce((a, e) => a + e * e, 0) / HOLD), naiveMape: m2, skillPct: m2 ? (1 - m1 / m2) * 100 : 0, holdout: HOLD, train: nTr },
    anomalies, trendPctPerMonth: mean ? (beta[1] / 100) * 30.4 / mean * 100 : 0,
  };
}

/** ตัวชี้วัดอัตราส่วนรายวัน (ประสิทธิภาพ Boiler, ส่วนต่างมิเตอร์น้ำ, Specific energy ลมอัด): ตรวจด้วย median/MAD ของ 60 วันล่าสุด */
export function ratioAnomalies(now = Date.now()): RatioAnomaly[] {
  const last = thDayIndex(now) - 1; const dis = Array.from({ length: 60 }, (_, i) => last - 59 + i);
  const defs: { key: string; u: UtilityId; name: string; badDir: 'high' | 'low'; color: string }[] = [
    { key: 'boiler', u: 'steam', name: 'ประสิทธิภาพ Boiler (ประมาณ)', badDir: 'low', color: '#e2e8f0' },
    { key: 'waterloss', u: 'water', name: 'ส่วนต่างมิเตอร์น้ำหลัก–ย่อย', badDir: 'high', color: '#38bdf8' },
    { key: 'airspec', u: 'air', name: 'Specific Energy ลมอัด', badDir: 'high', color: '#34d399' },
  ];
  return defs.map((d) => {
    const v = dis.map((x) => DEFS[d.u].s(aggregate(d.u, x, x + 1))); const m = median(v), md = mad(v) || 1e-9;
    const points = dis.map((x, i) => ({ date: dateOfDi(x), v: v[i], z: (0.6745 * (v[i] - m)) / md })).filter((p) => (d.badDir === 'low' ? p.z < -Z_LIM : p.z > Z_LIM) && dis.indexOf(Date.parse(p.date + 'T00:00:00Z') / 86_400_000) >= 30).reverse();
    return { key: d.key, name: d.name, unit: DEFS[d.u].secondary.unit, dec: DEFS[d.u].secondary.dec, color: d.color, badDir: d.badDir, median: m, points, latest: v[v.length - 1] };
  });
}
export const mlDataFlags = () => ({ dailyUploaded: hasUploadedDaily() });
export const ML_ORDER: UtilityId[] = ['electric', 'steam', 'water', 'air', 'solar'];
export function mlReport(now = Date.now()) { return { ts: now, flags: mlDataFlags(), series: ML_ORDER.map((u) => analyze(u, now)), ratios: ratioAnomalies(now), params: { TRAIN, HOLD, HORIZON, Z_LIM } }; }
export type MlReport = ReturnType<typeof mlReport>;
