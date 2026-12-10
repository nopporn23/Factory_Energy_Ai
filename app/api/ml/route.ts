import { mlReport } from '@/lib/ml';
export const dynamic = 'force-dynamic';
export async function GET() { return Response.json(mlReport()); }
