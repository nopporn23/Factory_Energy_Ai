import { getSnapshot } from '@/lib/source';
import { computeInsights } from '@/lib/insights';
import { narrate } from '@/lib/ai';
import { HISTORY_SOURCE } from '@/lib/history';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const u = new URL(req.url).searchParams.get('utility');
  const snap = await getSnapshot();
  let list = computeInsights(snap);
  if (u) list = list.filter((x) => x.utility === u);
  if (u) list = await Promise.all(list.map(async (i) => { const n = await narrate(i); return n ? { ...i, narrative: n, source: 'llm' as const } : i; }));
  return Response.json({ historySource: HISTORY_SOURCE, insights: list });
}
