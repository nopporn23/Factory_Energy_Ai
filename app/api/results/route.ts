import { resultsReport } from '@/lib/sec';
export const dynamic = 'force-dynamic';
export async function GET() { return Response.json(resultsReport()); }
