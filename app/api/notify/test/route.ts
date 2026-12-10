import { clientKey, rateLimit, requireRole } from '@/lib/auth';
import { sendOne } from '@/lib/notify/send';
import { configured, type Channel } from '@/lib/notify/settings';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res;
  if (!rateLimit(`ntest:${clientKey(req)}`, 6)) return Response.json({ error: 'ส่งทดสอบบ่อยเกินไป รอสักครู่' }, { status: 429 });
  const { channel } = (await req.json().catch(() => ({}))) as { channel?: Channel };
  if (channel !== 'line' && channel !== 'telegram' && channel !== 'email') return Response.json({ error: 'channel ไม่ถูกต้อง' }, { status: 400 });
  if (!configured()[channel]) return Response.json({ ok: false, detail: 'ยังไม่ได้ตั้งค่า token/SMTP ใน env ของเซิร์ฟเวอร์' });
  const r = await sendOne(channel, 'ทดสอบแจ้งเตือน Factory Energy', '✅ ทดสอบการแจ้งเตือนจากระบบ Factory Energy — หากเห็นข้อความนี้ แสดงว่าตั้งค่าสำเร็จ');
  return Response.json(r);
}
