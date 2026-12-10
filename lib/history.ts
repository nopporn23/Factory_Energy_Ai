// ข้อมูลย้อนหลังรายวัน/เดือน/ปี
// ⚠ ขณะนี้เป็นข้อมูลจำลอง (deterministic, seed ตามวันที่) — เมื่อใช้งานจริงต้องเก็บค่าจากมิเตอร์ลงฐานข้อมูล
//   (เช่น Railway Postgres) แล้วแทนที่ฟังก์ชัน dayRecord() ด้วย query ของจริง
import type { UtilityId } from '@/lib/types';
import { overrideRecord } from '@/lib/data/store';

export type Gran = 'day' | 'month' | 'year';
export type Rec = Record<string, number>;
const TH = 7 * 3600_000;
const DAY = 86_400_000;

/** 'mock' = ใช้ข้อมูลจำลอง; 'uploaded' ถ้ามีข้อมูลรายวันที่อัปโหลด (บางวันที่ไม่มีข้อมูลจะยังเป็นข้อมูลจำลอง) */
export const HISTORY_SOURCE = 'mock' as const;
export const SOLAR_KWP = 400;
const DELTA_H = 2443, FUEL_KJ = 38000; // ต้องสอดคล้องกับ lib/kpi.ts (ค่าประมาณ)

/* ---------- ตัวช่วยวันที่ (เวลาไทย) ---------- */
export const thDayIndex = (ms: number) => Math.floor((ms + TH) / DAY);
export const dateOf = (di: number) => new Date(di * DAY); // อ่านด้วย getUTC* = วันที่ตามเวลาไทย
const monthStart = (y: number, m: number) => Math.floor(Date.UTC(y, m, 1) / DAY);
export const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const WD = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

/* ---------- ตัวสุ่มแบบกำหนดค่าได้ ---------- */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const seedOf = (u: string, di: number) => { let h = 2166136261; for (const c of u) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ Math.imul(di, 2654435761)) >>> 0; };

const REF_DAY = Math.floor(Date.UTC(2026, 11, 1) / DAY);
const TREND: Record<UtilityId, number> = { electric: 0.04, solar: -0.005, water: 0.02, steam: 0.03, air: 0.05 };
const SEASON = [0.97, 0.98, 1.03, 1.06, 1.05, 1.0, 0.99, 0.99, 1.0, 1.0, 0.98, 0.97];
const SOLAR_SEASON = [0.98, 1.05, 1.1, 1.06, 0.95, 0.85, 0.8, 0.8, 0.82, 0.88, 0.95, 0.97];

function solarKwh(di: number) {
  const r = rng(seedOf('solar', di)); const d = dateOf(di);
  return Math.pow(1 + TREND.solar, (di - REF_DAY) / 365) * SOLAR_KWP * 5.3 * SOLAR_SEASON[d.getUTCMonth()] * (0.6 + 0.4 * r());
}

/** ค่ารายวันของแต่ละหมวด (ข้อมูลจำลอง) */
export function dayRecord(u: UtilityId, di: number): Rec {
  const o = overrideRecord(u, di); // ข้อมูลที่ผู้ใช้อัปโหลดมีสิทธิ์เหนือข้อมูลจำลอง
  if (o) return o;
  const r = rng(seedOf(u, di)); const d = dateOf(di);
  const dow = d.getUTCDay(), mo = d.getUTCMonth();
  const sun = dow === 0;
  const n = (a: number) => 1 + (r() - 0.5) * 2 * a;
  // แนวโน้มรายปี (จำลอง) อ้างอิง = 1.0 ที่ 1 ธ.ค. 2026 และวันผิดปกติสุ่มแบบกำหนดค่าได้ (~2.5% ของวัน)
  const trend = Math.pow(1 + TREND[u], (di - REF_DAY) / 365);
  const spike = u !== 'solar' && r() < 0.025 ? 1.18 + r() * 0.1 : 1;
  const k = trend * spike;
  switch (u) {
    case 'electric': {
      const kwh = 22000 * k * (sun ? 0.9 : 1) * SEASON[mo] * n(0.03);
      const sol = solarKwh(di);
      return { kwh, grid: Math.max(0, kwh - sol), peak: (kwh / 24) * 1.35 * n(0.04) };
    }
    case 'solar': return { kwh: solarKwh(di), days: 1 };
    case 'water': {
      const main = 960 * k * (sun ? 0.93 : 1) * SEASON[mo] * n(0.04);
      const leak = r() < 0.03 ? 0.08 : 0; // บางวันมีรั่ว (จำลอง)
      return { main, subs: main * (0.96 - leak + (r() - 0.5) * 0.01) };
    }
    case 'steam': {
      const tons = 125 * k * (sun ? 0.92 : 1) * n(0.04);
      const eff = 85 + (r() - 0.5) * 2.4 - (di % 365 > 300 ? 0.8 : 0);
      return { tons, fuel: (tons * 1000 * DELTA_H) / ((eff / 100) * FUEL_KJ) };
    }
    case 'air': {
      const nm3 = 26500 * k * (sun ? 0.9 : 1) * n(0.04);
      return { nm3, kwh: (nm3 / 1000) * 108 * n(0.02) };
    }
  }
}

