import { requireRole } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { saveSettings } from '@/lib/data/ingest';
import { getSettings } from '@/lib/data/store';
export const dynamic = 'force-dynamic';
export async function GET() { return Response.json(getSettings()); }
export async function PUT(req: Request) {
  const a = requireRole(req, 'operator'); if (!a.ok) return a.res;
  try { const s = saveSettings(await req.json()); audit(req, a.by, 'settings', JSON.stringify(s)); return Response.json(s); }
  catch (e) { return Response.json({ error: (e as Error).message }, { status: 400 }); }
}
