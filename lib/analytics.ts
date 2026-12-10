// รวมข้อมูลสำหรับหน้า Analytics (คำนวณฝั่ง server ทั้งหมด) — ใช้ซ้ำฟังก์ชันที่มีอยู่: history/cost/carbon/sec/hourly
// ⚠ ข้อมูลย้อนหลังเป็นข้อมูลจำลองจนกว่าจะอัปโหลดข้อมูลจริง · Heatmap ใช้ค่าที่บันทึกจริงเมื่อมี ≥ 48 ชั่วโมง ไม่เช่นนั้นใช้โปรไฟล์ DEMO
import { DEFS, MONTHS, aggregate, dateOf, dayRecord, thDayIndex } from '@/lib/history';
import { costReport } from '@/lib/cost';
import { carbonReport } from '@/lib/carbon';
import { resultsReport, secReport, dataFlags } from '@/lib/sec';
import { getStore } from '@/lib/data/store';
import { HOUR_MS, MIN_SAMPLES, hourlyRows } from '@/lib/hourly';
import { TARIFF, TARIFF_IS_SAMPLE } from '@/config/tariffs';
import { EF, EF_IS_SAMPLE } from '@/config/emission';
import { electricFlows, steamFlows } from '@/components/charts/flows';
import type { Snapshot, UtilityId } from '@/lib/types';

const DAY = 86_400_000;
export const DOW_LABELS = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'] as const; // เรียงจันทร์ → อาทิตย์
export const MIN_RECORDED_HOURS = 48;

/** โปรไฟล์รูปร่างโหลดรายชั่วโมง (สมมติ — ไม่ใช่ค่าที่วัด): โรงงานเดินกระบวนการต่อเนื่อง 24 ชม. โหลดกลางวัน (07–18 น.) สูงกว่ากลางคืน ~10–15% และมี Dip ช่วงพักเที่ยง */
export const DEMO_SHAPE_RAW = [0.90, 0.90, 0.90, 0.90, 0.90, 0.91, 0.95, 1.02, 1.08, 1.09, 1.09, 1.07, 0.99, 0.99, 1.07, 1.09, 1.08, 1.05, 1.0, 0.95, 0.93, 0.92, 0.91, 0.90];
const shapeMean = DEMO_SHAPE_RAW.reduce((a, b) => a + b, 0) / 24;
export const DEMO_SHAPE = DEMO_SHAPE_RAW.map((v) => v / shapeMean); // เฉลี่ย = 1 → ค่าเฉลี่ยรายวันคงเดิม

const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : null);
const monthStart = (y: number, m: number) => Math.floor(Date.UTC(y, m, 1) / DAY);
const dm = (di: number) => { const d = dateOf(di); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };

/* ---------- 5) เปรียบเทียบช่วงเวลา ---------- */
export type CmpGran = 'day' | 'week' | 'month' | 'year';
export const CMP_UTILS: UtilityId[] = ['electric', 'water', 'steam', 'air'];
export interface CmpPoint { label: string; short: string; cur: number; ref: number; refLabel: string; changePct: number | null; days: number }
interface Range { from: number; to: number; label: string; short: string }

function range(g: CmpGran, off: number, today: number): Range {
  if (g === 'day') { const di = today - off; return { from: di, to: di + 1, label: dm(di), short: String(dateOf(di).getUTCDate()) }; }
  if (g === 'week') { const to = today - 7 * (off - 1), from = to - 7; return { from, to, label: `${dm(from)} – ${dm(to - 1)}`, short: dm(from) }; }
  const d = dateOf(today);
  if (g === 'month') {
    const idx = d.getUTCFullYear() * 12 + d.getUTCMonth() - off, y = Math.floor(idx / 12), m = idx % 12;
    return { from: monthStart(y, m), to: monthStart(y, m + 1), label: `${MONTHS[m]} ${y + 543}`, short: MONTHS[m] };
  }
  const y = d.getUTCFullYear() - off;
  return { from: monthStart(y, 0), to: monthStart(y + 1, 0), label: `ปี ${y + 543}`, short: String(y + 543) };
}
/** ช่วงอ้างอิงที่ใช้เทียบ: วัน→วันเดียวกันของสัปดาห์ก่อน · สัปดาห์→สัปดาห์ก่อนหน้า · เดือน→เดือนเดียวกันของปีก่อน · ปี→ปีก่อน */
const REF_OFF: Record<CmpGran, number> = { day: 7, week: 1, month: 12, year: 1 };
export const CMP_REF_TEXT: Record<CmpGran, string> = { day: 'วันเดียวกันของสัปดาห์ก่อน', week: 'สัปดาห์ก่อนหน้า', month: 'เดือนเดียวกันของปีก่อน', year: 'ปีก่อน' };
const CMP_N: Record<CmpGran, number> = { day: 14, week: 8, month: 12, year: 3 };

