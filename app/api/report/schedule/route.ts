import { requireRole } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { getSchedule, setSchedule } from '@/lib/notify/reportSchedule';
export const dynamic = 'force-dynamic';
export async function GET() { return Response.json(getSchedule()); }
export async function PUT(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res;
  const s = setSchedule(await req.json().catch(() => ({}))); audit(req, a.by, 'report_schedule', JSON.stringify(s)); return Response.json(s);
}
