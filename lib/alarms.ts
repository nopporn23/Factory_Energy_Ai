// Alarm engine — วงจรชีวิต Alarm: raise → active → (ack) → clear, พร้อม debounce และเก็บถาวรใน DATA_DIR/alarms.json
// ⚠ ใช้เพื่อการเฝ้าสังเกตเท่านั้น — ไม่ทดแทนระบบ Alarm/Interlock เพื่อความปลอดภัยของโรงงาน
import { load, save } from '@/lib/persist';
import type { Alert, MeterReading, Snapshot } from '@/lib/types';

export type AlarmLevel = 'critical' | 'warning';
export type AlarmUtility = 'electric' | 'solar' | 'water' | 'steam' | 'air';
export interface AlarmRec {
  id: string; key: string; level: AlarmLevel; utility: AlarmUtility; equipment: string; text: string;
  value: number | null; unit: string; threshold: number | null;
  raisedAt: number; clearedAt: number | null; ackedAt: number | null; ackedBy: string | null;
}
export interface AlarmCounts { critical: number; warning: number; unacked: number; total: number }
export interface AlarmView { ts: number; counts: AlarmCounts; active: AlarmRec[]; history: AlarmRec[] }

/** จำนวน tick ติดกันที่ต้องพบ/ไม่พบเงื่อนไข ก่อน raise/clear (กัน chatter) */
export const DEBOUNCE_TICKS = 3;
const HISTORY_MAX = 500, VIEW_HISTORY_MAX = 200, SAVE_MIN_MS = 3000, FILE = 'alarms.json';

interface State { active: AlarmRec[]; history: AlarmRec[] }
interface Rt { present: Map<string, number>; absent: Map<string, number>; pending: Map<string, Alert>; lastSave: number; dirty: boolean }
const g = globalThis as unknown as { __alarmRt?: Rt };
const rt = (): Rt => (g.__alarmRt ??= { present: new Map(), absent: new Map(), pending: new Map(), lastSave: 0, dirty: false });

const UTIL = new Set(['electric', 'solar', 'water', 'steam', 'air']);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
function sanitize(r: unknown): AlarmRec | null {
  const x = r as Partial<AlarmRec> | null;
  if (!x || typeof x.id !== 'string' || typeof x.key !== 'string' || typeof x.raisedAt !== 'number') return null;
  return {
    id: x.id, key: x.key, level: x.level === 'critical' ? 'critical' : 'warning',
    utility: (UTIL.has(String(x.utility)) ? x.utility : 'electric') as AlarmUtility,
    equipment: String(x.equipment ?? x.key), text: String(x.text ?? ''), value: num(x.value), unit: String(x.unit ?? ''), threshold: num(x.threshold),
    raisedAt: x.raisedAt, clearedAt: num(x.clearedAt), ackedAt: num(x.ackedAt), ackedBy: typeof x.ackedBy === 'string' ? x.ackedBy : null,
  };
}
function state(): State {
  const s = load<State>(FILE, () => ({ active: [], history: [] }));
  if (!Array.isArray(s.active) || !Array.isArray(s.history)) { s.active = []; s.history = []; }
  if (!(s as State & { __ok?: boolean }).__ok) { // ครั้งแรกหลังโหลดไฟล์: ตรวจรูปแบบ
    s.active = s.active.map(sanitize).filter(Boolean) as AlarmRec[];
    s.history = s.history.map(sanitize).filter(Boolean) as AlarmRec[];
    Object.defineProperty(s, '__ok', { value: true, enumerable: false });
  }
  return s;
}
function persist(force = false) {
  const r = rt(), now = Date.now();
  if (!force && (!r.dirty || now - r.lastSave < SAVE_MIN_MS)) return;
  save(FILE, state()); r.lastSave = now; r.dirty = false;
}
const uid = (key: string, t: number) => `${key}-${t.toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** เรียกทุก tick จาก lib/source.ts (~1 วินาที) */
export function processAlarms(snap: { ts: number; alerts: Alert[]; meters: MeterReading[] } | Snapshot): void {
  const r = rt(), s = state(), now = Date.now();
  const incoming = new Map<string, Alert>();
  for (const a of snap.alerts ?? []) incoming.set(a.id, a);
  let force = false, dirty = false;

  for (const [key, a] of incoming) {
    const level: AlarmLevel = a.level === 'crit' ? 'critical' : 'warning';
    const cur = s.active.find((x) => x.key === key);
    if (cur) {
      r.absent.delete(key); r.pending.delete(key);
      const nv = num(a.value), nt = num(a.threshold), eqp = a.equipment ?? cur.equipment;
      if (cur.level !== level || cur.text !== a.text || cur.value !== nv || cur.threshold !== nt || cur.equipment !== eqp) {
        if (cur.level !== level) force = true;
        Object.assign(cur, { level, text: a.text, value: nv, threshold: nt, equipment: eqp, unit: a.unit ?? cur.unit, utility: a.utility });
        dirty = true;
      }
      continue;
    }
    const n = (r.present.get(key) ?? 0) + 1; r.present.set(key, n); r.pending.set(key, a);
    if (n >= DEBOUNCE_TICKS) {
      s.active.push({
        id: uid(key, now), key, level, utility: a.utility, equipment: a.equipment ?? key, text: a.text,
        value: num(a.value), unit: a.unit ?? '', threshold: num(a.threshold), raisedAt: now, clearedAt: null, ackedAt: null, ackedBy: null,
      });
      r.present.delete(key); r.pending.delete(key); force = dirty = true;
    }
  }
  for (const key of [...r.present.keys()]) if (!incoming.has(key)) { r.present.delete(key); r.pending.delete(key); }

  for (const cur of [...s.active]) {
    if (incoming.has(cur.key)) continue;
    const n = (r.absent.get(cur.key) ?? 0) + 1; r.absent.set(cur.key, n);
    if (n >= DEBOUNCE_TICKS) {
      cur.clearedAt = now; s.active = s.active.filter((x) => x !== cur);
      s.history.unshift(cur); if (s.history.length > HISTORY_MAX) s.history.length = HISTORY_MAX;
      r.absent.delete(cur.key); force = dirty = true;
    }
  }
  if (dirty) r.dirty = true;
  if (force) persist(true); else persist();
}

const byView = (a: AlarmRec, b: AlarmRec) => (a.level === b.level ? b.raisedAt - a.raisedAt : a.level === 'critical' ? -1 : 1);

export function getAlarms(): AlarmView {
  const s = state();
  const active = [...s.active].sort(byView);
  return {
    ts: Date.now(),
    counts: {
      critical: active.filter((x) => x.level === 'critical').length, warning: active.filter((x) => x.level === 'warning').length,
      unacked: active.filter((x) => x.ackedAt == null).length, total: active.length,
    },
    active,
    history: [...s.history].sort((a, b) => (b.clearedAt ?? 0) - (a.clearedAt ?? 0)).slice(0, VIEW_HISTORY_MAX),
  };
}

/** รับทราบ alarm ที่ยังใช้งานอยู่ (id หรือ 'all') — คืนจำนวนที่รับทราบเพิ่ม */
export function ackAlarm(id: string | 'all', by: string): number {
  const s = state(), now = Date.now(); let n = 0;
  for (const a of s.active) if ((id === 'all' || a.id === id) && a.ackedAt == null) { a.ackedAt = now; a.ackedBy = by; n++; }
  if (n) { rt().dirty = true; persist(true); }
  return n;
}
