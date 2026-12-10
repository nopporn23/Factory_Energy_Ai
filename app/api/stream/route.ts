import { subscribe } from '@/lib/source';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request) {
  const enc = new TextEncoder();
  let unsub = () => {};
  let ping: NodeJS.Timeout;
  const stream = new ReadableStream({
    start(ctrl) {
      const send = (s: unknown) => {
        try { ctrl.enqueue(enc.encode(`data: ${JSON.stringify(s)}\n\n`)); } catch { /* closed */ }
      };
      unsub = subscribe(send);
      ping = setInterval(() => { try { ctrl.enqueue(enc.encode(': ping\n\n')); } catch { /* closed */ } }, 15000);
      req.signal.addEventListener('abort', () => { unsub(); clearInterval(ping); try { ctrl.close(); } catch { /* */ } });
    },
    cancel() { unsub(); clearInterval(ping); },
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' },
  });
}
