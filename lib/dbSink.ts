// เขียนข้อมูลสรุปรายชั่วโมงลง PostgreSQL/TimescaleDB (เมื่อตั้งค่าและเปิด sync) — ทำงานเบื้องหลัง ห้ามกระทบการอ่านค่า
// ตาราง: <schema>.energy_hourly (hour_idx PK = ชั่วโมงเวลาไทยนับจาก epoch) — upsert ซ้ำได้ปลอดภัย
import { Pool } from 'pg';
import { getConfig, envUrl, onReset, pgParams } from '@/lib/dbConfig';

interface H { n: number; l: number; g: number; s: number; m: number }
interface St { pool: Pool | null; ready: boolean; ok: number; fail: number; lastOk: number | null; lastError: string | null; rows: number }
const gl = globalThis as unknown as { __dbsink?: St };
const S: St = (gl.__dbsink ??= { pool: null, ready: false, ok: 0, fail: 0, lastOk: null, lastError: null, rows: 0 });
onReset(() => { const p = S.pool; S.pool = null; S.ready = false; S.lastError = null; void p?.end().catch(() => undefined); });

export const sinkActive = () => { const c = getConfig(); return (!!envUrl() || c.type === 'postgres' || c.type === 'timescale') && c.syncEnabled; };
export const sinkStatus = () => ({ active: sinkActive(), ok: S.ok, fail: S.fail, lastOk: S.lastOk, lastError: S.lastError, rows: S.rows });
const schemaName = () => { const s = getConfig().schema; return /^[a-z_][a-z0-9_]{0,30}$/.test(s) ? s : 'public'; };

async function pool(): Promise<Pool | null> {
  if (S.pool) return S.pool;
  const p = pgParams(); if (!p) return null;
  S.pool = new Pool({ ...p, max: 2, connectionTimeoutMillis: 5000, idleTimeoutMillis: 30000 });
  S.pool.on('error', (e) => { S.lastError = String(e.message).slice(0, 200); });
  return S.pool;
}
async function ensure(p: Pool) {
  if (S.ready) return; const sc = schemaName();
  await p.query(`CREATE SCHEMA IF NOT EXISTS ${sc}`);
  await p.query(`CREATE TABLE IF NOT EXISTS ${sc}.energy_hourly (hour_idx bigint PRIMARY KEY, ts timestamptz NOT NULL, samples int NOT NULL, load_kw double precision, grid_kw double precision, solar_kw double precision, is_mock boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now())`);
  S.ready = true;
}
const TH_MS = 7 * 3600_000, HOUR = 3600_000;

/** เขียนชั่วโมงที่ระบุ (ค่าเฉลี่ย kW) — ไม่ throw */
export async function syncHours(entries: [number, H][]): Promise<{ ok: boolean; written: number; error?: string }> {
  if (!sinkActive() || !entries.length) return { ok: true, written: 0 };
  try {
    const p = await pool(); if (!p) return { ok: false, written: 0, error: 'ยังไม่ได้ตั้งค่า' };
    await ensure(p); const sc = schemaName(); let w = 0;
    for (const [idx, h] of entries) {
      if (!h || h.n <= 0) continue;
      await p.query(`INSERT INTO ${sc}.energy_hourly (hour_idx, ts, samples, load_kw, grid_kw, solar_kw, is_mock) VALUES ($1, to_timestamp($2), $3, $4, $5, $6, $7) ON CONFLICT (hour_idx) DO UPDATE SET samples=EXCLUDED.samples, load_kw=EXCLUDED.load_kw, grid_kw=EXCLUDED.grid_kw, solar_kw=EXCLUDED.solar_kw, is_mock=EXCLUDED.is_mock, updated_at=now()`,
        [idx, (idx * HOUR - TH_MS) / 1000, h.n, h.l / h.n, h.g / h.n, h.s / h.n, h.m / h.n > 0.5]);
      w++;
    }
    S.ok++; S.rows += w; S.lastOk = Date.now(); S.lastError = null;
    return { ok: true, written: w };
  } catch (e) {
    S.fail++; S.lastError = String((e as Error).message ?? e).slice(0, 200);
    return { ok: false, written: 0, error: S.lastError };
  }
}
