// จัดการรายการอุปกรณ์ (เพิ่ม/แก้ IP-พอร์ต-Unit/ปิด-เปิด/ลบ) — เฉพาะผู้ดูแล
import { audit } from '@/lib/audit';
import { clientKey, rateLimit, requireRole } from '@/lib/auth';
import { getCustom, listManage, removeDevice, resetOverride, setDisabled, upsertDevice } from '@/lib/deviceStore';
import { SOURCE } from '@/lib/source';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res;
  return Response.json({ source: SOURCE, devices: listManage(), custom: getCustom() });
}
export async function POST(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res;
  if (!rateLimit(`devmgr:${clientKey(req)}`, 60)) return Response.json({ error: 'ทำรายการถี่เกินไป' }, { status: 429 });
  const body = await req.json().catch(() => null);
  const r = upsertDevice(body);
  if (!r.ok) return Response.json({ error: r.error }, { status: 400 });
  audit(req, a.by, 'device.upsert', r.id);
  return Response.json(r);
}
export async function PATCH(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res;
  const b = (await req.json().catch(() => null)) as { id?: string; action?: string } | null;
  if (!b?.id || !['disable', 'enable', 'reset'].includes(String(b.action))) return Response.json({ error: 'คำสั่งไม่ถูกต้อง' }, { status: 400 });
  const r = b.action === 'reset' ? resetOverride(b.id) : setDisabled(b.id, b.action === 'disable');
  if (!r.ok) return Response.json(r, { status: 404 });
  audit(req, a.by, `device.${b.action}`, b.id);
  return Response.json(r);
}
export async function DELETE(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res;
  const id = new URL(req.url).searchParams.get('id') ?? '';
  const r = removeDevice(id);
  if (!r.ok) return Response.json(r, { status: 400 });
  audit(req, a.by, 'device.delete', id);
  return Response.json(r);
}
