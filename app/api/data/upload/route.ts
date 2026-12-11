import { clientKey, rateLimit, requireRole } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { clearKind, ingest, KINDS, type Kind } from '@/lib/data/ingest';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const a = requireRole(req, 'operator'); if (!a.ok) return a.res;
  if (!rateLimit(`upload:${clientKey(req)}`, 20)) return Response.json({ error: 'อัปโหลดบ่อยเกินไป' }, { status: 429 });
  let b: { kind?: string; rows?: unknown[]; filename?: string }; try { b = await req.json(); } catch { return Response.json({ error: 'รูปแบบข้อมูลไม่ถูกต้อง หรือไฟล์ใหญ่เกินไป' }, { status: 400 }); }
  if (!KINDS.includes(b.kind as Kind)) return Response.json({ error: 'ชนิดข้อมูลไม่ถูกต้อง' }, { status: 400 });
  try {
    const r = ingest(b.kind as Kind, b.rows ?? [], a.by, b.filename);
    audit(req, a.by, 'upload', `${b.kind}: ${r.accepted}/${(b.rows ?? []).length} แถว ${b.filename ?? ''}`);
    return Response.json(r);
  } catch (e) { return Response.json({ error: (e as Error).message }, { status: 400 }); }
}
export async function DELETE(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res;
  const kind = new URL(req.url).searchParams.get('kind') ?? '';
  if (!(KINDS as readonly string[]).includes(kind) && kind !== 'all') return Response.json({ error: 'ชนิดข้อมูลไม่ถูกต้อง' }, { status: 400 });
  const ok = clearKind(kind as Kind | 'all', a.by); audit(req, a.by, 'clear_data', kind);
  return Response.json({ ok: true, persisted: ok });
}
