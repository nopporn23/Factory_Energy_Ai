// ศูนย์กลางข้อมูล: poll มิเตอร์ (mock หรือ Modbus) แล้วกระจายให้ผู้ชมผ่าน SSE
import { processAlarms } from '@/lib/alarms';
import { recordHourly } from '@/lib/hourly';
import type { MeterReading, Snapshot } from '@/lib/types';
import { customIds, getDevices } from '@/lib/deviceStore';
import { computeAlerts, computeKpi } from '@/lib/kpi';
import { mockReadings } from '@/lib/mock';
import { dispatchAlerts } from '@/lib/notify/dispatch';
import { decode, ModbusTcp, regCount } from '@/lib/modbus/client';

const ds = process.env.DATA_SOURCE ?? 'mock';
// mock = จำลอง · modbus = อ่านมิเตอร์โดยตรง (ต้องอยู่ในเครือข่ายโรงงาน) · push = รับค่าจากตัวส่ง Edge ในโรงงานผ่าน /api/ingest (ใช้กับ Railway)
export const SOURCE: 'mock' | 'modbus' | 'push' = ds === 'modbus' ? 'modbus' : ds === 'push' ? 'push' : 'mock';
const POLL_MS = Number(process.env.POLL_MS ?? (SOURCE === 'mock' ? 1000 : 2000));
const PUSH_STALE_MS = Number(process.env.PUSH_STALE_MS ?? 30_000);

type Listener = (s: Snapshot) => void;
export interface DeviceStat { okCount: number; failCount: number; lastOk: number | null; lastFail: number | null; lastError: string | null; latencyMs: number | null; }
interface Hub { latest: Snapshot | null; listeners: Set<Listener>; timer: NodeJS.Timeout | null; lastGood: Record<string, MeterReading>; busy: boolean; stats: Record<string, DeviceStat>; pushed: { ts: number; readings: MeterReading[] } | null; }
const g = globalThis as unknown as { __hub?: Hub };
const hub: Hub = (g.__hub ??= { latest: null, listeners: new Set(), timer: null, lastGood: {}, busy: false, stats: {}, pushed: null });

const stat = (id: string): DeviceStat => (hub.stats[id] ??= { okCount: 0, failCount: 0, lastOk: null, lastFail: null, lastError: null, latencyMs: null });
function errText(e: unknown): string {
  const m = String((e as Error)?.message ?? e).toLowerCase();
  if (m.includes('timeout') || m.includes('timed out')) return 'Timeout (ไม่ตอบสนอง)';
  if (m.includes('econnrefused')) return 'ปฏิเสธการเชื่อมต่อ (พอร์ต/Gateway ปิด)';
  if (m.includes('ehostunreach') || m.includes('enetunreach') || m.includes('enotfound') || m.includes('eai_again')) return 'ติดต่อ host ไม่ได้ (เครือข่าย/VPN)';
  if (m.includes('exception')) return 'Modbus exception (address/unit ID ไม่ถูกต้อง)';
  return 'ข้อผิดพลาดการสื่อสาร';
}

async function readModbus(): Promise<MeterReading[]> {
  return Promise.all(
    getDevices().map(async (d): Promise<MeterReading> => {
      const c = new ModbusTcp(d.host, d.port, d.unit);
      const t0 = Date.now();
      try {
        await c.connect();
        const v: Record<string, number> = {};
        for (const fl of d.fields) {
          const raw = await c.read(fl.reg.fc ?? 3, fl.reg.addr, regCount(fl.reg.type));
          v[fl.key] = decode(raw, fl.reg.type, fl.reg.wordSwap) * (fl.reg.scale ?? 1);
        }
        const r: MeterReading = { id: d.id, utility: d.utility, name: d.name, online: true, v };
        hub.lastGood[d.id] = r;
        const st = stat(d.id); st.okCount++; st.lastOk = Date.now(); st.latencyMs = Date.now() - t0;
        return r;
      } catch (e) {
        const st = stat(d.id); st.failCount++; st.lastFail = Date.now(); st.lastError = errText(e); st.latencyMs = null;
        const last = hub.lastGood[d.id];
        return { id: d.id, utility: d.utility, name: d.name, online: false, v: last?.v ?? Object.fromEntries(d.fields.map((x) => [x.key, 0])) };
      } finally {
        c.close();
      }
    }),
  );
}

