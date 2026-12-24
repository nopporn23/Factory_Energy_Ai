// อุปกรณ์ที่ผู้ใช้เพิ่มเอง + การแก้ IP/พอร์ต/Unit ID ของอุปกรณ์เดิม — เก็บใน DATA_DIR/devices.custom.json
// (⚠ บน Railway ต้องผูก Volume ที่ DATA_DIR ไม่เช่นนั้นหายเมื่อ redeploy)
// ใช้กับ DATA_SOURCE=modbus / push · โหมด mock ไม่อ่านอุปกรณ์จริง
import { DEVICES } from '@/config/devices';
import { load, save } from '@/lib/persist';
import type { DeviceDef, FieldDef, UtilityId } from '@/lib/types';

const FILE = 'devices.custom.json';
const UTILS: UtilityId[] = ['electric', 'solar', 'water', 'steam', 'air'];
export interface Override { host?: string; port?: number; unit?: number; name?: string; disabled?: boolean }
interface Store { v: 1; custom: DeviceDef[]; overrides: Record<string, Override> }
const empty = (): Store => ({ v: 1, custom: [], overrides: {} });
const st = (): Store => { const s = load<Store>(FILE, empty); if (!s || !Array.isArray(s.custom) || typeof s.overrides !== 'object' || !s.overrides) return empty(); return s; };

export const isBuiltin = (id: string) => DEVICES.some((d) => d.id === id);

/** รายการอุปกรณ์ที่ใช้งานจริง (ของเดิมที่ปรับค่าแล้ว + ของที่เพิ่มเอง, ไม่รวมที่ปิดไว้) */
export function getDevices(): DeviceDef[] {
  const s = st();
  const base = DEVICES.map((d) => { const o = s.overrides[d.id]; return o ? { ...d, host: o.host ?? d.host, port: o.port ?? d.port, unit: o.unit ?? d.unit, name: o.name ?? d.name } : d; });
  return [...base, ...s.custom].filter((d) => !s.overrides[d.id]?.disabled);
}
export const customIds = () => new Set(st().custom.map((d) => d.id));
export const getOverrides = () => st().overrides;
export const getCustom = () => st().custom;

/** รายการทั้งหมดสำหรับหน้าจัดการ (รวมที่ปิดไว้) */
export function listManage() {
  const s = st();
  const base = DEVICES.map((d) => { const o = s.overrides[d.id] ?? {}; return { id: d.id, utility: d.utility, name: o.name ?? d.name, host: o.host ?? d.host, port: o.port ?? d.port, unit: o.unit ?? d.unit, builtin: true, disabled: !!o.disabled, fields: d.fields.length, edited: !!(o.host || o.port || o.unit || o.name) }; });
  const cust = s.custom.map((d) => ({ id: d.id, utility: d.utility, name: d.name, host: d.host, port: d.port, unit: d.unit, builtin: false, disabled: !!s.overrides[d.id]?.disabled, fields: d.fields.length, edited: false }));
  return [...base, ...cust];
}

const HOST_RE = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}|[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?)$/;
/** ตรวจ host/IP: รับ IPv4 หรือชื่อโฮสต์; ปฏิเสธ loopback/link-local/0.0.0.0 (กันใช้เซิร์ฟเวอร์เป็นตัวยิงไปที่อื่น) */
export function checkHost(h: unknown): string | null {
  if (typeof h !== 'string') return 'ต้องระบุ IP หรือชื่อโฮสต์';
  const v = h.trim();
  if (!HOST_RE.test(v)) return 'IP/ชื่อโฮสต์ไม่ถูกต้อง';
  if (/^(0\.|127\.|169\.254\.)/.test(v) || v === 'localhost' || /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(v) && /^(22[4-9]|2[3-5]\d)\./.test(v)) return 'ไม่อนุญาตที่อยู่นี้ (loopback / link-local / multicast / 0.x)';
  return null;
}
const int = (x: unknown, lo: number, hi: number) => { const n = Number(x); return Number.isInteger(n) && n >= lo && n <= hi ? n : null; };

