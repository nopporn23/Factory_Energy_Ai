// ตรวจการใช้ไฟรายอุปกรณ์เบี่ยงจากการกระจายตัวของตัวเอง (ทำงานในเบราว์เซอร์ จาก hist ของ DataProvider)
// กฎ: Modified z = 0.6745 × (x − median) / MAD ของ "หน้าต่างก่อนหน้า" (ไม่รวมค่าล่าสุด); MAD ขั้นต่ำ = 0.5% ของ median กันหารศูนย์
// ถือว่าผิดปกติเมื่อ |z| > 3.5 และเบี่ยงจาก median ≥ 10% (เกณฑ์ตัวอย่าง ป้องกันการแจ้งเตือนจากความแปรปรวนเล็กน้อย)
export const EQUIP_MIN_N = 30, EQUIP_OK_N = 120, EQUIP_Z = 3.5, EQUIP_DEV_PCT = 10;
export interface EquipDev { id: string; name: string; n: number; now: number; median: number; p5: number; p95: number; devPct: number; z: number; status: 'wait' | 'ok' | 'high' | 'low'; level: 'high' | 'medium' | 'low' }

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pct = (s: number[], p: number) => { const h = (s.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h); return s[lo] + (h - lo) * (s[hi] - s[lo]); };

export function equipDeviation(id: string, name: string, arr: number[] | undefined, demo: boolean): EquipDev {
  const n = arr?.length ?? 0;
  if (!arr || n < EQUIP_MIN_N) return { id, name, n, now: arr?.[n - 1] ?? 0, median: 0, p5: 0, p95: 0, devPct: 0, z: 0, status: 'wait', level: 'low' };
  const now = arr[n - 1], win = arr.slice(0, -1), med = median(win);
  const mad = Math.max(median(win.map((x) => Math.abs(x - med))), 0.005 * Math.abs(med), 1e-9);
  const z = (0.6745 * (now - med)) / mad, devPct = med !== 0 ? (now / med - 1) * 100 : 0;
  const s = [...win].sort((a, b) => a - b);
  const flag = Math.abs(z) > EQUIP_Z && Math.abs(devPct) >= EQUIP_DEV_PCT;
  const level = demo || n < EQUIP_OK_N ? 'low' : 'medium';
  return { id, name, n, now, median: med, p5: pct(s, 0.05), p95: pct(s, 0.95), devPct, z, status: flag ? (z > 0 ? 'high' : 'low') : 'ok', level };
}
