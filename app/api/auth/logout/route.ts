import { whoami } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { cookieHeader } from '@/lib/session';
export async function POST(req: Request) {
  const w = whoami(req); if (w) audit(req, w.user, 'logout');
  return new Response(JSON.stringify({ ok: true }), { headers: { 'content-type': 'application/json', 'set-cookie': cookieHeader('', 0) } });
}
