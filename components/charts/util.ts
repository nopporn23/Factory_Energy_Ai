// ตัวช่วยแกน/สเกล/ตัวเลข/สีสำหรับกราฟ SVG เขียนเอง
export const nf = (v: number, d = 0) => (Number.isFinite(v) ? v.toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—');
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function niceNum(r: number, round: boolean) {
  const e = Math.floor(Math.log10(r)), f = r / 10 ** e;
  const n = round ? (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) : f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return n * 10 ** e;
}
/** แกนตัวเลขแบบ "สวย" (ขั้น 1/2/5 × 10ⁿ) */
export function niceTicks(min: number, max: number, count = 5) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) { min = 0; max = 1; }
  if (max - min < 1e-9) { max = min + 1; }
  const step = niceNum(niceNum(max - min, false) / Math.max(1, count - 1), true);
  const lo = Math.floor(min / step + 1e-9) * step, hi = Math.ceil(max / step - 1e-9) * step;
  const ticks: number[] = []; for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return { ticks, lo, hi, step };
}
/** จำนวนทศนิยมที่เหมาะกับขั้นของแกน */
export const decFor = (step: number) => (step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step))));
/** ตัวเลขย่อสำหรับแกน: 12,500 → 12.5k */
export const nfAxis = (v: number, step: number) => (Math.abs(v) >= 10000 ? `${nf(v / 1000, step >= 1000 ? 0 : 1)}k` : nf(v, decFor(step)));

/** เส้นโค้ง Monotone cubic (ไม่เกิน/ไม่ตกใต้ข้อมูล) → path d */
export function smoothPath(pts: [number, number][]): string {
  const n = pts.length; if (!n) return '';
  if (n === 1) return `M${pts[0][0]},${pts[0][1]}`;
  const dx: number[] = [], m: number[] = [], t: number[] = new Array(n);
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0] || 1e-6; m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const x0 = pts[i][0], y0 = pts[i][1], x1 = pts[i + 1][0], y1 = pts[i + 1][1], h = dx[i] / 3;
    d += `C${(x0 + h).toFixed(1)},${(y0 + t[i] * h).toFixed(1)} ${(x1 - h).toFixed(1)},${(y1 - t[i + 1] * h).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  return d;
}

/** แบ่งชุดข้อมูลที่มี null เป็นช่วงที่ต่อเนื่อง */
export function runs(vals: (number | null)[]): number[][] {
  const out: number[][] = []; let cur: number[] = [];
  vals.forEach((v, i) => { if (v == null || !Number.isFinite(v)) { if (cur.length) out.push(cur); cur = []; } else cur.push(i); });
  if (cur.length) out.push(cur);
  return out;
}

/** ระยะห่างป้ายแกน X เพื่อไม่ให้ทับกัน */
export const labelEvery = (n: number, plotW: number, labelW: number) => Math.max(1, Math.ceil((n * labelW) / Math.max(1, plotW)));

/* ---- สี ---- */
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export function lerpStops(stops: string[], t: number): string {
  const x = clamp(t, 0, 1) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)), f = x - i;
  const a = hex(stops[i]), b = hex(stops[i + 1]);
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * f)).join(',')})`;
}
/** สเกลสีต่อเนื่อง (เข้ม → ฟ้า → เขียว → เหลือง → ส้ม) สำหรับ Heatmap */
export const HEAT_STOPS = ['#10243d', '#1b4a7a', '#0a8fb0', '#00d9a0', '#facc15', '#ff8a3d'];
export const UC = { elec: '#facc15', steam: '#a78bfa', water: '#00d9ff', air: '#00e5a0', fuel: '#ff8a3d', solar: '#ffb020', grid: '#00d9ff', crit: '#ff4757', mut: '#8ea3c0' } as const;
