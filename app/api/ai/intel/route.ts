import { aiIntel, type Targets } from '@/lib/aiIntel';
export const dynamic = 'force-dynamic';

const KEYS: (keyof Targets)[] = ['boilerEff', 'airSpec', 'waterLoss', 'peakKw', 'pf', 'o2Max', 'stackMax'];

/** GET /api/ai/intel?boilerEff=..&airSpec=..&... — พารามิเตอร์เป็น "เป้าหมายสมมติ" ที่ผู้ใช้กำหนด (ไม่บังคับ) */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams; const t: Targets = {};
  for (const k of KEYS) { const raw = sp.get(k); if (raw != null && raw.trim() !== '') { const v = Number(raw); if (Number.isFinite(v)) t[k] = v; } }
  try { return Response.json(await aiIntel(Date.now(), t), { headers: { 'cache-control': 'no-store' } }); }
  catch (e) { return Response.json({ error: 'คำนวณไม่สำเร็จ', detail: String((e as Error).message) }, { status: 500 }); }
}