/* ---------- นิยามตัวชี้วัดของแต่ละหมวด ---------- */
interface Metric { label: string; unit: string; dec: number }
export interface Def {
  primary: Metric; secondary: Metric;
  fields: Record<string, 'sum' | 'max'>;
  p: (r: Rec) => number; s: (r: Rec) => number;
  /** true = ค่าที่สูงขึ้นถือว่าไม่ดี (ใช้ตัดสินสถานะ) */
  upBad: boolean; secUpBad: boolean;
}
export const DEFS: Record<UtilityId, Def> = {
  electric: { primary: { label: 'พลังงานไฟฟ้ารวม (Grid + Solar)', unit: 'kWh', dec: 0 }, secondary: { label: 'Peak Demand โดยประมาณ', unit: 'kW', dec: 0 }, fields: { kwh: 'sum', grid: 'sum', peak: 'max' }, p: (r) => r.kwh, s: (r) => r.peak, upBad: true, secUpBad: true },
  solar: { primary: { label: 'พลังงานที่ผลิตได้', unit: 'kWh', dec: 0 }, secondary: { label: 'Yield ต่อวัน', unit: 'kWh/kWp', dec: 2 }, fields: { kwh: 'sum', days: 'sum' }, p: (r) => r.kwh, s: (r) => r.kwh / (SOLAR_KWP * Math.max(1, r.days)), upBad: false, secUpBad: false },
  water: { primary: { label: 'น้ำเข้าโรงงาน', unit: 'm³', dec: 0 }, secondary: { label: 'ส่วนต่างมิเตอร์หลัก-ย่อย', unit: '%', dec: 1 }, fields: { main: 'sum', subs: 'sum' }, p: (r) => r.main, s: (r) => (r.main > 0 ? ((r.main - r.subs) / r.main) * 100 : 0), upBad: true, secUpBad: true },
  steam: { primary: { label: 'ไอน้ำที่ผลิต', unit: 't', dec: 1 }, secondary: { label: 'ประสิทธิภาพ Boiler (ประมาณ)', unit: '%', dec: 1 }, fields: { tons: 'sum', fuel: 'sum' }, p: (r) => r.tons, s: (r) => (r.fuel > 0 ? ((r.tons * 1000 * DELTA_H) / (r.fuel * FUEL_KJ)) * 100 : 0), upBad: true, secUpBad: false },
  air: { primary: { label: 'ลมอัดที่ใช้', unit: 'Nm³', dec: 0 }, secondary: { label: 'Specific Energy', unit: 'kWh/1000Nm³', dec: 1 }, fields: { nm3: 'sum', kwh: 'sum' }, p: (r) => r.nm3, s: (r) => (r.nm3 > 0 ? (r.kwh / r.nm3) * 1000 : 0), upBad: true, secUpBad: true },
};

/** รวมค่ารายวันในช่วง [from, to) */
export function aggregate(u: UtilityId, from: number, to: number): Rec {
  const def = DEFS[u]; const out: Rec = {};
  for (const k of Object.keys(def.fields)) out[k] = 0;
  out.n = Math.max(0, to - from);
  for (let di = from; di < to; di++) {
    const r = dayRecord(u, di);
    for (const [k, m] of Object.entries(def.fields)) out[k] = m === 'sum' ? out[k] + r[k] : Math.max(out[k], r[k]);
  }
  return out;
}

