'use client';
import dynamic from 'next/dynamic';
import { useState, type ReactNode } from 'react';
import { DEVICES } from '@/config/devices';
import { fmt } from '@/lib/format';
import { MANIFOLDS } from '@/lib/manifold';
import type { UtilityId } from '@/lib/types';
import { useData } from './DataProvider';
import Odometer from './Odometer';

const ManifoldScene = dynamic(() => import('./ManifoldScene'), { ssr: false, loading: () => <div className="mdb-wrap loading">กำลังโหลดโมเดล 3D…</div> });

export default function ManifoldMeters({ utility }: { utility: UtilityId }) {
  const cfg = MANIFOLDS[utility]!;
  const { snap } = useData();
  const [sel, setSel] = useState<string | null>(null);

  const rows = [cfg.main, ...cfg.subs].map((id) => {
    const d = DEVICES.find((x) => x.id === id)!;
    const m = snap?.meters.find((x) => x.id === id);
    return { id, name: d.name, online: m?.online ?? false, flow: m?.v.flow ?? 0, total: m?.v.total ?? 0 };
  });
  const main = rows[0], subs = rows.slice(1);
  const sumSub = subs.reduce((a, r) => a + r.flow, 0);
  const sumSubTotal = subs.reduce((a, r) => a + r.total, 0);
  const diff = main.flow - sumSub;
  const pct = main.flow > 0 ? (diff / main.flow) * 100 : 0;
  const onSel = (id: string) => setSel((p) => (p === id ? null : id));
  const gm = (id: string, k: string) => snap?.meters.find((x) => x.id === id)?.v[k] ?? 0;

  // การ์ดเสริมเฉพาะแต่ละระบบ
  const extra: Record<string, ReactNode> = {
    water: (
      <div className="card"><div className="lbl">ระดับถังเก็บน้ำ</div><div className="big">{fmt(gm('WL-01', 'level'), 0)} <small>%</small></div>
        <div className="bar" style={{ marginTop: 8 }}><div style={{ width: `${Math.min(100, gm('WL-01', 'level'))}%`, background: 'linear-gradient(90deg,#0ea5e9,#38bdf8)' }} /></div></div>
    ),
    steam: (
      <div className="card"><div className="lbl">ความดัน / อุณหภูมิ Header</div><div className="big">{fmt(gm('SM-01', 'pressure'), 2)} <small>bar · {fmt(gm('SM-01', 'temp'), 0)} °C</small></div></div>
    ),
    air: (
      <div className="card"><div className="lbl">ความดัน Header</div><div className="big">{fmt(gm('AM-01', 'pressure'), 2)} <small>bar</small></div></div>
    ),
  };

  return (
    <>
      <h2>{cfg.title}</h2>
      <ManifoldScene
        meters={rows.map(({ id, name, flow, total }) => ({ id, name, flow, total }))}
        selected={sel}
        onSelect={onSel}
        style={{ accent: cfg.accent, mainAccent: cfg.mainAccent, pipe: cfg.pipe, body: cfg.body, particle: cfg.particle, flowUnit: cfg.flowUnit, flowDec: cfg.flowDec, totalUnit: cfg.totalUnit, totalDec: cfg.totalDec }}
      />

      <div className="grid kpis recon">
        <div className="card"><div className="lbl">มิเตอร์หลัก</div><div className="big">{fmt(main.flow, cfg.flowDec)} <small>{cfg.flowUnit}</small></div></div>
        <div className="card"><div className="lbl">ผลรวมมิเตอร์ย่อย {subs.length} จุด</div><div className="big">{fmt(sumSub, cfg.flowDec)} <small>{cfg.flowUnit}</small></div></div>
        <div className="card"><div className="lbl">ส่วนต่าง ({cfg.lossLabel})<em>ประมาณ</em></div><div className="big" style={{ color: pct > cfg.threshold * 100 ? '#f87171' : undefined }}>{fmt(diff, cfg.flowDec)} <small>{cfg.flowUnit} · {fmt(pct, 1)}%</small></div></div>
        {extra[utility]}
      </div>

      <h2>เลขมิเตอร์{cfg.label}แยกตามแผนก / พื้นที่</h2>
      <div className="grid meters elec">
        {rows.map((r, i) => {
          const share = i === 0 || sumSub <= 0 ? null : (r.flow / sumSub) * 100;
          return (
            <div key={r.id} className={`card mcard ${sel === r.id ? 'sel-card' : ''} ${i === 0 ? 'main' : ''}`} onClick={() => onSel(r.id)}>
              <div className="mhead"><b>{r.id}</b> {r.name}<span className={`dot ${r.online ? 'ok' : 'bad'}`} title={r.online ? 'online' : 'offline'} /></div>
              <div className="lbl">อัตราการไหลปัจจุบัน</div>
              <div className="big" style={{ color: cfg.accent }}>{fmt(r.flow, cfg.flowDec)} <small>{cfg.flowUnit}</small></div>
              <div className="lbl" style={{ marginTop: 8 }}>เลขมิเตอร์สะสม</div>
              <Odometer value={r.total} unit={cfg.totalUnit} digits={cfg.odoDigits} dec={cfg.odoDec} />
              {share !== null && (
                <>
                  <div className="bar" style={{ marginTop: 10 }}><div style={{ width: `${Math.min(100, share)}%`, background: cfg.accent }} /></div>
                  <div className="lbl">สัดส่วนของมิเตอร์ย่อย {fmt(share, 1)}%</div>
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="lbl" style={{ marginTop: 10 }}>ผลรวมสะสมมิเตอร์ย่อย {fmt(sumSubTotal, 0)} {cfg.totalUnit} · มิเตอร์หลัก {fmt(main.total, 0)} {cfg.totalUnit}</div>
    </>
  );
}
