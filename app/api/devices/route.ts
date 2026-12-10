import { getDeviceStatus } from '@/lib/source';
export const dynamic = 'force-dynamic';
export async function GET() { return Response.json(await getDeviceStatus()); }
