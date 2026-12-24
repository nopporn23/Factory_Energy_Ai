// ตั้งค่าการเชื่อมต่อฐานข้อมูล: เก็บใน DATA_DIR/db.config.json · รหัสผ่านเข้ารหัส AES-256-GCM ด้วยกุญแจจาก SESSION_SECRET/ADMIN_TOKEN
// ถ้าตั้ง DATABASE_URL ใน env จะใช้ค่านั้นก่อนเสมอ (แนะนำบน Railway: ไม่เก็บรหัสผ่านในไฟล์)
// ไม่ส่งรหัสผ่านกลับไปที่เบราว์เซอร์เด็ดขาด
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { load, save } from '@/lib/persist';

export type DbType = 'file' | 'postgres' | 'timescale' | 'mysql' | 'mssql';
export const DB_TYPES: { id: DbType; name: string; port: number; writable: boolean; note: string }[] = [
  { id: 'file', name: 'ไฟล์ในเครื่อง (ค่าเริ่มต้น · DATA_DIR)', port: 0, writable: true, note: 'ไม่ต้องตั้งค่า — เก็บเป็นไฟล์ JSON ใน DATA_DIR (บน Railway ต้องผูก Volume)' },
  { id: 'postgres', name: 'PostgreSQL', port: 5432, writable: true, note: 'รองรับเต็มรูปแบบ: ทดสอบ login + สร้างตาราง + เขียนข้อมูลรายชั่วโมง' },
  { id: 'timescale', name: 'TimescaleDB (PostgreSQL)', port: 5432, writable: true, note: 'เชื่อมแบบ PostgreSQL + ตรวจ extension timescaledb (ไม่บังคับ)' },
  { id: 'mysql', name: 'MySQL / MariaDB', port: 3306, writable: false, note: 'บันทึกค่า + ทดสอบพอร์ตเท่านั้น — ตัวเขียนข้อมูลยังไม่รองรับ (เตรียมไว้)' },
  { id: 'mssql', name: 'Microsoft SQL Server', port: 1433, writable: false, note: 'บันทึกค่า + ทดสอบพอร์ตเท่านั้น — ตัวเขียนข้อมูลยังไม่รองรับ (เตรียมไว้)' },
];
export interface DbConfig { type: DbType; host: string; port: number; database: string; user: string; ssl: boolean; schema: string; syncEnabled: boolean; passwordEnc?: string }
const FILE = 'db.config.json';
const def = (): DbConfig => ({ type: 'file', host: '', port: 5432, database: '', user: '', ssl: false, schema: 'public', syncEnabled: true });

const key = () => { const s = process.env.SESSION_SECRET || process.env.ADMIN_TOKEN; return s ? scryptSync(s, 'factory-energy-db', 32) : null; };
export const canStoreSecret = () => !!key();
function enc(pw: string): string { const k = key()!; const iv = randomBytes(12); const c = createCipheriv('aes-256-gcm', k, iv); const b = Buffer.concat([c.update(pw, 'utf8'), c.final()]); return [iv, c.getAuthTag(), b].map((x) => x.toString('base64')).join('.'); }
function dec(s: string): string | null { try { const k = key(); if (!k) return null; const [iv, tag, b] = s.split('.').map((x) => Buffer.from(x, 'base64')); const d = createDecipheriv('aes-256-gcm', k, iv); d.setAuthTag(tag); return Buffer.concat([d.update(b), d.final()]).toString('utf8'); } catch { return null; } }

export const envUrl = () => process.env.DATABASE_URL?.trim() || null;
export const getConfig = (): DbConfig => ({ ...def(), ...(load<DbConfig>(FILE, def) ?? {}) });

/** ค่าที่ UI เห็นได้ (ไม่มีรหัสผ่าน) */
export function publicConfig() {
  const c = getConfig(); const { passwordEnc, ...rest } = c;
  return { ...rest, hasPassword: !!passwordEnc, envManaged: !!envUrl(), canStoreSecret: canStoreSecret() };
}

