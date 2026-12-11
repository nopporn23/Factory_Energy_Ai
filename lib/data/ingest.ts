// ตรวจสอบและบันทึกแถวข้อมูลที่อัปโหลด (client แปลงไฟล์ CSV/Excel เป็น JSON แล้วส่งมา — เซิร์ฟเวอร์ตรวจซ้ำทั้งหมด)
import { commit, getStore, DAILY_COLS, diOf, type Bill, type Equip, type DailyRow, type Settings, defaultSettings } from '@/lib/data/store';
import { monthKey, norm, normRow, num, parseDate } from '@/lib/data/csv';

export const KINDS = ['daily', 'production', 'bills', 'equipment'] as const;
export type Kind = (typeof KINDS)[number];
export interface IngestResult { accepted: number; rejected: number; errors: string[]; persisted: boolean; note?: string }
const MAX_ROWS = 5000;

export function ingest(kind: Kind, rows: unknown[], by: string, filename?: string): IngestResult {
  if (!Array.isArray(rows)) throw new Error('rows ต้องเป็นอาร์เรย์');
  if (rows.length > MAX_ROWS) throw new Error(`แถวมากเกินไป (สูงสุด ${MAX_ROWS} แถวต่อครั้ง)`);
  const s = getStore(); const errors: string[] = []; let ok = 0;
  const err = (i: number, m: string) => { if (errors.length < 10) errors.push(`แถว ${i + 2}: ${m}`); };
  const today = Math.floor((Date.now() + 7 * 3600_000) / 86_400_000);
  const prodSeen = new Set<string>(); // ยอดผลิตหลายแถวในวันเดียวกัน (หลายผลิตภัณฑ์) รวมกัน — ล้างค่าเดิมของวันนั้นก่อนครั้งแรก
  rows.forEach((raw, i) => {
    if (typeof raw !== 'object' || raw === null) return err(i, 'รูปแบบแถวไม่ถูกต้อง');
    const r = normRow(raw as Record<string, unknown>);
    if (kind === 'daily') {
      const d = parseDate(r.date ?? r['วันที่']); if (!d) return err(i, 'คอลัมน์ date ไม่ถูกต้อง (ใช้ YYYY-MM-DD)');
      if (diOf(d) > today) return err(i, `วันที่ ${d} อยู่ในอนาคต`);
      const row: DailyRow = {}; let n = 0;
      for (const c of DAILY_COLS) { const v = num(r[c]); if (r[c] != null && r[c] !== '' && v == null) return err(i, `ค่า ${c} ไม่ใช่ตัวเลขที่ถูกต้อง (≥ 0)`); if (v != null) { row[c] = v; n++; } }
      if (!n) return err(i, 'ไม่มีค่าตัวเลขเลย');
      s.daily[d] = { ...(s.daily[d] ?? {}), ...row }; ok++;
    } else if (kind === 'production') {
      const d = parseDate(r.date ?? r['วันที่']); const t = num(r.production_tons ?? r.tons ?? r['ตัน']);
      if (!d) return err(i, 'คอลัมน์ date ไม่ถูกต้อง'); if (t == null) return err(i, 'คอลัมน์ production_tons ไม่ถูกต้อง');
      if (diOf(d) > today) return err(i, `วันที่ ${d} อยู่ในอนาคต`);
      if (!prodSeen.has(d)) { s.production[d] = 0; prodSeen.add(d); }
      s.production[d] += t; ok++;
    } else if (kind === 'bills') {
      const m = monthKey(r.month ?? r['เดือน']); if (!m) return err(i, 'คอลัมน์ month ไม่ถูกต้อง (ใช้ YYYY-MM)');
      const b: Bill = { month: m };
      for (const k of ['kwh', 'peak_kw', 'pf', 'water_m3', 'fuel_l', 'total_baht'] as const) { const v = num(r[k]); if (r[k] != null && r[k] !== '' && v == null) return err(i, `ค่า ${k} ไม่ถูกต้อง`); if (v != null) b[k] = v; }
      if (b.pf != null && b.pf > 1.0001) return err(i, 'pf ต้องอยู่ระหว่าง 0–1');
      s.bills[m] = { ...(s.bills[m] ?? { month: m }), ...b }; ok++;
    } else {
      const id = String(r.id ?? '').trim().slice(0, 40), name = String(r.name ?? '').trim().slice(0, 120);
      const rh = num(r.run_hours), pm = num(r.pm_every_hours), lp = num(r.last_pm_hours), duty = num(r.duty_hours_per_day), asOf = parseDate(r.as_of);
      if (!id || !name) return err(i, 'ต้องมี id และ name'); if (rh == null || pm == null || pm <= 0) return err(i, 'run_hours / pm_every_hours ไม่ถูกต้อง');
      const e: Equip = { id, name, type: String(r.type ?? '').trim().slice(0, 40) || 'อื่นๆ', location: String(r.location ?? '').trim().slice(0, 80) || undefined, run_hours: rh, as_of: asOf ?? new Date().toISOString().slice(0, 10), pm_every_hours: pm, last_pm_hours: lp ?? 0, duty_hours_per_day: Math.min(24, duty ?? 16), note: String(r.note ?? '').slice(0, 200) || undefined };
      const k = s.equipment.findIndex((x) => x.id === id); if (k >= 0) s.equipment[k] = e; else s.equipment.push(e); ok++;
    }
  });
  if (ok === 0) return { accepted: 0, rejected: rows.length, errors, persisted: true, note: 'ไม่มีแถวใดถูกบันทึก' };
  s.uploads.push({ kind, at: Date.now(), rows: rows.length, accepted: ok, by, filename: filename?.slice(0, 120) });
  s.uploads = s.uploads.slice(-100);
  const persisted = commit(s);
  return { accepted: ok, rejected: rows.length - ok, errors, persisted, note: persisted ? undefined : 'เขียนลงดิสก์ไม่ได้ — ข้อมูลอยู่ในหน่วยความจำจนกว่าเซิร์ฟเวอร์จะรีสตาร์ท (ผูก Volume ที่ DATA_DIR เพื่อให้ถาวร)' };
}

export function clearKind(kind: Kind | 'all', by: string) {
  const s = getStore();
  if (kind === 'daily' || kind === 'all') s.daily = {};
  if (kind === 'production' || kind === 'all') s.production = {};
  if (kind === 'bills' || kind === 'all') s.bills = {};
  if (kind === 'equipment' || kind === 'all') s.equipment = [];
  s.uploads.push({ kind: `clear:${kind}`, at: Date.now(), rows: 0, accepted: 0, by });
  return commit(s);
}
export function saveSettings(input: Partial<Settings>): Settings {
  const s = getStore(); const cur = s.settings ?? defaultSettings();
  const d = (v: unknown, fb: string) => parseDate(v) ?? fb;
  const next: Settings = { baselineStart: d(input.baselineStart, cur.baselineStart), baselineEnd: d(input.baselineEnd, cur.baselineEnd), projectStart: d(input.projectStart, cur.projectStart), investment: Math.max(0, Math.min(1e10, Number(input.investment) || 0)) };
  if (next.baselineStart > next.baselineEnd) throw new Error('วันเริ่ม Baseline ต้องก่อนวันสิ้นสุด');
  s.settings = next; commit(s); return next;
}
export const _norm = norm;
