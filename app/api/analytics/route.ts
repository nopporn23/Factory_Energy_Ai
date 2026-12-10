import { analyticsReport } from '@/lib/analytics';
import { getSnapshot } from '@/lib/source';
export const dynamic = 'force-dynamic';
export async function GET() {
  const snap = await getSnapshot().catch(() => null);
  return Response.json(analyticsReport(Date.now(), snap), { headers: { 'Cache-Control': 'no-store' } });
}
