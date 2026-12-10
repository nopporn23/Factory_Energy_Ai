import { requireRole } from '@/lib/auth';
import { recentAudit } from '@/lib/audit';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) { const a = requireRole(req, 'admin'); if (!a.ok) return a.res; return Response.json({ entries: recentAudit(300) }); }