const HOST_RE = /^[A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$/;
export function saveConfig(input: unknown, keepPassword: boolean): { ok: true; persisted: boolean } | { ok: false; error: string } {
  const o = input as Record<string, unknown>; if (!o || typeof o !== 'object') return { ok: false, error: 'รูปแบบข้อมูลไม่ถูกต้อง' };
  const type = DB_TYPES.find((t) => t.id === o.type)?.id; if (!type) return { ok: false, error: 'ชนิดฐานข้อมูลไม่ถูกต้อง' };
  const prev = getConfig();
  const next: DbConfig = { ...def(), type, syncEnabled: o.syncEnabled !== false };
  if (type !== 'file') {
    const host = String(o.host ?? '').trim(); if (!HOST_RE.test(host)) return { ok: false, error: 'Host/IP ไม่ถูกต้อง' };
    if (/^169\.254\./.test(host)) return { ok: false, error: 'ไม่อนุญาตที่อยู่ link-local (169.254.x.x)' };
    const port = Number(o.port); if (!Number.isInteger(port) || port < 1 || port > 65535) return { ok: false, error: 'พอร์ตไม่ถูกต้อง' };
    const database = String(o.database ?? '').trim(); if (!/^[A-Za-z0-9_.-]{1,63}$/.test(database)) return { ok: false, error: 'ชื่อฐานข้อมูลไม่ถูกต้อง (A-Z a-z 0-9 _ . -)' };
    const user = String(o.user ?? '').trim(); if (!/^[A-Za-z0-9_.@-]{1,63}$/.test(user)) return { ok: false, error: 'ชื่อผู้ใช้ไม่ถูกต้อง' };
    const schema = String(o.schema ?? 'public').trim(); if (!/^[a-z_][a-z0-9_]{0,30}$/.test(schema)) return { ok: false, error: 'ชื่อ schema ต้องเป็นตัวพิมพ์เล็ก a-z 0-9 _ (เริ่มด้วยตัวอักษร)' };
    Object.assign(next, { host, port, database, user, schema, ssl: !!o.ssl });
    const pw = typeof o.password === 'string' ? o.password : '';
    if (pw) { if (!canStoreSecret()) return { ok: false, error: 'ต้องตั้ง ADMIN_TOKEN หรือ SESSION_SECRET บนเซิร์ฟเวอร์ก่อน จึงจะเก็บรหัสผ่านฐานข้อมูลแบบเข้ารหัสได้ (หรือใช้ DATABASE_URL ใน env แทน)' }; next.passwordEnc = enc(pw); }
    else if (keepPassword && prev.passwordEnc) next.passwordEnc = prev.passwordEnc;
  }
  const persisted = save(FILE, next);
  resetPool();
  return { ok: true, persisted };
}

export interface PgParams { connectionString?: string; host?: string; port?: number; database?: string; user?: string; password?: string; ssl?: boolean | { rejectUnauthorized: boolean } }
/** พารามิเตอร์เชื่อมต่อจริง (env DATABASE_URL มาก่อน) — ใช้ในเซิร์ฟเวอร์เท่านั้น */
export function pgParams(c = getConfig(), overridePw?: string): PgParams | null {
  const url = envUrl(); const ssl = c.ssl ? { rejectUnauthorized: false } : false;
  if (url) return { connectionString: url, ssl: /sslmode=require/.test(url) ? { rejectUnauthorized: false } : undefined };
  if (c.type !== 'postgres' && c.type !== 'timescale') return null;
  const password = overridePw ?? (c.passwordEnc ? dec(c.passwordEnc) ?? undefined : undefined);
  return { host: c.host, port: c.port, database: c.database, user: c.user, password, ssl };
}

let resetHook: (() => void) | null = null;
export const onReset = (f: () => void) => { resetHook = f; };
function resetPool() { try { resetHook?.(); } catch { /* ignore */ } }
