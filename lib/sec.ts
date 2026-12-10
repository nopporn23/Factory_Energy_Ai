// SEC (Specific Energy Consumption) = พลังงาน/ทรัพยากร ÷ ปริมาณผลิต (ตัน) รายเดือน และผลลัพธ์เทียบ Baseline
// ⚠ ปริมาณเป็นข้อมูลจำลองจนกว่าจะอัปโหลดข้อมูลจริง; ผลประหยัดเป็น "การประมาณ" (ยังไม่ปรับตามชนิดผลิตภัณฑ์/สภาพอากาศ)
import { aggregate, MONTHS, series, thDayIndex } from '@/lib/history';
import { monthCost } from '@/lib/cost';
import { tonsBetween, productionIsUploaded } from '@/lib/data/production';
import { diOf, getSettings, hasUploadedDaily } from '@/lib/data/store';
import { TARIFF, TARIFF_IS_SAMPLE } from '@/config/tariffs';

const DAY = 86_400_000;
const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : null);
export interface Totals { days: number; tons: number; kwh: number; fuelL: number; steamT: number; waterM3: number }
export function totals(from: number, to: number): Totals {
  const e = aggregate('electric', from, to), s = aggregate('steam', from, to), w = aggregate('water', from, to);
  return { days: Math.max(0, to - from), tons: tonsBetween(from, to), kwh: e.kwh, fuelL: s.fuel, steamT: s.tons, waterM3: w.main };
}
const sec = (t: Totals) => ({ kwhPerTon: t.tons ? t.kwh / t.tons : 0, fuelLPerTon: t.tons ? t.fuelL / t.tons : 0, steamPerTon: t.tons ? t.steamT / t.tons : 0, waterPerTon: t.tons ? t.waterM3 / t.tons : 0 });
export const dataFlags = () => ({ productionUploaded: productionIsUploaded(), dailyUploaded: hasUploadedDaily(), tariffIsSample: TARIFF_IS_SAMPLE });

export function secReport(now = Date.now()) {
  const pts = series('electric', 'month', 12, now);
  const months = pts.map((p) => { const t = totals(p.from, p.to); const c = monthCost(p.from, p.to, p.key, p.label); return { label: p.label, ...t, ...sec(t), bahtPerTon: t.tons ? c.total / t.tons : 0, cost: c.total }; });
  const last = months[months.length - 1], prev = months[months.length - 2], yoy = months[0];
  const keys = ['kwhPerTon', 'fuelLPerTon', 'steamPerTon', 'waterPerTon', 'bahtPerTon'] as const;
  const cards = keys.map((k) => ({ key: k, last: last[k], momPct: pct(last[k], prev[k]), yoyPct: pct(last[k], yoy[k]), avg12: months.reduce((a, m) => a + m[k], 0) / months.length }));
  return { ts: now, flags: dataFlags(), months, cards, tonsLast: last.tons, tonsAvg12: months.reduce((a, m) => a + m.tons, 0) / months.length };
}

export function resultsReport(now = Date.now()) {
  const st = getSettings(); const today = thDayIndex(now);
  const bs = diOf(st.baselineStart), be = diOf(st.baselineEnd) + 1, ps = diOf(st.projectStart);
  const base = totals(bs, be), baseSec = sec(base);
  const post = totals(ps, today); const postSec = sec(post);
  // รายเดือนหลังเริ่มโครงการ (เดือนแรกอาจไม่เต็มเดือน)
  const rows: { label: string; days: number; tons: number; actual: { kwh: number; fuelL: number; waterM3: number }; expected: { kwh: number; fuelL: number; waterM3: number }; savingBaht: number; savingKwh: number; savingL: number; savingM3: number }[] = [];
  const d0 = new Date(ps * DAY);
  for (let y = d0.getUTCFullYear(), m = d0.getUTCMonth(); ; m++) {
    if (m > 11) { m = 0; y++; }
    const a = Math.max(ps, Math.floor(Date.UTC(y, m, 1) / DAY)), b = Math.min(today, Math.floor(Date.UTC(y, m + 1, 1) / DAY));
    if (a >= today) break; if (b <= a) continue;
    const t = totals(a, b);
    const expected = { kwh: baseSec.kwhPerTon * t.tons, fuelL: baseSec.fuelLPerTon * t.tons, waterM3: baseSec.waterPerTon * t.tons };
    const savingKwh = expected.kwh - t.kwh, savingL = expected.fuelL - t.fuelL, savingM3 = expected.waterM3 - t.waterM3;
    rows.push({ label: `${MONTHS[m]} ${String((y + 543) % 100).padStart(2, '0')}`, days: t.days, tons: t.tons, actual: { kwh: t.kwh, fuelL: t.fuelL, waterM3: t.waterM3 }, expected, savingKwh, savingL, savingM3, savingBaht: savingKwh * TARIFF.elec + savingL * TARIFF.fuel + savingM3 * TARIFF.water });
  }
  const totalSaving = rows.reduce((a, r) => a + r.savingBaht, 0);
  const perMonth = post.days ? (totalSaving / post.days) * 30.4 : 0;
  const warnings: string[] = [];
  if (base.days < 90) warnings.push(`ช่วง Baseline สั้นเกินไป (${base.days} วัน) — ควรมีอย่างน้อย 6–12 เดือนเพื่อครอบคลุมฤดูกาล`);
  if (be > ps) warnings.push('ช่วง Baseline ทับซ้อนกับช่วงหลังเริ่มโครงการ');
  if (post.days < 14) warnings.push('ช่วงหลังเริ่มโครงการสั้นเกินไปที่จะสรุปผล');
  if (!productionIsUploaded()) warnings.push('ยังไม่ได้อัปโหลดยอดผลิตจริง — ยอดผลิตเป็นข้อมูลจำลอง');
  if (!hasUploadedDaily()) warnings.push('ยังไม่ได้อัปโหลดค่ารายวันจากมิเตอร์/บิล — ปริมาณพลังงานเป็นข้อมูลจำลอง');
  if (TARIFF_IS_SAMPLE) warnings.push('อัตราค่าพลังงานเป็นค่าตัวอย่าง');
  return {
    ts: now, settings: st, flags: dataFlags(), warnings,
    baseline: { days: base.days, tons: base.tons, ...baseSec }, post: { days: post.days, tons: post.tons, ...postSec },
    changePct: { kwh: pct(postSec.kwhPerTon, baseSec.kwhPerTon), fuel: pct(postSec.fuelLPerTon, baseSec.fuelLPerTon), steam: pct(postSec.steamPerTon, baseSec.steamPerTon), water: pct(postSec.waterPerTon, baseSec.waterPerTon) },
    rows, totalSaving, perMonth, perYear: perMonth * 12,
    paybackMonths: st.investment > 0 && perMonth > 0 ? st.investment / perMonth : null,
  };
}
export type SecReport = ReturnType<typeof secReport>; export type ResultsReport = ReturnType<typeof resultsReport>;
