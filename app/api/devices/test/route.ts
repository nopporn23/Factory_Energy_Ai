// ทดสอบอ่าน Modbus TCP 1 register (อ่านอย่างเดียว ไม่เขียนค่า) — เฉพาะผู้ดูแล, จำกัดอัตรา
import { clientKey, rateLimit, requireRole } from '@/lib/auth';
import { checkHost, validateField } from '@/lib/deviceStore';
import { decode, ModbusTcp, regCount } from '@/lib/modbus/client';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const a = requireRole(req, 'admin'); if (!a.ok) return a.res;
  if (!rateLimit(`devtest:${clientKey(req)}`, 20)) return Response.json({ error: 'ทดสอบถี่เกินไป (สูงสุด 20 ครั้ง/นาที)' }, { status: 429 });
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return Response.json({ error: 'รูปแบบข้อมูลไม่ถูกต้อง' }, { status: 400 });
  const he = checkHost(b.host); if (he) return Response.json({ error: he }, { status: 400 });
  const port = Number(b.port ?? 502), unit = Number(b.unit ?? 1);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return Response.json({ error: 'พอร์ตไม่ถูกต้อง' }, { status: 400 });
  if (!Number.isInteger(unit) || unit < 0 || unit > 247) return Response.json({ error: 'Unit ID ไม่ถูกต้อง' }, { status: 400 });
  const f = validateField({ key: 'test', label: 'test', unit: '', dec: 2, reg: { addr: b.addr ?? 0, fc: b.fc ?? 3, type: b.type ?? 'u16', scale: b.scale, wordSwap: b.wordSwap } });
  if (typeof f === 'string') return Response.json({ error: f }, { status: 400 });
  const c = new ModbusTcp(String(b.host).trim(), port, unit, 2500); const t0 = Date.now();
  try {
    await c.connect();
    const raw = await c.read(f.reg.fc ?? 3, f.reg.addr, regCount(f.reg.type));
    const value = decode(raw, f.reg.type, f.reg.wordSwap) * (f.reg.scale ?? 1);
    return Response.json({ ok: true, ms: Date.now() - t0, value, raw: raw.toString('hex') });
  } catch (e) {
    const m = String((e as Error)?.message ?? e).toLowerCase();
    const why = m.includes('timeout') ? 'Timeout — ไม่ตอบสนอง (ตรวจ IP/เครือข่าย/Firewall)' : m.includes('econnrefused') ? 'ปฏิเสธการเชื่อมต่อ — พอร์ต/Gateway ปิดอยู่' : /ehostunreach|enetunreach|enotfound|eai_again/.test(m) ? 'ติดต่อ host ไม่ได้ — เครือข่าย/VPN/ชื่อโฮสต์ผิด (ถ้ารันบน Railway จะเข้า IP ภายในโรงงานไม่ได้)' : m.includes('exception') ? 'อุปกรณ์ตอบ Modbus exception — address/Unit ID/function code ไม่ถูกต้อง' : 'การสื่อสารผิดพลาด';
    return Response.json({ ok: false, ms: Date.now() - t0, error: why });
  } finally { c.close(); }
}