export function comparison(u: UtilityId, g: CmpGran, now: number): CmpPoint[] {
  const today = thDayIndex(now); const def = DEFS[u]; const out: CmpPoint[] = [];
  const val = (r: Range) => def.p(aggregate(u, r.from, r.to));
  for (let off = CMP_N[g]; off >= 1; off--) {
    const r = range(g, off, today);
    // ช่วงอ้างอิง: วัน = ย้อน 7 วัน · สัปดาห์ = ย้อน 7 วัน · เดือน/ปี = ย้อนปีปฏิทิน
    let ref: Range;
    if (g === 'day') ref = range('day', off + 7, today);
    else if (g === 'week') ref = range('week', off + 1, today);
    else if (g === 'month') ref = range('month', off + 12, today);
    else ref = range('year', off + 1, today);
    const cur = val(r), rv = val(ref);
    out.push({ label: r.label, short: r.short, cur, ref: rv, refLabel: ref.label, changePct: pct(cur, rv), days: r.to - r.from });
  }
  return out;
}

/* ---------- 4) Heatmap ---------- */
export interface Heat {
  source: 'recorded' | 'demo'; recordedSource: 'real' | 'mock' | 'mixed' | null;
  recordedHours: number; minRequired: number; since: string | null;
  metric: 'loadKw'; unit: 'kW'; rows: readonly string[];
  matrix: (number | null)[][]; counts: number[][]; min: number; max: number;
  demoNote: string;
}
const emptyM = <T,>(v: T) => Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => v));

