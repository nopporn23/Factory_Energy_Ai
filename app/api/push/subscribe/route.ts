import { clientKey, rateLimit, requireRole } from '@/lib/auth';
import { addSub, pushConfigured, removeSub } from '@/lib/push';
export const dynamic = 'force-dynamic';
export async function POST(req: Request) {
  if (!pushConfigured()) return Response.json({ error: 'ยังไม่ได้ตั้ง VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT บนเซิร์ฟเวอร์' }, { status: 503 });
  if (!rateLimit(`push:${clientKey(req)}`, 10)) return Response.json({ error: 'บ่อยเกินไป' }, { status: 429 });
  const a = requireRole(req, 'viewer'); // ต้องเข้าสู่ระบบ/มีรหัส ถ้าเปิด AUTH; ถ้าไม่ได้เปิด AUTH_REQUIRED ใครก็ลงทะเบียนอุปกรณ์รับแจ้งเตือนได้
  if (!a.ok && process.env.AUTH_REQUIRED === 'true') return a.res;
  const e = addSub(await req.json().catch(() => null)); return e ? Response.json({ error: e }, { status: 400 }) : Response.json({ ok: true });
}
export async function DELETE(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { endpoint?: string }; if (b.endpoint) removeSub(b.endpoint); return Response.json({ ok: true });
}
