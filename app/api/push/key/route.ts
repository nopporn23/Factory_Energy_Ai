import { publicKey, subCount } from '@/lib/push';
export const dynamic = 'force-dynamic';
export async function GET() { return Response.json({ key: publicKey(), count: subCount() }); }
