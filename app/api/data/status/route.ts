import { getSettings, summary } from '@/lib/data/store';
import { productionIsUploaded } from '@/lib/data/production';
export const dynamic = 'force-dynamic';
export async function GET() { return Response.json({ ...summary(), settings: getSettings(), productionUploaded: productionIsUploaded() }); }
