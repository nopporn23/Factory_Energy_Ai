import { clientKey, rateLimit, requireRole } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { sendReportNow } from '@/lib/notify/reportSchedule';
export const dynamic = 'force-dynamic';
export async function POST(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res;
  if (!rateLimit(`rsend:${clientKey(req)}`, 3)) return Response.json({ error: 'ส่งบ่อยเกินไป รอสักครู่' }, { status: 429 });
  const b = (await req.json().catch(() => ({}))) as { month?: string };
  const r = await sendReportNow(typeof b.month === 'string' ? b.month : undefined); audit(req, a.by, 'report_send', r.month);
  return Response.json(r);
}
