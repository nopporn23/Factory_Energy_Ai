// Carbon Footprint (tCO2e) = ปริมาณกิจกรรม × Emission Factor (config/emission.ts)
//  Scope 1 = น้ำมันเตาที่ Boiler (L × EF_FUEL/1000)   Scope 2 = ไฟฟ้า Grid (kWh × EF_GRID/1000)
//  Solar = ไม่นับเป็นการปล่อย แต่แสดง "การปล่อยที่หลีกเลี่ยงได้" = kWh Solar × EF_GRID
// ⚠ ยังไม่รวมเชื้อเพลิงของเตาหลอม/ยานพาหนะ/สารทำความเย็น และปริมาณย้อนหลังเป็นข้อมูลจำลอง → "การประมาณ"
import { costReport } from '@/lib/cost';
import { EF, EF_IS_SAMPLE } from '@/config/emission';

const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : null);
const slopePct = (v: number[]) => {
  const n = v.length, mean = v.reduce((a, b) => a + b, 0) / n, xm = (n - 1) / 2;
  const num = v.reduce((a, y, i) => a + (i - xm) * (y - mean), 0), den = v.reduce((a, _, i) => a + (i - xm) ** 2, 0);
  return mean ? (num / den / mean) * 100 : 0;
};
const c = (kwh: number, fuelL: number, solar: number) => {
  const scope2 = (kwh * EF.grid) / 1000, scope1 = (fuelL * EF.fuel) / 1000;
  return { scope1, scope2, total: scope1 + scope2, avoided: (solar * EF.grid) / 1000 };
};

export function carbonReport(now = Date.now()) {
  const cr = costReport(now);
  const months = cr.months.map((m) => ({ key: m.key, label: m.label, ...c(m.kwhGrid, m.fuelL, m.solarKwh), kwhGrid: m.kwhGrid, fuelL: m.fuelL }));
  const cur = cr.current; const curC = c(cur.kwhGrid, cur.fuelL, cur.solarKwh);
  const sc = cur.daysInMonth / cur.daysPassed;
  const forecast = curC.total * sc;
  const last = months[months.length - 1], prev = months[months.length - 2], yoy = months[0];
  const totals = months.map((m) => m.total);
  const tp = slopePct(totals);
  const total12 = totals.reduce((a, b) => a + b, 0);
  return {
    ts: now, ef: EF, efIsSample: EF_IS_SAMPLE, months,
    current: { label: cur.label, daysPassed: cur.daysPassed, daysInMonth: cur.daysInMonth, ...curC, forecast, forecastVsLastPct: pct(forecast, last.total) },
    last: { ...last, momPct: pct(last.total, prev.total), yoyPct: pct(last.total, yoy.total), scope1SharePct: (last.scope1 / last.total) * 100 },
    total12, avg12: total12 / 12, avoided12: months.reduce((a, m) => a + m.avoided, 0),
    trendPctPerMonth: tp, trend: (tp > 0.5 ? 'up' : tp < -0.5 ? 'down' : 'flat') as 'up' | 'down' | 'flat',
  };
}
export type CarbonReport = ReturnType<typeof carbonReport>;
