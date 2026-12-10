'use client';
import dynamic from 'next/dynamic';
import { useMemo, useState } from 'react';
import { DEVICES } from '@/config/devices';
import { fmt } from '@/lib/format';
import { useData } from './DataProvider';
import Odometer from './Odometer';

const MdbScene = dynamic(() => import('./MdbScene'), { ssr: false, loading: () => <div className="mdb-wrap loading">กำลังโหลดตู้ MDB 3D…</div> });

export default function ElectricMdb() {
  const { snap } = useData();
  const [sel, setSel] = useState<string | null>(null);
  const devs = DEVICES.filter((d) => d.utility === 'electric');

  const rows = useMemo(() => devs.map((d) => {
    const m = snap?.meters.find((x) => x.id === d.id);
    const v = m?.v ?? {};
    return { id: d.id, name: d.name, online: m?.online ?? false, kw: v.kw ?? 0, kwh: v.kwh ?? 0, volt: v.v ?? 0, a: v.a ?? 0, pf: v.pf ?? 0, hz: v.hz ?? 0 };
  }), [snap, devs]);

  const main = rows[0];
  const feeders = rows.slice(1);
  const sumFeeders = feeders.reduce((a, r) => a + r.kw, 0);
  const sumKwh = feeders.reduce((a, r) => a + r.kwh, 0);
  const total = snap?.kpi.loadKw ?? 0; // Grid + Solar
  const diff = total - sumFeeders;

  return (
    <>
      <h2>ตู้ MDB และมิเตอร์ย่อย (Real-time)</h2>
      <MdbScene
        meters={rows.map((r) => ({ id: r.id, name: r.name, kw: r.kw, kwh: r.kwh, v: r.volt, a: r.a, pf: r.pf }))}
        selected={sel}
        onSelect={(id) => setSel((p) => (p === id ? null : id))}
      />

      <div className="grid kpis recon">
        <div className="card"><div className="lbl">โหลดรวม (Main + Solar)</div><div className="big">{fmt(total, 1)} <small>kW</small></div></div>
        <div className="card"><div className="lbl">ผลรวมมิเตอร์ย่อย {feeders.length} จุด</div><div className="big">{fmt(sumFeeders, 1)} <small>kW</small></div></div>
        <div className="card"><div className="lbl">ส่วนต่าง (ไม่มีมิเตอร์/สูญเสีย)</div><div className="big">{fmt(diff, 1)} <small>kW · {total > 0 ? fmt((diff / total) * 100, 1) : '—'}%</small></div></div>
        <div className="card"><div className="lbl">ผลรวม kWh มิเตอร์ย่อย</div><div className="big sm">{fmt(sumKwh, 0)} <small>kWh</small></div></div>
      </div>

      <h2>เลขมิเตอร์แยกตามพื้นที่ / เครื่องจักร</h2>
      <div className="grid meters elec">
        {rows.map((r, i) => {
          const share = i === 0 ? null : sumFeeders > 0 ? (r.kw / sumFeeders) * 100 : 0;
          return (
            <div key={r.id} className={`card mcard ${sel === r.id ? 'sel-card' : ''} ${i === 0 ? 'main' : ''}`} onClick={() => setSel((p) => (p === r.id ? null : r.id))}>
              <div className="mhead"><b>{r.id}</b> {r.name}<span className={`dot ${r.online ? 'ok' : 'bad'}`} title={r.online ? 'online' : 'offline'} /></div>
              <div className="lbl">กำลังไฟฟ้าปัจจุบัน</div>
              <div className="big" style={{ color: '#fbbf24' }}>{fmt(r.kw, 1)} <small>kW</small></div>
              <div className="lbl" style={{ marginTop: 8 }}>เลขมิเตอร์สะสม</div>
              <Odometer value={r.kwh} />
              <div className="mrow"><span>{fmt(r.volt, 0)} V</span><span>{fmt(r.a, 0)} A</span><span>PF {fmt(r.pf, 2)}</span><span>{fmt(r.hz, 2)} Hz</span></div>
              {share !== null && (
                <>
                  <div className="bar"><div style={{ width: `${Math.min(100, share)}%` }} /></div>
                  <div className="lbl">สัดส่วนของมิเตอร์ย่อย {fmt(share, 1)}%</div>
                </>
              )}
            </div>
          );
        })}
      </div>
      {main && !main.online && <div className="alert warn">Main Incomer ไม่ตอบสนอง</div>}
    </>
  );
}
