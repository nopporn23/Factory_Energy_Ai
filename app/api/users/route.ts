import { requireRole } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { createUser, deleteUser, listUsers, updateUser } from '@/lib/users';
import type { Role } from '@/lib/session';
export const dynamic = 'force-dynamic';

const body = async (req: Request) => { try { return (await req.json()) as Record<string, unknown>; } catch { return {}; } };
export async function GET(req: Request) { const a = requireRole(req, 'admin'); if (!a.ok) return a.res; return Response.json({ users: listUsers() }); }
export async function POST(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res; const b = await body(req);
  const e = createUser(String(b.username ?? ''), String(b.password ?? ''), (b.role as Role) ?? 'viewer');
  if (e) return Response.json({ error: e }, { status: 400 });
  audit(req, a.by, 'user_create', `${b.username} (${b.role})`); return Response.json({ users: listUsers() });
}
export async function PATCH(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res; const b = await body(req);
  const e = updateUser(String(b.username ?? ''), { role: b.role as Role | undefined, disabled: typeof b.disabled === 'boolean' ? b.disabled : undefined, password: typeof b.password === 'string' && b.password ? b.password : undefined });
  if (e) return Response.json({ error: e }, { status: 400 });
  audit(req, a.by, 'user_update', `${b.username}${b.role ? ` role=${b.role}` : ''}${b.disabled != null ? ` disabled=${b.disabled}` : ''}${b.password ? ' password_changed' : ''}`);
  return Response.json({ users: listUsers() });
}
export async function DELETE(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res; const b = await body(req);
  const e = deleteUser(String(b.username ?? '')); if (e) return Response.json({ error: e }, { status: 400 });
  audit(req, a.by, 'user_delete', String(b.username)); return Response.json({ users: listUsers() });
}