/** รับค่าจากตัวส่ง Edge (เรียกจาก /api/ingest) */
export function acceptPushed(readings: MeterReading[]) {
  hub.pushed = { ts: Date.now(), readings };
  for (const r of readings) { const st = stat(r.id); st.okCount++; st.lastOk = Date.now(); st.latencyMs = null; hub.lastGood[r.id] = r; }
}
function readPushed(): MeterReading[] {
  const fresh = !!hub.pushed && Date.now() - hub.pushed.ts < PUSH_STALE_MS;
  return getDevices().map((d): MeterReading => {
    const got = fresh ? hub.pushed!.readings.find((x) => x.id === d.id) : undefined;
    if (got) return { ...got, online: got.online !== false };
    const st = stat(d.id); if (!fresh) { st.failCount++; st.lastFail = Date.now(); st.lastError = hub.pushed ? 'ไม่ได้รับข้อมูลจาก Edge (ตัวส่งหยุด/เครือข่ายขัดข้อง)' : 'ยังไม่เคยได้รับข้อมูลจาก Edge'; }
    const last = hub.lastGood[d.id];
    return { id: d.id, utility: d.utility, name: d.name, online: false, v: last?.v ?? Object.fromEntries(d.fields.map((x) => [x.key, 0])) };
  });
}

async function tick() {
  if (hub.busy) return;
  hub.busy = true;
  try {
    const meters = SOURCE === 'mock' ? mockReadings() : SOURCE === 'push' ? readPushed() : await readModbus();
    if (SOURCE === 'mock') {
      for (const m of meters) {
        const st = stat(m.id); st.okCount++; st.lastOk = Date.now();
        let h = 0; for (const ch of m.id) h = (h * 31 + ch.charCodeAt(0)) % 997;
        st.latencyMs = 8 + (h % 25) + Math.round(Math.random() * 6);
      }
    }
    { const nm = new Map(getDevices().map((d) => [d.id, d.name])); for (const m of meters) m.name = nm.get(m.id) ?? m.name; } // ชื่อที่ผู้ใช้แก้ไข
    const kpi = computeKpi(meters);
    hub.latest = { ts: Date.now(), source: SOURCE, meters, kpi, alerts: computeAlerts(meters, kpi) };
    hub.listeners.forEach((l) => l(hub.latest!));
    try { processAlarms(hub.latest); recordHourly(hub.latest); } catch { /* ไม่ให้กระทบการอ่านค่า */ }
    void dispatchAlerts(hub.latest.alerts, SOURCE).catch(() => undefined);
  } finally {
    hub.busy = false;
  }
}

function ensureRunning() {
  if (!hub.timer) {
    hub.timer = setInterval(tick, POLL_MS);
    hub.timer.unref?.();
    void tick();
  }
}

export async function getSnapshot(): Promise<Snapshot> {
  ensureRunning();
  if (!hub.latest) await tick();
  return hub.latest!;
}

export function subscribe(l: Listener): () => void {
  ensureRunning();
  hub.listeners.add(l);
  if (hub.latest) l(hub.latest);
  return () => { hub.listeners.delete(l); };
}

export interface DeviceStatus {
  id: string; utility: string; name: string; online: boolean;
  host: string | null; port: number | null; unit: number | null;
  latencyMs: number | null; lastOk: number | null; lastError: string | null;
  okCount: number; failCount: number; successPct: number | null; fields: number;
}

/** สถานะการเชื่อมต่อ Modbus ของอุปกรณ์ทุกตัว (IP ซ่อนไว้ ยกเว้นตั้ง SHOW_DEVICE_IP=true) */
export async function getDeviceStatus() {
  const snap = await getSnapshot();
  const showIp = process.env.SHOW_DEVICE_IP === 'true';
  const defs = getDevices(); const cust = customIds();
  const devices: DeviceStatus[] = snap.meters.map((m) => {
    const d = defs.find((x) => x.id === m.id);
    const st = hub.stats[m.id] ?? { okCount: 0, failCount: 0, lastOk: null, lastFail: null, lastError: null, latencyMs: null };
    const tot = st.okCount + st.failCount;
    return {
      id: m.id, utility: m.utility, name: m.name, online: m.online,
      host: showIp && d ? d.host : null, port: showIp && d ? d.port : null, unit: d?.unit ?? null,
      latencyMs: st.latencyMs, lastOk: st.lastOk, lastError: m.online ? null : st.lastError,
      okCount: st.okCount, failCount: st.failCount, successPct: tot ? (st.okCount / tot) * 100 : null,
      fields: d?.fields.length ?? Object.keys(m.v).length,
    };
  });
  // โหมดจำลอง: อุปกรณ์ที่เพิ่มเองยังไม่ถูกอ่าน → แสดงสถานะ "รอ" (ไม่ปะปนกับค่าจำลอง)
  if (SOURCE === 'mock') for (const d of defs) if (cust.has(d.id)) devices.push({ id: d.id, utility: d.utility, name: d.name, online: false, host: showIp ? d.host : null, port: showIp ? d.port : null, unit: d.unit, latencyMs: null, lastOk: null, lastError: 'โหมดจำลอง — ตั้ง DATA_SOURCE=modbus เพื่ออ่านอุปกรณ์นี้', okCount: 0, failCount: 0, successPct: null, fields: d.fields.length });
  return { ts: Date.now(), source: snap.source, pollMs: POLL_MS, devices };
}
