import { checkAdmin, clientKey, rateLimit } from '@/lib/auth';
import { answer, chatLlmInfo, type Msg } from '@/lib/chat';
export const dynamic = 'force-dynamic';
export const maxDuration = 150;

export async function GET(req: Request) {
  const a = checkAdmin(req); if (!a.ok) return a.res;
  return Response.json({ llm: chatLlmInfo().enabled, ...chatLlmInfo() });
}
export async function POST(req: Request) {
  const a = checkAdmin(req); if (!a.ok) return a.res;
  if (!rateLimit(`chat:${clientKey(req)}`, 10)) return Response.json({ error: 'ถามบ่อยเกินไป รอสักครู่' }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { messages?: Msg[] } | null;
  const msgs = (body?.messages ?? []).filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-10).map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return Response.json({ error: 'ไม่พบคำถาม' }, { status: 400 });
  return Response.json(await answer(msgs));
}
