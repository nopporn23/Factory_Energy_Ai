// ป้องกัน API ที่เปลี่ยนค่า/ส่งข้อความ/เสียค่าใช้จ่าย ด้วยรหัสผู้ดูแล (ADMIN_TOKEN บน Railway)
// ถ้าไม่ตั้ง ADMIN_TOKEN → ปิดฟังก์ชันเหล่านี้ทั้งหมด (ปลอดภัยไว้ก่อน)
import { timingSafeEqual } from 'node:crypto';
import { RANK, readSession, sessionsEnabled, type Role } from '@/lib/session';

export function checkAdmin(req: Request): { ok: true } | { ok: false; res: Response } {
  const expected = process.env.ADMIN_TOKEN;
  if (!expected) return { ok: false, res: Response.json({ error: 'ยังไม่ได้ตั้ง ADMIN_TOKEN บนเซิร์ฟเวอร์ — ฟังก์ชันนี้ปิดใช้งาน', code: 'no_admin_token' }, { status: 503 }) };
  const got = req.headers.get('x-admin-token') ?? '';
  const a = Buffer.from(got), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, res: Response.json({ error: 'รหัสผู้ดูแลไม่ถูกต้อง', code: 'bad_token' }, { status: 401 }) };
  return { ok: true };
}

/** จำกัดจำนวนครั้งต่อนาทีต่อ key (in-memory) */
const hits = new Map<string, number[]>();
export function rateLimit(key: string, max: number, windowMs = 60_000): boolean {
  const now = Date.now(); const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= max) { hits.set(key, arr); return false; }
  arr.push(now); hits.set(key, arr); return true;
}
export const clientKey = (req: Request) => (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim();

export const authRequired = () => process.env.AUTH_REQUIRED === 'true';

/** ผู้ใช้ปัจจุบัน: จาก session cookie (ล็อกอิน) หรือรหัสผู้ดูแลใน header (ใช้เป็น admin) */
export function whoami(req: Request): { user: string; role: Role } | null {
  const expected = process.env.ADMIN_TOKEN, got = req.headers.get('x-admin-token');
  if (expected && got) { const a = Buffer.from(got), b = Buffer.from(expected); if (a.length === b.length && timingSafeEqual(a, b)) return { user: 'admin-token', role: 'admin' }; }
  return readSession(req.headers.get('cookie'));
}
/** ต้องล็อกอิน/มีรหัสผู้ดูแล และมีสิทธิ์ ≥ role */
export function requireRole(req: Request, role: Role): { ok: true; by: string } | { ok: false; res: Response } {
  const w = whoami(req);
  if (!w) {
    if (!process.env.ADMIN_TOKEN && !sessionsEnabled()) return { ok: false, res: Response.json({ error: 'ยังไม่ได้ตั้ง ADMIN_TOKEN บนเซิร์ฟเวอร์ — ฟังก์ชันนี้ปิดใช้งาน', code: 'no_admin_token' }, { status: 503 }) };
    return { ok: false, res: Response.json({ error: 'ต้องเข้าสู่ระบบหรือใส่รหัสผู้ดูแล', code: 'unauthorized' }, { status: 401 }) };
  }
  if (RANK[w.role] < RANK[role]) return { ok: false, res: Response.json({ error: 'สิทธิ์ไม่เพียงพอ', code: 'forbidden' }, { status: 403 }) };
  return { ok: true, by: w.user };
}