export function validateField(f: unknown): FieldDef | string {
  const o = f as Record<string, unknown>, r = (o?.reg ?? {}) as Record<string, unknown>;
  if (!o || typeof o.key !== 'string' || !/^[a-z][A-Za-z0-9_]{0,19}$/.test(o.key)) return 'key ของค่าที่อ่านต้องเป็นตัวอักษรอังกฤษ/ตัวเลข (เริ่มด้วยตัวพิมพ์เล็ก)';
  const addr = int(r.addr, 0, 65535); if (addr == null) return `Register address ของ ${o.key} ต้องเป็น 0–65535`;
  const fc = r.fc === 4 ? 4 : r.fc === 3 || r.fc == null ? 3 : null; if (fc == null) return 'Function code ต้องเป็น 3 หรือ 4';
  const type = ['f32', 'u16', 'i16', 'u32'].includes(String(r.type)) ? (r.type as 'f32' | 'u16' | 'i16' | 'u32') : null; if (!type) return 'ชนิดข้อมูลต้องเป็น f32/u16/i16/u32';
  const scale = r.scale == null || r.scale === '' ? undefined : Number(r.scale); if (scale !== undefined && (!Number.isFinite(scale) || scale === 0 || Math.abs(scale) > 1e9)) return 'scale ไม่ถูกต้อง';
  const dec = int(o.dec ?? 1, 0, 4); if (dec == null) return 'ทศนิยมต้องเป็น 0–4';
  return { key: o.key, label: String(o.label ?? o.key).slice(0, 40), unit: String(o.unit ?? '').slice(0, 12), dec, reg: { addr, fc, type, ...(scale !== undefined ? { scale } : {}), ...(r.wordSwap ? { wordSwap: true } : {}) } };
}

export function upsertDevice(input: unknown): { ok: true; id: string; persisted: boolean } | { ok: false; error: string } {
  const o = input as Record<string, unknown>;
  if (!o || typeof o !== 'object') return { ok: false, error: 'รูปแบบข้อมูลไม่ถูกต้อง' };
  const id = String(o.id ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(id)) return { ok: false, error: 'รหัสอุปกรณ์ต้องเป็น A–Z 0–9 - _ ยาว 2–20 ตัว (เช่น EM-09)' };
  const s = st();
  const name = String(o.name ?? '').trim().slice(0, 60); if (!name) return { ok: false, error: 'ต้องระบุชื่ออุปกรณ์' };
  const hostErr = checkHost(o.host); if (hostErr) return { ok: false, error: hostErr };
  const port = int(o.port ?? 502, 1, 65535); if (port == null) return { ok: false, error: 'พอร์ตต้องเป็น 1–65535' };
  const unit = int(o.unit ?? 1, 0, 247); if (unit == null) return { ok: false, error: 'Unit ID ต้องเป็น 0–247' };
  const host = String(o.host).trim();
  if (isBuiltin(id)) { // แก้ค่าของอุปกรณ์เดิม (ไม่เปลี่ยนรายการ register)
    s.overrides[id] = { ...s.overrides[id], host, port, unit, name };
    return { ok: true, id, persisted: save(FILE, s) };
  }
  const utility = UTILS.includes(o.utility as UtilityId) ? (o.utility as UtilityId) : null; if (!utility) return { ok: false, error: 'ประเภทระบบไม่ถูกต้อง' };
  if (!Array.isArray(o.fields) || o.fields.length < 1 || o.fields.length > 24) return { ok: false, error: 'ต้องมีค่าที่อ่านอย่างน้อย 1 ค่า (ไม่เกิน 24)' };
  const fields: FieldDef[] = []; const keys = new Set<string>();
  for (const f of o.fields) { const v = validateField(f); if (typeof v === 'string') return { ok: false, error: v }; if (keys.has(v.key)) return { ok: false, error: `key ซ้ำ: ${v.key}` }; keys.add(v.key); fields.push(v); }
  const def: DeviceDef = { id, utility, name, host, port, unit, fields };
  const i = s.custom.findIndex((d) => d.id === id);
  if (i >= 0) s.custom[i] = def; else { if (s.custom.length >= 200) return { ok: false, error: 'เพิ่มอุปกรณ์เองได้ไม่เกิน 200 รายการ' }; s.custom.push(def); }
  return { ok: true, id, persisted: save(FILE, s) };
}

/** ลบอุปกรณ์ที่เพิ่มเอง · ถ้าเป็นของเดิมให้ "ปิด/เปิดใช้งาน" หรือ "คืนค่าเดิม" แทน */
export function removeDevice(id: string): { ok: boolean; error?: string; persisted?: boolean } {
  const s = st();
  if (isBuiltin(id)) return { ok: false, error: 'อุปกรณ์เดิมของระบบลบไม่ได้ — ใช้ปิดใช้งานหรือคืนค่าเดิมแทน' };
  const n = s.custom.length; s.custom = s.custom.filter((d) => d.id !== id); delete s.overrides[id];
  if (s.custom.length === n) return { ok: false, error: 'ไม่พบอุปกรณ์' };
  return { ok: true, persisted: save(FILE, s) };
}
export function setDisabled(id: string, disabled: boolean) {
  const s = st(); if (!isBuiltin(id) && !s.custom.some((d) => d.id === id)) return { ok: false, error: 'ไม่พบอุปกรณ์' };
  s.overrides[id] = { ...s.overrides[id], disabled }; if (!disabled && Object.keys(s.overrides[id]).length === 1) delete s.overrides[id];
  return { ok: true, persisted: save(FILE, s) };
}
export function resetOverride(id: string) {
  const s = st(); if (!s.overrides[id]) return { ok: true, persisted: true };
  delete s.overrides[id]; return { ok: true, persisted: save(FILE, s) };
}
