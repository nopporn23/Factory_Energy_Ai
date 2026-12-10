// คำนวณค่าใช้จ่ายพลังงานเป็นเงิน (฿) จากข้อมูลย้อนหลัง × อัตราใน config/tariffs.ts
// ⚠ ข้อมูลปริมาณเป็นข้อมูลจำลอง และอัตราเป็นค่าตัวอย่าง → ผลลัพธ์ทั้งหมดเป็น "การประมาณ"
import { aggregate, MONTHS, thDayIndex } from '@/lib/history';
import { TARIFF, TARIFF_IS_SAMPLE } from '@/config/tariffs';

const DAY = 86_400_000;
const mStart = (y: number, m: number) => Math.floor(Date.UTC(y, m, 1) / DAY);

export interface MonthCost {
  key: string; label: string; days: number; partial: boolean;
  electric: number; demand: number; water: number; fuel: number; total: number;
  kwhGrid: number; peakKw: number; waterM3: number; fuelL: number;
  solarKwh: number; solarSaving: number; airKwh: number; airCostIncluded: number;
}

export function monthCost(from: number, to: number, key: string, label: string, partial = false): MonthCost {
  const e = aggregate('electric', from, to), w = aggregate('water', from, to), s = aggregate('steam', from, to);
  const pv = aggregate('solar', from, to), a = aggregate('air', from, to);
  const gridPeak = e.kwh > 0 ? e.peak * (e.grid / e.kwh) : 0;
  const electric = e.grid * TARIFF.elec, demand = gridPeak * TARIFF.demand;
  const water = w.main * TARIFF.water, fuel = s.fuel * TARIFF.fuel;
  return {
    key, label, days: to - from, partial, electric, demand, water, fuel, total: electric + demand + water + fuel,
    kwhGrid: e.grid, peakKw: gridPeak, waterM3: w.main, fuelL: s.fuel,
    solarKwh: pv.kwh, solarSaving: pv.kwh * TARIFF.elec, airKwh: a.kwh, airCostIncluded: a.kwh * TARIFF.elec,
  };
}

const slopePct = (v: number[]) => {
  const n = v.length, mean = v.reduce((a, b) => a + b, 0) / n;
  const xm = (n - 1) / 2;
  const num = v.reduce((a, y, i) => a + (i - xm) * (y - mean), 0), den = v.reduce((a, _, i) => a + (i - xm) ** 2, 0);
  return mean ? (num / den / mean) * 100 : 0; // % ของค่าเฉลี่ย ต่อเดือน
};
const trendOf = (pct: number) => (pct > 0.5 ? 'up' : pct < -0.5 ? 'down' : 'flat') as 'up' | 'down' | 'flat';

export function costReport(now = Date.now()) {
  const today = thDayIndex(now); const d = new Date(today * DAY);
  const Y = d.getUTCFullYear(), M = d.getUTCMonth();
  const label = (y: number, m: number) => `${MONTHS[m]} ${String((y + 543) % 100).padStart(2, '0')}`;
  const months: MonthCost[] = [];
  for (let off = 12; off >= 1; off--) {
    const idx = Y * 12 + M - off, y = Math.floor(idx / 12), m = idx % 12;
    months.push(monthCost(mStart(y, m), mStart(y, m + 1), `${y}-${m + 1}`, label(y, m)));
  }
  const passed = Math.max(1, today - mStart(Y, M)); // วันที่ครบแล้วของเดือนนี้ (ถึงเมื่อวาน)
  const dim = mStart(Y, M + 1) - mStart(Y, M);
  const cur = monthCost(mStart(Y, M), mStart(Y, M) + passed, `${Y}-${M + 1}`, label(Y, M), true);
  // คาดการณ์สิ้นเดือน (ประมาณ): ค่าพลังงาน/น้ำ/น้ำมัน ถัวเฉลี่ยรายวัน × จำนวนวันในเดือน, ค่า Demand ใช้ Peak ที่เห็นแล้ว
  const scale = dim / passed;
  const forecast = (cur.electric + cur.water + cur.fuel) * scale + cur.demand;

  const last = months[months.length - 1], prev = months[months.length - 2], yoy = months[0];
  const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : null);
  const keys = ['electric', 'demand', 'water', 'fuel', 'total'] as const;
  const cats = keys.map((k) => {
    const v = months.map((m) => m[k]);
    return { key: k, last: last[k], prev: prev[k], yearAgo: yoy[k], momPct: pct(last[k], prev[k]), yoyPct: pct(last[k], yoy[k]), avg12: v.reduce((a, b) => a + b, 0) / v.length, trendPctPerMonth: slopePct(v), trend: trendOf(slopePct(v)) };
  });
  const total12 = months.reduce((a, m) => a + m.total, 0);
  // YTD เทียบช่วงเดียวกันของปีก่อน (ถึงเมื่อวาน)
  const ytdN = today - mStart(Y, 0);
  const ytd = monthCost(mStart(Y, 0), today, 'ytd', 'YTD', true), ytdPrev = monthCost(mStart(Y - 1, 0), mStart(Y - 1, 0) + ytdN, 'ytdp', 'YTD ก่อน', true);
  return {
    ts: now, source: 'mock' as const, tariff: TARIFF, tariffIsSample: TARIFF_IS_SAMPLE,
    months, current: { ...cur, daysInMonth: dim, daysPassed: passed, forecast, forecastVsLastPct: pct(forecast, last.total) },
    cats, total12, avg12: total12 / 12,
    ytd: { total: ytd.total, prev: ytdPrev.total, pct: pct(ytd.total, ytdPrev.total), days: ytdN },
    solarSaving12: months.reduce((a, m) => a + m.solarSaving, 0),
  };
}
export type CostReport = ReturnType<typeof costReport>;
