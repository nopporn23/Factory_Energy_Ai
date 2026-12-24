'use client';
import { useEffect, useState } from 'react';
import { UTILITIES } from '@/lib/utilities';
import DeviceManager from '@/components/devices/DeviceManager';

interface Dev { id: string; utility: string; name: string; online: boolean; host: string | null; port: number | null; unit: number | null; latencyMs: number | null; lastOk: number | null; lastError: string | null; okCount: number; failCount: number; successPct: number | null; fields: number }
interface Res { ts: number; source: 'mock' | 'modbus' | 'push'; pollMs: number; devices: Dev[] }

const ago = (t: number | null, now: number) => {
  if (!t) return '—';
  const s = Math.max(0, Math.round((now - t) / 1000));
  return s < 60 ? `${s} วินาทีก่อน` : s < 3600 ? `${Math.floor(s / 60)} นาทีก่อน` : `${Math.floor(s / 3600)} ชม.ก่อน`;
};

export default function Page() {
  const [r, setR] = useState<Res | null>(null);
  const [err, setErr] = useState(false);
  const [f, setF] = useState<string>('all');
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try { const x = await fetch('/api/devices', { cache: 'no-store' }); if (!x.ok) throw 0; const j = await x.json(); if (alive) { setR(j); setErr(false); setNow(Date.now()); } }
      catch { if (alive) setErr(true); }
    };
    void load();
    const t = setInterval(load, 3000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const list = r?.devices ?? [];
  const off = list.filter((d) => !d.online).length;
  const shown = list.filter((d) => f === 'all' ? true : f === 'off' ? !d.online : d.utility === f);
  const lat = list.filter((d) => d.latencyMs != null);
  const avgLat = lat.length ? lat.reduce((a, d) => a + (d.latencyMs ?? 0), 0) / lat.length : null;
  const color = (u: string) => UTILITIES.find((x) => x.id === u)?.color ?? '#888';

  return (
    <div className="page">
      <h1>สถานะอุปกรณ์ Modbus</h1>
      <div className="lbl" style={{ marginBottom: 14 }}>ตรวจการเชื่อมต่อมิเตอร์/เกตเวย์ทุกตัว · รีเฟรชทุก 3 วินาที</div>
      {r?.source === 'mock' && <div className="note">โหมดข้อมูลจำลอง (DATA_SOURCE=mock) — สถานะ/ค่า latency ด้านล่างเป็นค่าจำลอง ไม่ได้มาจากอุปกรณ์จริง ตั้ง DATA_SOURCE=modbus เพื่อตรวจอุปกรณ์จริง</div>}
      {err && <div className="note" style={{ borderColor: 'var(--crit)' }}>ติดต่อเซิร์ฟเวอร์ไม่ได้ — ลองรีเฟรชหน้า</div>}
      <DeviceManager />
      <div className="grid kpis" style={{ margin: '14px 0' }}>
        <div className="card"><div className="lbl">อุปกรณ์ทั้งหมด</div><div className="big">{list.length}</div></div>
        <div className="card"><div className="lbl">ออนไลน์</div><div className="big" style={{ color: 'var(--ok)' }}>{list.length - off}</div></div>
        <div className="card"><div className="lbl">ออฟไลน์</div><div className="big" style={{ color: off ? 'var(--crit)' : undefined }}>{off}</div></div>
        <div className="card"><div className="lbl">Latency เฉลี่ย</div><div className="big">{avgLat == null ? '—' : avgLat.toFixed(0)}<small> ms</small></div></div>
      </div>
      <div className="tabs" style={{ flexWrap: 'wrap' }}>
        <button className={f === 'all' ? 'on' : ''} onClick={() => setF('all')}>ทั้งหมด</button>
        <button className={f === 'off' ? 'on' : ''} onClick={() => setF('off')}>ออฟไลน์ {off > 0 && `(${off})`}</button>
        {UTILITIES.map((u) => <button key={u.id} className={f === u.id ? 'on' : ''} onClick={() => setF(u.id)}>{u.short}</button>)}
      </div>
      <div className="card tbl devtbl" style={{ maxHeight: 'none' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th>สถานะ</th><th>รหัส</th><th>อุปกรณ์</th><th>Unit ID</th><th className="num">Latency</th><th className="num">สำเร็จ</th><th>ตอบล่าสุด</th><th>หมายเหตุ</th></tr></thead>
          <tbody>
            {shown.map((d) => (
              <tr key={d.id}>
                <td><span className={`dot ${d.online ? 'on' : 'off'}`} />{d.online ? 'Online' : 'Offline'}</td>
                <td><i style={{ background: color(d.utility), width: 8, height: 8, borderRadius: '50%', display: 'inline-block', marginRight: 6 }} />{d.id}</td>
                <td>{d.name}{d.host && <div className="lbl">{d.host}:{d.port}</div>}</td>
                <td>{d.unit ?? '—'}</td>
                <td className="num">{d.latencyMs == null ? '—' : `${d.latencyMs} ms`}</td>
                <td className="num">{d.successPct == null ? '—' : `${d.successPct.toFixed(1)}%`}</td>
                <td>{ago(d.lastOk, now)}</td>
                <td className="lbl">{d.lastError ?? ''}</td>
              </tr>
            ))}
            {shown.length === 0 && <tr><td colSpan={8} className="lbl" style={{ padding: 16 }}>ไม่มีรายการ</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="note" style={{ marginTop: 14 }}>
        ⚠ ความปลอดภัย: ห้ามเปิดพอร์ต Modbus (502) ออกอินเทอร์เน็ต — Modbus TCP ไม่มีการยืนยันตัวตน/เข้ารหัส ให้ใช้ VPN หรือ edge gateway ในเครือข่ายโรงงาน · หน้านี้ซ่อน IP ของอุปกรณ์ (แสดงได้โดยตั้ง SHOW_DEVICE_IP=true เฉพาะเมื่อมีระบบล็อกอินแล้ว) · ห้ามเขียนค่าลงอุปกรณ์จากระบบนี้ (อ่านอย่างเดียว)
      </div>
    </div>
  );
}
