import { monthlyReport } from '@/lib/report';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  const m = new URL(req.url).searchParams.get('month') ?? undefined;
  return Response.json(monthlyReport(m));
}
