// ตารางการต่ออุปกรณ์: ชื่อ/ระบบ/Unit/พอร์ต/register (address, FC, ชนิด, scale) — IP แสดงเฉพาะผู้ดูแล (หรือเมื่อ SHOW_DEVICE_IP=true)
import { whoami } from '@/lib/auth';
import { customIds, getDevices } from '@/lib/deviceStore';
import { RANK } from '@/lib/session';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const w = whoami(req); const showIp = process.env.SHOW_DEVICE_IP === 'true' || (!!w && RANK[w.role] >= RANK.admin);
  const cust = customIds();
  return Response.json({
    showIp,
    devices: getDevices().map((d) => ({
      id: d.id, utility: d.utility, name: d.name, unit: d.unit, custom: cust.has(d.id),
      host: showIp ? d.host : null, port: showIp ? d.port : null,
      fields: d.fields.map((f) => ({ key: f.key, label: f.label, unit: f.unit, addr: f.reg.addr, fc: f.reg.fc ?? 3, type: f.reg.type, scale: f.reg.scale ?? 1, wordSwap: !!f.reg.wordSwap })),
    })),
  });
}
