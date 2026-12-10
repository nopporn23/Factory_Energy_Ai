'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { DEVICES } from '@/config/devices';
import { fmt } from '@/lib/format';
import { useData } from './DataProvider';
import Odometer from './Odometer';

const WaterScene = dynamic(() => import('./WaterScene'), { ssr: false, loading: () => <div className="mdb-wrap loading">กำลังโหลดระบบน้ำ 3D…</div> });

export default function WaterMeters() {
  const { snap } = useData();
  const [sel, setSel] = useState<string | null>(null);
  const devs = DEVICES.filter((d) => d.utility === 'water' && d.id !== 'WL-01');
  const rows = devs.map((d) => {
    const m = snap?.meters.find((x) => x.id === d.id);
    return { id: d.id, name: d.name, online: m?.online ?? false, flow: m?.v.flow ?? 0, total: m?.v.total ?? 0 };
  });
  const level = snap?.meters.find((x) => x.id === 'WL-01')?.v.level ?? 0;
  const main = rows[0], subs = rows.slice(1);
  const sumSub = subs.reduce((a, r) => a + r.flow, 0);
  const sumSubTotal = subs.reduce((a, r) => a + r.total, 0);
  const diff = (main?.flow ?? 0) - sumSub;
  const pct = main && main.flow > 0 ? (diff / main.flow) * 100 : 0;
  const onSel = (id: string) => setSel((p) => (p === id ? null : id));

  return (
    <>
      <h2>ระบบจ่ายน้ำ: มิเตอร์หลักการประปา → มิเตอร์ย่อยแต่ละแผนก</h2>
      <WaterScene meters={rows.map(({ id, name, flow, total }) => ({ id, name, flow, total }))} selected={sel} onSelect={onSel} />

      <div className="grid kpis recon">
        <div className="card"><div className="lbl">น้ำเข้า (มิเตอร์หลัก)</div><div className="big">{fmt(main?.flow, 2)} <small>m³/h</small></div></div>
        <div className="card"><div className="lbl">ผลรวมมิเตอร์ย่อย {subs.length} จุด</div><div className="big">{fmt(sumSub, 2)} <small>m³/h</small></div></div>
        <div className="card"><div className="lbl">ส่วนต่าง (รั่ว/ไม่มีมิเตอร์)<em>ประมาณ</em></div><div className="big" style={{ color: pct > 10 ? '#f87171' : undefined }}>{fmt(diff, 2)} <small>m³/h · {fmt(pct, 1)}%</small></div></div>
        <div className="card"><div className="lbl">ระดับถังเก็บน้ำ</div><div className="big">{fmt(level, 0)} <small>%</small></div><div className="bar" style={{ marginTop: 8 }}><div style={{ width: `${Math.min(100, level)}%`, background: 'linear-gradient(90deg,#0ea5e9,#38bdf8)' }} /></div></div>
      </div>

      <h2>เลขมิเตอร์น้ำแยกตามแผนก / พื้นที่</h2>
      <div className="grid meters elec">
        {rows.map((r, i) => {
          const share = i === 0 || sumSub <= 0 ? null : (r.flow / sumSub) * 100;
          return (
            <div key={r.id} className={`card mcard ${sel === r.id ? 'sel-card' : ''} ${i === 0 ? 'main wmain' : ''}`} onClick={() => onSel(r.id)}>
              <div className="mhead"><b>{r.id}</b> {r.name}<span className={`dot ${r.online ? 'ok' : 'bad'}`} title={r.online ? 'online' : 'offline'} /></div>
              <div className="lbl">อัตราการไหลปัจจุบัน</div>
              <div className="big" style={{ color: '#38bdf8' }}>{fmt(r.flow, 2)} <small>m³/h</small></div>
              <div className="lbl" style={{ marginTop: 8 }}>เลขมิเตอร์สะสม</div>
              <Odometer value={r.total} unit="m³" digits={6} dec={2} />
              {share !== null && (
                <>
                  <div className="bar" style={{ marginTop: 10 }}><div style={{ width: `${Math.min(100, share)}%`, background: 'linear-gradient(90deg,#0ea5e9,#38bdf8)' }} /></div>
                  <div className="lbl">สัดส่วนของมิเตอร์ย่อย {fmt(share, 1)}%</div>
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="lbl" style={{ marginTop: 10 }}>ผลรวมสะสมมิเตอร์ย่อย {fmt(sumSubTotal, 0)} m³ · มิเตอร์หลัก {fmt(main?.total, 0)} m³</div>
    </>
  );
}
