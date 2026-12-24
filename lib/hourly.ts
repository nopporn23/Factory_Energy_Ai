// บันทึกค่าเฉลี่ยรายชั่วโมงจากข้อมูลสด (Load/Grid/Solar kW) เพื่อทำ Heatmap และแนวโน้มระยะยาว
// - เก็บผลรวม+จำนวนตัวอย่างต่อชั่วโมง (เวลาไทย UTC+7) → ค่าเฉลี่ย = ผลรวม ÷ จำนวนตัวอย่าง
// - เก็บใน DATA_DIR/hourly.json ผ่าน lib/persist.ts · เก็บย้อนหลังไม่เกิน 120 วัน
// - เขียนดิสก์อย่างช้าทุก 60 วินาที และทันทีเมื่อขึ้นชั่วโมงใหม่ · recordHourly() ถูกเรียกทุก ~1 วินาที จึงต้องเบาและห้าม throw
// - ไม่บันทึกตัวอย่างเมื่อมิเตอร์หลัก EM-01 ออฟไลน์ (ค่าค้าง ไม่ใช่ค่าจริง)
// - แต่ละชั่วโมงจำ "สัดส่วนตัวอย่างที่มาจากระบบจำลอง (mock)" ไว้ เพื่อให้ UI ติดป้าย ข้อมูลจำลอง ได้ตรงความจริง
import type { Snapshot } from '@/lib/types';
import { load, save } from '@/lib/persist';
import { sinkActive, syncHours } from '@/lib/dbSink';

const FILE = 'hourly.json';
export const TH_MS = 7 * 3600_000;
export const HOUR_MS = 3600_000;
const KEEP_HOURS = 120 * 24;
const FLUSH_MS = 60_000;
/** ชั่วโมงที่มีตัวอย่างน้อยกว่านี้ (≈ 1 นาทีของข้อมูล 1 Hz) ถือว่าไม่ครบ ไม่นำไปคำนวณ Heatmap */
export const MIN_SAMPLES = 60;

interface H { n: number; l: number; g: number; s: number; m: number }
interface HStore { v: 1; hours: Record<string, H> }
interface St { store: HStore; lastIdx: number; lastFlush: number }
const gl = globalThis as unknown as { __hourly?: St };

function state(): St {
  if (gl.__hourly) return gl.__hourly;
  let store: HStore;
  try { store = load<HStore>(FILE, () => ({ v: 1, hours: {} })); } catch { store = { v: 1, hours: {} }; }
  if (!store || typeof store !== 'object' || !store.hours || typeof store.hours !== 'object') store = { v: 1, hours: {} };
  return (gl.__hourly = { store, lastIdx: -1, lastFlush: Date.now() });
}

function flush(s: St, now: number) {
  const minIdx = Math.floor((now + TH_MS) / HOUR_MS) - KEEP_HOURS;
  for (const k of Object.keys(s.store.hours)) if (Number(k) < minIdx) delete s.store.hours[k];
  save(FILE, s.store);
  s.lastFlush = now;
}

export const allHours = (): [number, H][] => Object.entries(state().store.hours).map(([k, v]) => [Number(k), v] as [number, H]);

export function recordHourly(snap: Snapshot): void {
  try {
    const k = snap?.kpi; if (!k) return;
    if (!Number.isFinite(k.loadKw) || !Number.isFinite(k.gridKw) || !Number.isFinite(k.solarKw)) return;
    const em = snap.meters?.find((m) => m.id === 'EM-01'); if (em && em.online === false) return;
    const now = snap.ts || Date.now(); const idx = Math.floor((now + TH_MS) / HOUR_MS);
    const s = state();
    const h = (s.store.hours[idx] ??= { n: 0, l: 0, g: 0, s: 0, m: 0 });
    h.n++; h.l += Math.max(0, k.loadKw); h.g += Math.max(0, k.gridKw); h.s += Math.max(0, k.solarKw);
    if (snap.source === 'mock') h.m++;
    if (idx !== s.lastIdx) { const first = s.lastIdx < 0; s.lastIdx = idx; if (!first) { flush(s, now); const prev = idx - 1; if (sinkActive() && s.store.hours[prev]) void syncHours([[prev, s.store.hours[prev]]]).catch(() => undefined); } }
    else if (now - s.lastFlush >= FLUSH_MS) flush(s, now);
  } catch { /* ห้ามกระทบการอ่านค่า */ }
}

export interface HourRow { idx: number; n: number; loadKw: number; gridKw: number; solarKw: number; mockShare: number }
/** ค่าเฉลี่ยรายชั่วโมงที่บันทึกไว้ (เรียงเก่า → ใหม่) · idx = ชั่วโมงตามเวลาไทย: new Date(idx*3600000) อ่านด้วย getUTC* */
export function hourlyRows(): HourRow[] {
  try {
    return Object.entries(state().store.hours)
      .filter(([, h]) => h && h.n > 0)
      .map(([k, h]) => ({ idx: Number(k), n: h.n, loadKw: h.l / h.n, gridKw: h.g / h.n, solarKw: h.s / h.n, mockShare: h.m / h.n }))
      .sort((a, b) => a.idx - b.idx);
  } catch { return []; }
}