export interface Point { key: string; label: string; from: number; to: number; days: number; p: number; s: number; change: number | null; rec: Rec }

export const CMP_LABEL: Record<Gran, string> = { day: 'เทียบวันเดียวกันของสัปดาห์ก่อน', month: 'เทียบเดือนเดียวกันของปีก่อน', year: 'เทียบปีก่อน' };

function periodRange(g: Gran, now: number, offset: number): { from: number; to: number; label: string; key: string } {
  const today = thDayIndex(now); const d = dateOf(today);
  if (g === 'day') {
    const di = today - offset; const x = dateOf(di);
    return { from: di, to: di + 1, key: String(di), label: `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]} (${WD[x.getUTCDay()]})` };
  }
  if (g === 'month') {
    const idx = d.getUTCFullYear() * 12 + d.getUTCMonth() - offset; const y = Math.floor(idx / 12), m = idx % 12;
    return { from: monthStart(y, m), to: monthStart(y, m + 1), key: `${y}-${m + 1}`, label: `${MONTHS[m]} ${String((y + 543) % 100).padStart(2, '0')}` };
  }
  const y = d.getUTCFullYear() - offset;
  return { from: monthStart(y, 0), to: monthStart(y + 1, 0), key: String(y), label: String(y + 543) };
}

/** อนุกรมเวลาของช่วงที่ครบแล้วล่าสุด `count` ช่วง (เก่า → ใหม่) */
export function series(u: UtilityId, g: Gran, count: number, now = Date.now()): Point[] {
  const def = DEFS[u]; const lag = g === 'day' ? 7 : g === 'month' ? 12 : 1;
  const pts: Point[] = [];
  for (let off = count; off >= 1; off--) {
    const pr = periodRange(g, now, off); const rec = aggregate(u, pr.from, pr.to);
    const ref = periodRange(g, now, off + lag); const rr = aggregate(u, ref.from, ref.to);
    const p = def.p(rec), pp = def.p(rr);
    pts.push({ ...pr, days: pr.to - pr.from, p, s: def.s(rec), change: pp ? ((p - pp) / pp) * 100 : null, rec });
  }
  return pts;
}

export interface Summary {
  yesterday: { p: number; s: number }; avg7: number; avg30: number; std30: number; s30: number;
  mtd: { p: number; prev: number; days: number }; ytd: { p: number; prev: number; days: number };
}
export function summary(u: UtilityId, now = Date.now()): Summary {
  const def = DEFS[u]; const today = thDayIndex(now); const d = dateOf(today);
  const y = today - 1;
  const vals30 = Array.from({ length: 30 }, (_, i) => def.p(aggregate(u, y - 29 + i, y - 28 + i)));
  const avg30 = vals30.reduce((a, b) => a + b, 0) / 30;
  const std30 = Math.sqrt(vals30.reduce((a, b) => a + (b - avg30) ** 2, 0) / 30);
  const avg7 = Array.from({ length: 7 }, (_, i) => def.p(aggregate(u, y - 7 + i, y - 6 + i))).reduce((a, b) => a + b, 0) / 7;
  const yr = aggregate(u, y, y + 1);
  const ms = monthStart(d.getUTCFullYear(), d.getUTCMonth()), dn = today - ms;
  const pm = monthStart(d.getUTCFullYear(), d.getUTCMonth() - 1);
  const ys = monthStart(d.getUTCFullYear(), 0), yn = today - ys;
  const pys = monthStart(d.getUTCFullYear() - 1, 0);
  return {
    yesterday: { p: def.p(yr), s: def.s(yr) }, avg7, avg30, std30,
    s30: def.s(aggregate(u, y - 29, y + 1)),
    mtd: { p: def.p(aggregate(u, ms, today)), prev: def.p(aggregate(u, pm, pm + dn)), days: dn },
    ytd: { p: def.p(aggregate(u, ys, today)), prev: def.p(aggregate(u, pys, pys + yn)), days: yn },
  };
}
