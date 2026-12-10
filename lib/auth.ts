// ป้องกัน API ที่เปลี่ยนค่า/ส่งข้อความ/เสียค่าใช้จ่าย ด้วยรหัสผู้ดูแล (ADMIN_TOKEN บน Railway)
// ถ้าไม่ตั้ง ADMIN_TOKEN → ปิดฟังก์ชันเหล่านี้ทั้งหมด (ปลอดภัยไว้ก่อน)
import { timingSafeEqual } from 'node:crypto';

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
