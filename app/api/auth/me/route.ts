import { authRequired, whoami } from '@/lib/auth';
import { sessionsEnabled } from '@/lib/session';
import { listUsers } from '@/lib/users';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  const w = whoami(req);
  return Response.json({ user: w?.user ?? null, role: w?.role ?? null, authRequired: authRequired(), sessionsEnabled: sessionsEnabled(), usersExist: listUsers().length > 0 });
}
