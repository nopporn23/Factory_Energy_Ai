import { DAILY_COLS, dateOfDi } from '@/lib/data/store';
import { dayRecord, thDayIndex } from '@/lib/history';
import { dayTons } from '@/lib/data/production';
export const dynamic = 'force-dynamic';

const csv = (rows: (string | number)[][]) => '﻿' + rows.map((r) => r.join(',')).join('\r\n') + '\r\n';
export async function GET(req: Request) {
  const kind = new URL(req.url).searchParams.get('kind') ?? 'daily';
  const today = thDayIndex(Date.now()); const days = Array.from({ length: 14 }, (_, i) => today - 14 + i);
  let body: string, name: string;
  if (kind === 'daily') {
    name = 'template_daily_meter.csv';
    body = csv([['date', ...DAILY_COLS], ...days.map((d) => {
      const e = dayRecord('electric', d), s = dayRecord('solar', d), w = dayRecord('water', d), st = dayRecord('steam', d), a = dayRecord('air', d);
      return [dateOfDi(d), e.kwh.toFixed(0), e.grid.toFixed(0), e.peak.toFixed(0), s.kwh.toFixed(0), w.main.toFixed(0), w.subs.toFixed(0), st.tons.toFixed(1), st.fuel.toFixed(0), a.nm3.toFixed(0), a.kwh.toFixed(0)];
    })]);
  } else if (kind === 'production') {
    name = 'template_production.csv'; body = csv([['date', 'production_tons'], ...days.map((d) => [dateOfDi(d), dayTons(d).toFixed(1)])]);
  } else if (kind === 'bills') {
    name = 'template_bills.csv'; body = csv([['month', 'kwh', 'peak_kw', 'pf', 'water_m3', 'fuel_l', 'total_baht'], ['2026-10', 640000, 1210, 0.92, 28500, 285000, 9400000], ['2026-11', 635000, 1177, 0.92, 27950, 283000, 9370000]]);
  } else if (kind === 'equipment') {
    name = 'template_equipment.csv';
    body = csv([['id', 'name', 'type', 'location', 'run_hours', 'as_of', 'pm_every_hours', 'last_pm_hours', 'duty_hours_per_day', 'note'], ['AC-01', 'คอมเพรสเซอร์ลม #1', 'คอมเพรสเซอร์', 'ห้อง Utility', 18250, dateOfDi(today), 2000, 17000, 20, ''], ['BL-01', 'Boiler #1', 'Boiler', 'โรงไอน้ำ', 41200, dateOfDi(today), 4000, 40000, 22, '']]);
  } else return Response.json({ error: 'ชนิดไม่ถูกต้อง' }, { status: 400 });
  return new Response(body, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${name}"` } });
}
