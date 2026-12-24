// ทดสอบการเชื่อมต่อฐานข้อมูล (ไม่บันทึกค่า) — เฉพาะผู้ดูแล, จำกัดอัตรา
import net from 'node:net';
import { Client } from 'pg';
import { clientKey, rateLimit, requireRole } from '@/lib/auth';
import { getConfig, pgParams, type DbConfig } from '@/lib/dbConfig';
export const dynamic = 'force-dynamic';

const tcp = (host: string, port: number) => new Promise<number>((res, rej) => {
  const t0 = Date.now(); const s = net.connect({ host, port }); s.setTimeout(4000);
  s.once('connect', () => { s.destroy(); res(Date.now() - t0); }); s.once('timeout', () => { s.destroy(); rej(new Error('timeout')); }); s.once('error', rej);
});
const why = (e: unknown) => {
  const m = String((e as Error)?.message ?? e); const c = (e as { code?: string })?.code ?? '';
  if (/timeout|ETIMEDOUT/i.test(m)) return 'Timeout — ติดต่อไม่ได้ (ตรวจ Host/พอร์ต/Firewall; ถ้ารันบน Railway จะเข้า DB ภายในโรงงานไม่ได้)';
  if (c === 'ECONNREFUSED') return 'ปฏิเสธการเชื่อมต่อ — พอร์ตปิด/บริการไม่ทำงาน';
  if (c === 'ENOTFOUND' || c === 'EAI_AGAIN') return 'หา Host ไม่เจอ (ชื่อผิด/DNS)';
  if (c === '28P01' || /password authentication/i.test(m)) return 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';
  if (c === '3D000' || /does not exist/i.test(m)) return `ไม่พบฐานข้อมูล/ผู้ใช้: ${m.slice(0, 120)}`;
  if (/SSL|ssl/.test(m)) return 'ปัญหา SSL — ลองเปิด/ปิดตัวเลือก SSL ให้ตรงกับเซิร์ฟเวอร์';
  return `เชื่อมต่อไม่สำเร็จ: ${m.slice(0, 140)}`;
};

export async function POST(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res;
  if (!rateLimit(`dbtest:${clientKey(req)}`, 10)) return Response.json({ error: 'ทดสอบถี่เกินไป (สูงสุด 10 ครั้ง/นาที)' }, { status: 429 });
  const b = (await req.json().catch(() => null)) as (Partial<DbConfig> & { password?: string }) | null; if (!b) return Response.json({ error: 'รูปแบบข้อมูลไม่ถูกต้อง' }, { status: 400 });
  const saved = getConfig();
  const host = String(b.host ?? '').trim(), port = Number(b.port);
  if (!/^[A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$/.test(host) || /^169\.254\./.test(host)) return Response.json({ error: 'Host/IP ไม่ถูกต้อง' }, { status: 400 });
  if (!Number.isInteger(port) || port < 1 || port > 65535) return Response.json({ error: 'พอร์ตไม่ถูกต้อง' }, { status: 400 });
  const type = b.type;
  try {
    if (type === 'postgres' || type === 'timescale') {
      const cfg = { ...saved, ...b, type } as DbConfig;
      const p = pgParams(cfg, b.password ? b.password : undefined); if (!p) return Response.json({ ok: false, error: 'ตั้งค่าไม่ครบ' });
      if (!b.password && !saved.passwordEnc) p.password = undefined;
      const c = new Client({ ...p, host, port, database: String(b.database ?? ''), user: String(b.user ?? ''), ssl: b.ssl ? { rejectUnauthorized: false } : false, connectionTimeoutMillis: 5000, statement_timeout: 5000 });
      const t0 = Date.now(); await c.connect();
      try {
        const v = await c.query('select version() as v'); let ts = '';
        if (type === 'timescale') { const e = await c.query("select extversion from pg_extension where extname='timescaledb'"); ts = e.rows[0] ? ` · TimescaleDB ${e.rows[0].extversion}` : ' · ⚠ ไม่พบ extension timescaledb (ยังใช้เป็น PostgreSQL ปกติได้)'; }
        const can = await c.query("select has_database_privilege(current_user, current_database(), 'CREATE') as c");
        return Response.json({ ok: true, ms: Date.now() - t0, detail: `เชื่อมต่อและ login สำเร็จ · ${String(v.rows[0].v).split(',')[0]}${ts}${can.rows[0].c ? '' : ' · ⚠ ผู้ใช้นี้ไม่มีสิทธิ์สร้างตาราง'}` });
      } finally { await c.end().catch(() => undefined); }
    }
    if (type === 'mysql' || type === 'mssql') {
      const ms = await tcp(host, port);
      return Response.json({ ok: true, ms, detail: `พอร์ตเปิดและตอบสนอง (${ms} ms) — ตรวจได้เฉพาะการเชื่อมต่อเครือข่าย ยังไม่ได้ทดสอบ login และยังไม่มีตัวเขียนข้อมูลสำหรับชนิดนี้` });
    }
    return Response.json({ error: 'ชนิดฐานข้อมูลไม่ถูกต้อง' }, { status: 400 });
  } catch (e) { return Response.json({ ok: false, error: why(e) }); }
}
