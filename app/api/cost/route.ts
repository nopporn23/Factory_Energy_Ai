import { costReport } from '@/lib/cost';
export const dynamic = 'force-dynamic';
export async function GET() { return Response.json(costReport()); }
