// รับค่ามิเตอร์จากตัวส่ง Edge ในโรงงาน (scripts/edge-agent.mjs) — ใช้เมื่อ DATA_SOURCE=push บน Railway
// ป้องกันด้วย INGEST_KEY (header x-ingest-key) · ตรวจรูปแบบ/ช่วงค่าทุกฟิลด์ · จำกัดอัตรา
import { timingSafeEqual } from 'node:crypto';
import { getDevices } from '@/lib/deviceStore';
import { clientKey, rateLimit } from '@/lib/auth';
import { acceptPushed, SOURCE } from '@/lib/source';
import type { MeterReading } from '@/lib/types';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const expected = process.env.INGEST_KEY;
  if (!expected) return Response.json({ error: 'ยังไม่ได้ตั้ง INGEST_KEY บนเซิร์ฟเวอร์ — ปิดใช้งาน' }, { status: 503 });
  if (!rateLimit(`ingest:${clientKey(req)}`, 120)) return Response.json({ error: 'ส่งถี่เกินไป' }, { status: 429 });
  const got = Buffer.from(req.headers.get('x-ingest-key') ?? ''), exp = Buffer.from(expected);
  if (got.length !== exp.length || !timingSafeEqual(got, exp)) return Response.json({ error: 'กุญแจไม่ถูกต้อง' }, { status: 401 });
  if (SOURCE !== 'push') return Response.json({ error: 'เซิร์ฟเวอร์ไม่ได้ตั้ง DATA_SOURCE=push' }, { status: 409 });
  const body = (await req.json().catch(() => null)) as { readings?: { id?: string; online?: boolean; v?: Record<string, unknown> }[] } | null;
  if (!body || !Array.isArray(body.readings) || body.readings.length > getDevices().length) return Response.json({ error: 'รูปแบบข้อมูลไม่ถูกต้อง' }, { status: 400 });
  const out: MeterReading[] = []; let bad = 0;
  for (const r of body.readings) {
    const d = getDevices().find((x) => x.id === r.id); if (!d || typeof r.v !== 'object' || r.v === null) { bad++; continue; }
    const v: Record<string, number> = {};
    for (const f of d.fields) { const x = Number((r.v as Record<string, unknown>)[f.key]); if (Number.isFinite(x) && Math.abs(x) < 1e9) v[f.key] = x; }
    if (Object.keys(v).length === 0) { bad++; continue; }
    out.push({ id: d.id, utility: d.utility, name: d.name, online: r.online !== false, v });
  }
  if (!out.length) return Response.json({ error: 'ไม่มีมิเตอร์ที่ถูกต้อง' }, { status: 400 });
  acceptPushed(out); return Response.json({ ok: true, accepted: out.length, rejected: bad });
}
