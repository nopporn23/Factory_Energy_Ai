import { requireRole } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { equipmentStatus, markPmDone, pmLog } from '@/lib/maintenance';
export const dynamic = 'force-dynamic';
export async function GET() { return Response.json({ ...equipmentStatus(), log: pmLog() }); }
export async function POST(req: Request) {
  const a = requireRole(req, 'operator'); if (!a.ok) return a.res;
  let b: { id?: string }; try { b = await req.json(); } catch { return Response.json({ error: 'รูปแบบข้อมูลไม่ถูกต้อง' }, { status: 400 }); }
  const e = markPmDone(String(b.id ?? ''), a.by); if (e) return Response.json({ error: e }, { status: 400 });
  audit(req, a.by, 'pm_done', String(b.id)); return Response.json({ ...equipmentStatus(), log: pmLog() });
}
