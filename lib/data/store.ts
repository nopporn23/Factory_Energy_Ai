// ข้อมูลที่ผู้ใช้อัปโหลด (CSV/Excel): ค่ารายวัน, ยอดผลิต, บิลรายเดือน, อุปกรณ์/ชั่วโมงเดินเครื่อง, การตั้งค่า Baseline
// ถ้าไม่มีข้อมูลอัปโหลด ระบบใช้ข้อมูลจำลองเหมือนเดิม
import { load, save } from '@/lib/persist';
import type { Rec } from '@/lib/history';
import type { UtilityId } from '@/lib/types';

const DAY = 86_400_000;
export const diOf = (date: string) => Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY);
export const dateOfDi = (di: number) => new Date(di * DAY).toISOString().slice(0, 10);

export const DAILY_COLS = ['electric_kwh', 'electric_grid_kwh', 'electric_peak_kw', 'solar_kwh', 'water_main_m3', 'water_sub_m3', 'steam_tons', 'steam_fuel_l', 'air_nm3', 'air_kwh'] as const;
export type DailyCol = (typeof DAILY_COLS)[number];
export type DailyRow = Partial<Record<DailyCol, number>>;

export interface Bill { month: string; kwh?: number; peak_kw?: number; pf?: number; water_m3?: number; fuel_l?: number; total_baht?: number }
export interface Equip { id: string; name: string; type: string; location?: string; run_hours: number; as_of: string; pm_every_hours: number; last_pm_hours: number; duty_hours_per_day: number; note?: string }
export interface UploadLog { kind: string; at: number; rows: number; accepted: number; by: string; filename?: string }
export interface Settings { baselineStart: string; baselineEnd: string; projectStart: string; investment: number }
export interface Store {
  daily: Record<string, DailyRow>; production: Record<string, number>; bills: Record<string, Bill>;
  equipment: Equip[]; uploads: UploadLog[]; settings: Settings | null; pmLog?: { id: string; at: number; by: string; hours: number }[];
}
const FILE = 'store.json';
const empty = (): Store => ({ daily: {}, production: {}, bills: {}, equipment: [], uploads: [], settings: null });

interface Idx { daily: Map<number, DailyRow>; prod: Map<number, number>; v: number }
const g = globalThis as unknown as { __storeIdx?: Idx };
let version = 0;

export const getStore = (): Store => load<Store>(FILE, empty);
export function commit(s: Store): boolean { version++; g.__storeIdx = undefined; return save(FILE, s); }
function idx(): Idx {
  if (g.__storeIdx && g.__storeIdx.v === version) return g.__storeIdx;
  const s = getStore();
  const daily = new Map<number, DailyRow>(); for (const [d, r] of Object.entries(s.daily)) daily.set(diOf(d), r);
  const prod = new Map<number, number>(); for (const [d, t] of Object.entries(s.production)) prod.set(diOf(d), t);
  return (g.__storeIdx = { daily, prod, v: version });
}

/** ค่ารายวันที่อัปโหลด แปลงเป็นรูปแบบเดียวกับ dayRecord() — คืน null ถ้าวันนั้นไม่มีข้อมูลครบสำหรับหมวดนี้ */
export function overrideRecord(u: UtilityId, di: number): Rec | null {
  const r = idx().daily.get(di); if (!r) return null;
  switch (u) {
    case 'electric': {
      const grid = r.electric_grid_kwh; if (grid == null) return null;
      const kwh = r.electric_kwh ?? grid + (r.solar_kwh ?? 0);
      return { kwh, grid, peak: r.electric_peak_kw ?? (kwh / 24) * 1.35 };
    }
    case 'solar': return r.solar_kwh == null ? null : { kwh: r.solar_kwh, days: 1 };
    case 'water': return r.water_main_m3 == null ? null : { main: r.water_main_m3, subs: r.water_sub_m3 ?? r.water_main_m3 };
    case 'steam': return r.steam_tons == null || r.steam_fuel_l == null ? null : { tons: r.steam_tons, fuel: r.steam_fuel_l };
    case 'air': return r.air_nm3 == null || r.air_kwh == null ? null : { nm3: r.air_nm3, kwh: r.air_kwh };
  }
}
export const uploadedProduction = (di: number) => idx().prod.get(di);
export const hasUploadedDaily = () => idx().daily.size > 0;

export function summary() {
  const s = getStore(); const range = (keys: string[]) => (keys.length ? { from: keys.slice().sort()[0], to: keys.slice().sort().at(-1)!, n: keys.length } : null);
  return { daily: range(Object.keys(s.daily)), production: range(Object.keys(s.production)), bills: range(Object.keys(s.bills)), equipment: s.equipment.length, uploads: s.uploads.slice(-15).reverse() };
}

export function defaultSettings(now = Date.now()): Settings {
  const d = new Date(now + 7 * 3600_000); const y = d.getUTCFullYear(), m = d.getUTCMonth();
  const iso = (yy: number, mm: number, dd: number) => new Date(Date.UTC(yy, mm, dd)).toISOString().slice(0, 10);
  return { projectStart: iso(y, m - 3, 1), baselineStart: iso(y, m - 15, 1), baselineEnd: iso(y, m - 3, 0), investment: 0 };
}
export const getSettings = (): Settings => getStore().settings ?? defaultSettings();
