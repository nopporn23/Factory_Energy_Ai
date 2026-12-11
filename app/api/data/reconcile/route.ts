import { getStore } from '@/lib/data/store';
import { aggregate } from '@/lib/history';
import { monthCost } from '@/lib/cost';
export const dynamic = 'force-dynamic';
const DAY = 86_400_000;
const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : null);
/** เทียบบิลจริงรายเดือนกับค่าที่ระบบรวมจากมิเตอร์ (ส่วนต่างที่ยอมรับได้ควรกำหนดเอง — ข้อเสนอแนะ ≤ 3%) */
export async function GET() {
  const rows = Object.values(getStore().bills).sort((a, b) => b.month.localeCompare(a.month)).slice(0, 24).map((b) => {
    const [y, m] = b.month.split('-').map(Number); const from = Math.floor(Date.UTC(y, m - 1, 1) / DAY), to = Math.floor(Date.UTC(y, m, 1) / DAY);
    const e = aggregate('electric', from, to), w = aggregate('water', from, to), s = aggregate('steam', from, to); const c = monthCost(from, to, b.month, b.month);
    const peak = e.kwh > 0 ? e.peak * (e.grid / e.kwh) : 0;
    return { month: b.month, kwh: { bill: b.kwh ?? null, sys: e.grid, diffPct: b.kwh != null ? pct(e.grid, b.kwh) : null }, peak: { bill: b.peak_kw ?? null, sys: peak, diffPct: b.peak_kw != null ? pct(peak, b.peak_kw) : null }, water: { bill: b.water_m3 ?? null, sys: w.main, diffPct: b.water_m3 != null ? pct(w.main, b.water_m3) : null }, fuel: { bill: b.fuel_l ?? null, sys: s.fuel, diffPct: b.fuel_l != null ? pct(s.fuel, b.fuel_l) : null }, baht: { bill: b.total_baht ?? null, sys: c.total, diffPct: b.total_baht != null ? pct(c.total, b.total_baht) : null } };
  });
  return Response.json({ rows });
}
