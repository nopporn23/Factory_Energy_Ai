import { requireRole, rateLimit, clientKey } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { ackAlarm, getAlarms } from '@/lib/alarms';
import { getSnapshot } from '@/lib/source';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  await getSnapshot().catch(() => undefined); // ให้แน่ใจว่า poller (ซึ่งเรียก processAlarms) ทำงานอยู่แม้ไม่มีผู้เปิดหน้า stream
  const v = getAlarms();
  const summary = new URL(req.url).searchParams.get('summary') === '1';
  return Response.json(summary ? { ts: v.ts, counts: v.counts } : v, { headers: { 'cache-control': 'no-store' } });
}

export async function POST(req: Request) {
  const a = requireRole(req, 'operator'); if (!a.ok) return a.res;
  if (!rateLimit(`alarm-ack:${clientKey(req)}`, 30)) return Response.json({ error: 'ส่งคำขอถี่เกินไป โปรดรอสักครู่', code: 'rate_limited' }, { status: 429 });
  let b: { id?: unknown; all?: unknown };
  try { b = await req.json(); } catch { return Response.json({ error: 'รูปแบบข้อมูลไม่ถูกต้อง' }, { status: 400 }); }
  const all = b.all === true;
  if (!all && (typeof b.id !== 'string' || !b.id)) return Response.json({ error: 'ต้องระบุ id หรือ all:true' }, { status: 400 });
  const n = ackAlarm(all ? 'all' : String(b.id), a.by);
  audit(req, a.by, 'alarm_ack', all ? `all (${n})` : `${String(b.id)} (${n})`);
  return Response.json({ acked: n, ...getAlarms() });
}
