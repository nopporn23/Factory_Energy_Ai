// เมื่อตั้ง AUTH_REQUIRED=true ทุกหน้า/ทุก API ต้องเข้าสู่ระบบ (ยกเว้นหน้า login, health, ingest ซึ่งมีกุญแจของตัวเอง)
// ตรวจลายเซ็น session cookie ด้วย Web Crypto (HMAC-SHA256) — สิทธิ์ละเอียด (viewer/operator/admin) ตรวจในแต่ละ API
import { NextResponse, type NextRequest } from 'next/server';

const OPEN = ['/login', '/api/auth/', '/api/health', '/api/ingest', '/manifest.webmanifest', '/sw.js', '/icons/', '/favicon'];
const b64u = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function valid(cookie: string | undefined): Promise<boolean> {
  const secret = process.env.SESSION_SECRET || process.env.ADMIN_TOKEN; if (!secret || !cookie) return false;
  const [p, sig] = decodeURIComponent(cookie).split('.'); if (!p || !sig) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expect = b64u(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(p)));
  if (expect.length !== sig.length) return false;
  let diff = 0; for (let i = 0; i < sig.length; i++) diff |= expect.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return false;
  try { const j = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/'))) as { exp: number }; return j.exp > Date.now() / 1000; } catch { return false; }
}

export async function middleware(req: NextRequest) {
  if (process.env.AUTH_REQUIRED !== 'true') return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (OPEN.some((o) => pathname === o || pathname.startsWith(o))) return NextResponse.next();
  if (req.headers.get('x-admin-token')) return NextResponse.next(); // API ตรวจรหัสเอง
  if (await valid(req.cookies.get('fe_session')?.value)) return NextResponse.next();
  if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'ต้องเข้าสู่ระบบ', code: 'unauthorized' }, { status: 401 });
  const url = req.nextUrl.clone(); url.pathname = '/login'; url.search = `?next=${encodeURIComponent(pathname)}`;
  return NextResponse.redirect(url);
}
export const config = { matcher: ['/((?!_next/static|_next/image).*)'] };
