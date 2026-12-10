import { secReport } from '@/lib/sec';
export const dynamic = 'force-dynamic';
export async function GET() { return Response.json(secReport()); }
