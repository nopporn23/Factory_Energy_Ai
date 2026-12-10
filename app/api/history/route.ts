import { DEFS, CMP_LABEL, HISTORY_SOURCE, aggregate, series, type Gran } from '@/lib/history';
import { explainSeries } from '@/lib/insights';
import { UTILITIES } from '@/lib/utilities';
import type { UtilityId } from '@/lib/types';

export const dynamic = 'force-dynamic';
const COUNT: Record<Gran, number> = { day: 30, month: 12, year: 3 };

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const u = q.get('utility') as UtilityId, g = (q.get('g') ?? 'day') as Gran;
  if (!UTILITIES.some((x) => x.id === u) || !(g in COUNT)) return Response.json({ error: 'bad params' }, { status: 400 });
  const def = DEFS[u]; const pts = series(u, g, COUNT[g]);
  const total = pts.reduce((a, b) => a + b.p, 0);
  const rec = aggregate(u, pts[0].from, pts[pts.length - 1].to);
  const max = pts.reduce((a, b) => (b.p > a.p ? b : a));
  return Response.json({
    utility: u, g, source: HISTORY_SOURCE, primary: def.primary, secondary: def.secondary, cmpLabel: CMP_LABEL[g],
    points: pts.map(({ key, label, days, p, s, change }) => ({ key, label, days, p, s, change })),
    stats: { total, avg: total / pts.length, secondary: def.s(rec), max: { label: max.label, p: max.p } },
    explain: explainSeries(u, g, pts),
  });
}
