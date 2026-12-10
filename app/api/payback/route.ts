import { costReport } from '@/lib/cost';
import { dataFlags } from '@/lib/sec';
export const dynamic = 'force-dynamic';
// ค่าใช้จ่ายพลังงานฐาน 12 เดือนล่าสุด (฿/ปี) ใช้เป็นฐานคำนวณผลประหยัด — ข้อมูลจำลองจนกว่าจะอัปโหลดของจริง
export async function GET() {
  const r = costReport();
  const sum = (k: 'electric' | 'demand' | 'water' | 'fuel') => r.months.reduce((a, m) => a + m[k], 0);
  return Response.json({ ts: r.ts, flags: dataFlags(), tariff: r.tariff, baseline: { electric: sum('electric') + sum('demand'), water: sum('water'), fuel: sum('fuel') }, total12: r.total12 });
}
