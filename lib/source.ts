// ศูนย์กลางข้อมูล: poll มิเตอร์ (mock หรือ Modbus) แล้วกระจายให้ผู้ชมผ่าน SSE
import type { MeterReading, Snapshot } from '@/lib/types';
import { DEVICES } from '@/config/devices';
import { computeAlerts, computeKpi } from '@/lib/kpi';
import { mockReadings } from '@/lib/mock';
import { decode, ModbusTcp, regCount } from '@/lib/modbus/client';

const SOURCE = (process.env.DATA_SOURCE ?? 'mock') === 'modbus' ? 'modbus' : 'mock';
const POLL_MS = Number(process.env.POLL_MS ?? (SOURCE === 'mock' ? 1000 : 2000));

type Listener = (s: Snapshot) => void;
interface Hub { latest: Snapshot | null; listeners: Set<Listener>; timer: NodeJS.Timeout | null; lastGood: Record<string, MeterReading>; busy: boolean; }
const g = globalThis as unknown as { __hub?: Hub };
const hub: Hub = (g.__hub ??= { latest: null, listeners: new Set(), timer: null, lastGood: {}, busy: false });

async function readModbus(): Promise<MeterReading[]> {
  return Promise.all(
    DEVICES.map(async (d): Promise<MeterReading> => {
      const c = new ModbusTcp(d.host, d.port, d.unit);
      try {
        await c.connect();
        const v: Record<string, number> = {};
        for (const fl of d.fields) {
          const raw = await c.read(fl.reg.fc ?? 3, fl.reg.addr, regCount(fl.reg.type));
          v[fl.key] = decode(raw, fl.reg.type, fl.reg.wordSwap) * (fl.reg.scale ?? 1);
        }
        const r: MeterReading = { id: d.id, utility: d.utility, name: d.name, online: true, v };
        hub.lastGood[d.id] = r;
        return r;
      } catch {
        const last = hub.lastGood[d.id];
        return { id: d.id, utility: d.utility, name: d.name, online: false, v: last?.v ?? Object.fromEntries(d.fields.map((x) => [x.key, 0])) };
      } finally {
        c.close();
      }
    }),
  );
}

async function tick() {
  if (hub.busy) return;
  hub.busy = true;
  try {
    const meters = SOURCE === 'mock' ? mockReadings() : await readModbus();
    const kpi = computeKpi(meters);
    hub.latest = { ts: Date.now(), source: SOURCE, meters, kpi, alerts: computeAlerts(meters, kpi) };
    hub.listeners.forEach((l) => l(hub.latest!));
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
