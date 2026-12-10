// Session cookie แบบลงลายมือชื่อ HMAC (ไม่มีข้อมูลลับใน cookie) — ใช้ SESSION_SECRET หรือ ADMIN_TOKEN เป็นกุญแจ
import { createHmac, timingSafeEqual } from 'node:crypto';

export type Role = 'viewer' | 'operator' | 'admin';
export const RANK: Record<Role, number> = { viewer: 1, operator: 2, admin: 3 };
export const COOKIE = 'fe_session';
const TTL_S = 12 * 3600;
const secret = () => process.env.SESSION_SECRET || process.env.ADMIN_TOKEN || '';
export const sessionsEnabled = () => !!secret();
const b64 = (s: string) => Buffer.from(s).toString('base64url');
const sign = (p: string) => createHmac('sha256', secret()).update(p).digest('base64url');

export function makeSession(user: string, role: Role): string {
  const p = b64(JSON.stringify({ u: user, r: role, exp: Math.floor(Date.now() / 1000) + TTL_S }));
  return `${p}.${sign(p)}`;
}
export function readSession(cookieHeader: string | null): { user: string; role: Role } | null {
  if (!secret() || !cookieHeader) return null;
  const m = cookieHeader.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`)); if (!m) return null;
  const [p, sig] = decodeURIComponent(m.slice(COOKIE.length + 1)).split('.'); if (!p || !sig) return null;
  const a = Buffer.from(sig), b = Buffer.from(sign(p)); if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const j = JSON.parse(Buffer.from(p, 'base64url').toString()) as { u: string; r: Role; exp: number };
    if (!j.exp || j.exp < Date.now() / 1000 || !(j.r in RANK)) return null;
    return { user: String(j.u), role: j.r };
  } catch { return null; }
}
export const cookieHeader = (value: string, maxAge = TTL_S) => `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
