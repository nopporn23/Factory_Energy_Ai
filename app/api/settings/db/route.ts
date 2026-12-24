import { audit } from '@/lib/audit';
import { clientKey, rateLimit, requireRole } from '@/lib/auth';
import { DB_TYPES, publicConfig, saveConfig } from '@/lib/dbConfig';
import { sinkStatus } from '@/lib/dbSink';
import { DATA_DIR } from '@/lib/persist';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res;
  return Response.json({ config: publicConfig(), types: DB_TYPES, sink: sinkStatus(), dataDir: DATA_DIR });
}
export async function PUT(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res;
  if (!rateLimit(`dbcfg:${clientKey(req)}`, 20)) return Response.json({ error: 'ทำรายการถี่เกินไป' }, { status: 429 });
  const body = await req.json().catch(() => null);
  const r = saveConfig(body, true);
  if (!r.ok) return Response.json({ error: r.error }, { status: 400 });
  audit(req, a.by, 'db.config', String((body as { type?: string })?.type)); // ไม่บันทึกรหัสผ่านลง audit
  return Response.json({ ...r, config: publicConfig(), sink: sinkStatus() });
}
