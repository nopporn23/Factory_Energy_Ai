import { requireRole } from '@/lib/auth';
import { configured, getSettings, saveSettings } from '@/lib/notify/settings';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res;
  return Response.json({ settings: getSettings(), configured: configured() });
}
export async function PUT(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res;
  let body: unknown; try { body = await req.json(); } catch { return Response.json({ error: 'รูปแบบข้อมูลไม่ถูกต้อง' }, { status: 400 }); }
  const r = saveSettings(body);
  return Response.json({ ...r, configured: configured() });
}
