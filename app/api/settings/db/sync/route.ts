// ส่งข้อมูลรายชั่วโมงที่เก็บไว้ทั้งหมดขึ้นฐานข้อมูล (backfill) — เฉพาะผู้ดูแล, upsert ซ้ำได้ปลอดภัย
import { audit } from '@/lib/audit';
import { clientKey, rateLimit, requireRole } from '@/lib/auth';
import { sinkActive, sinkStatus, syncHours } from '@/lib/dbSink';
import { allHours } from '@/lib/hourly';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res;
  if (!rateLimit(`dbsync:${clientKey(req)}`, 5)) return Response.json({ error: 'ทำรายการถี่เกินไป' }, { status: 429 });
  if (!sinkActive()) return Response.json({ error: 'ยังไม่ได้เลือก PostgreSQL/TimescaleDB หรือปิด sync อยู่' }, { status: 400 });
  const all = allHours().filter(([, h]) => h.n > 0); let written = 0, error: string | undefined;
  for (let i = 0; i < all.length; i += 200) { const r = await syncHours(all.slice(i, i + 200)); if (!r.ok) { error = r.error; break; } written += r.written; }
  audit(req, a.by, 'db.backfill', `${written}/${all.length}`);
  return Response.json({ ok: !error, written, total: all.length, error, sink: sinkStatus() });
}
