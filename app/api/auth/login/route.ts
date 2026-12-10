import { clientKey, rateLimit } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { cookieHeader, makeSession, sessionsEnabled } from '@/lib/session';
import { verifyLogin } from '@/lib/users';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (!sessionsEnabled()) return Response.json({ error: 'ยังไม่ได้ตั้ง ADMIN_TOKEN หรือ SESSION_SECRET บนเซิร์ฟเวอร์' }, { status: 503 });
  if (!rateLimit(`login:${clientKey(req)}`, 8)) return Response.json({ error: 'พยายามบ่อยเกินไป รอสักครู่' }, { status: 429 });
  let b: { username?: string; password?: string }; try { b = await req.json(); } catch { return Response.json({ error: 'รูปแบบข้อมูลไม่ถูกต้อง' }, { status: 400 }); }
  const u = verifyLogin(String(b.username ?? ''), String(b.password ?? ''));
  if (!u) { audit(req, String(b.username ?? '?').slice(0, 32), 'login_failed'); return Response.json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' }, { status: 401 }); }
  audit(req, u.u, 'login');
  return new Response(JSON.stringify({ user: u.u, role: u.role }), { headers: { 'content-type': 'application/json', 'set-cookie': cookieHeader(makeSession(u.u, u.role)) } });
}