export function heatmap(now: number): { heat: Heat; recent: { label: string; load: number | null; grid: number | null; solar: number | null; partial: boolean }[]; recentSource: Heat['recordedSource']; recentHours: number } {
  const rows = hourlyRows();
  const good = rows.filter((r) => r.n >= MIN_SAMPLES);
  let matrix: (number | null)[][] = emptyM<number | null>(null), counts = emptyM(0);
  let source: Heat['source'] = 'demo', recordedSource: Heat['recordedSource'] = null, since: string | null = null;
  if (good.length >= MIN_RECORDED_HOURS) {
    source = 'recorded';
    const sum = emptyM(0);
    for (const r of good) { const d = new Date(r.idx * HOUR_MS); const dow = (d.getUTCDay() + 6) % 7, h = d.getUTCHours(); sum[dow][h] += r.loadKw; counts[dow][h]++; }
    matrix = sum.map((row, i) => row.map((s, h) => (counts[i][h] ? s / counts[i][h] : null)));
    const mockish = good.reduce((a, r) => a + r.mockShare, 0) / good.length;
    recordedSource = mockish > 0.99 ? 'mock' : mockish < 0.01 ? 'real' : 'mixed';
    since = new Date(good[0].idx * HOUR_MS).toISOString().slice(0, 10);
  } else {
    // DEMO: ค่าเฉลี่ยรายวันจากข้อมูลรายวัน (lib/history, 28 วันล่าสุด) × รูปร่างโหลดรายชั่วโมงสมมติ DEMO_SHAPE
    const today = thDayIndex(now); const acc = Array.from({ length: 7 }, () => ({ s: 0, n: 0 }));
    for (let di = today - 28; di < today; di++) { const dow = (dateOf(di).getUTCDay() + 6) % 7; acc[dow].s += dayRecord('electric', di).kwh / 24; acc[dow].n++; }
    matrix = acc.map((a) => DEMO_SHAPE.map((s) => (a.n ? (a.s / a.n) * s : null)));
    counts = emptyM(0);
  }
  const vals = matrix.flat().filter((v): v is number => v != null);
  const heat: Heat = {
    source, recordedSource, recordedHours: good.length, minRequired: MIN_RECORDED_HOURS, since, metric: 'loadKw', unit: 'kW', rows: DOW_LABELS, matrix, counts,
    min: vals.length ? Math.min(...vals) : 0, max: vals.length ? Math.max(...vals) : 0,
    demoNote: 'DEMO = ค่าเฉลี่ยรายวันจากข้อมูลรายวัน (28 วันล่าสุด) × รูปร่างโหลดรายชั่วโมงที่สมมติไว้ (กลางวันสูงกว่ากลางคืน, Dip ช่วงพักเที่ยง) — ไม่ใช่ค่าที่วัดได้',
  };
  // แนวโน้มรายชั่วโมง 48 ชม. ล่าสุดจากค่าที่บันทึก
  const curIdx = Math.floor((now + 7 * 3600_000) / HOUR_MS); const byIdx = new Map(rows.map((r) => [r.idx, r]));
  const recent: { label: string; load: number | null; grid: number | null; solar: number | null; partial: boolean }[] = [];
  let have = 0; let mock = 0;
  for (let i = curIdx - 47; i <= curIdx; i++) {
    const r = byIdx.get(i); const d = new Date(i * HOUR_MS); const label = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${String(d.getUTCHours()).padStart(2, '0')}:00`;
    const ok = !!r && (r.n >= MIN_SAMPLES || (i === curIdx && r.n >= 10));
    if (ok) { have++; mock += r!.mockShare; }
    recent.push({ label, load: ok ? r!.loadKw : null, grid: ok ? r!.gridKw : null, solar: ok ? r!.solarKw : null, partial: !!r && r.n < MIN_SAMPLES });
  }
  const rs = have ? (mock / have > 0.99 ? 'mock' : mock / have < 0.01 ? 'real' : 'mixed') : null;
  return { heat, recent, recentSource: rs, recentHours: have };
}

/* ---------- 6) Peak demand ---------- */
function peakDays(now: number) {
  const today = thDayIndex(now);
  const days = Array.from({ length: 30 }, (_, i) => {
    const di = today - 30 + i; const r = dayRecord('electric', di);
    const gridShare = r.kwh > 0 ? r.grid / r.kwh : 1;
    return { di, label: dm(di), peakKw: r.peak, gridPeakKw: r.peak * gridShare, kwh: r.kwh };
  });
  let mi = 0; days.forEach((d, i) => { if (d.peakKw > days[mi].peakKw) mi = i; });
  const m = days[mi]; const rate = TARIFF.demand;
  return {
    days, maxIdx: mi, maxKw: m.peakKw, maxGridKw: m.gridPeakKw, maxLabel: m.label, avgKw: days.reduce((a, d) => a + d.peakKw, 0) / days.length,
    rate, rateIsSample: TARIFF_IS_SAMPLE, demandCostBaht: m.gridPeakKw * rate,
    formula: 'ค่า Demand ≈ Peak ฝั่ง Grid (kW) × อัตรา (฿/kW·เดือน) · Peak ฝั่ง Grid ≈ Peak รวม × (kWh Grid ÷ kWh รวม) ของวันนั้น (วิธีเดียวกับหน้า ค่าใช้จ่าย)',
    scenarios: [5, 10, 15].map((p) => ({ pct: p, kw: (m.gridPeakKw * p) / 100, baht: (m.gridPeakKw * p * rate) / 100 })),
  };
}

/* ---------- main ---------- */
export function analyticsReport(now = Date.now(), snap: Snapshot | null = null) {
  const flags = { ...dataFlags(), efIsSample: EF_IS_SAMPLE, historySource: dataFlags().dailyUploaded ? ('uploaded' as const) : ('mock' as const), settingsSet: !!getStore().settings, liveSource: snap?.source ?? null };
  const hm = heatmap(now);
  const cr = costReport(now); const lastC = cr.months[cr.months.length - 1];
  const cb = carbonReport(now);
  const sec = secReport(now); const res = resultsReport(now);
  const avg = (k: 'kwhPerTon' | 'fuelLPerTon' | 'waterPerTon') => sec.months.reduce((a, m) => a + m[k], 0) / sec.months.length;
  const avg12 = { kwhPerTon: avg('kwhPerTon'), fuelLPerTon: avg('fuelLPerTon'), waterPerTon: avg('waterPerTon') };
  const baseline = { kwhPerTon: res.baseline.kwhPerTon, fuelLPerTon: res.baseline.fuelLPerTon, waterPerTon: res.baseline.waterPerTon };
  const cmp: Record<string, Record<string, CmpPoint[]>> = {};
  for (const u of CMP_UTILS) { cmp[u] = {}; for (const g of ['day', 'week', 'month', 'year'] as CmpGran[]) cmp[u][g] = comparison(u, g, now); }
  const units = Object.fromEntries(CMP_UTILS.map((u) => [u, { unit: DEFS[u].primary.unit, label: DEFS[u].primary.label, dec: DEFS[u].primary.dec }]));
  return {
    ts: now, flags, tariff: TARIFF, ef: EF,
    live: snap ? { ts: snap.ts, source: snap.source, electric: electricFlows(snap.meters), steam: steamFlows(snap.meters) } : null,
    hourly: { ...hm.heat, recent: hm.recent, recentSource: hm.recentSource, recentHours: hm.recentHours },
    split: {
      cost: { label: lastC.label, items: [{ key: 'electric', label: 'ค่าไฟ (พลังงาน)', baht: lastC.electric }, { key: 'demand', label: 'ค่าไฟ (Demand)', baht: lastC.demand }, { key: 'water', label: 'ค่าน้ำ', baht: lastC.water }, { key: 'fuel', label: 'ค่าน้ำมันเตา', baht: lastC.fuel }], total: lastC.total },
      carbon: { label: cb.last.label, scope1: cb.last.scope1, scope2: cb.last.scope2, total: cb.last.total },
    },
    comparison: { units, data: cmp, refText: CMP_REF_TEXT },
    peak: peakDays(now),
    sec: { months: sec.months.map((m) => ({ label: m.label, tons: m.tons, kwhPerTon: m.kwhPerTon, fuelLPerTon: m.fuelLPerTon, waterPerTon: m.waterPerTon, kwh: m.kwh, fuelL: m.fuelL, waterM3: m.waterM3 })), avg12, baseline, baselineIsUser: flags.settingsSet, baselineRange: { start: res.settings.baselineStart, end: res.settings.baselineEnd } },
    carbon: { months: cb.months.map((m) => ({ label: m.label, scope1: m.scope1, scope2: m.scope2, total: m.total })), ef: cb.ef, efIsSample: cb.efIsSample },
  };
}
export type AnalyticsReport = ReturnType<typeof analyticsReport>;
