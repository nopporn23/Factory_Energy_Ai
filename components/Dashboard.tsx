'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState } from 'react';
import type { UtilityId } from '@/lib/types';
import { UTILITIES, utilityInfo } from '@/lib/utilities';
import { fmt } from '@/lib/format';
import { useData } from './DataProvider';
import KpiStrip from './KpiStrip';
import Sparkline from './Sparkline';
import AiSummaryCard from './AiSummaryCard';

const Scene = dynamic(() => import('./Scene'), { ssr: false, loading: () => <div className="loading">กำลังโหลดแบบจำลอง 3D…</div> });

export default function Dashboard() {
  const { snap, meter, hist } = useData();
  const [sel, setSel] = useState<UtilityId | null>(null);
  const v = (id: string, k: string) => meter(id)?.v[k] ?? 0;
  const k = snap?.kpi;
  const data = {
    gridKw: k?.gridKw ?? 0, solarKw: k?.solarKw ?? 0, loadKw: k?.loadKw ?? 0,
    pv1Kw: v('PV-01', 'kw'), pv2Kw: v('PV-02', 'kw'), furnaceKw: v('EM-02', 'kw'),
    waterFlow: v('WM-01', 'flow'), coolFlow: v('WM-03', 'flow'), feedFlow: v('BW-01', 'flow'), level: v('WL-01', 'level') || 60,
    steamTph: k?.steamTph ?? 0, pressure: v('SM-01', 'pressure'), fuel: v('FO-01', 'flow'),
    feedTemp: v('BW-01', 'temp'), fuelTemp: v('FO-01', 'temp'), stackTemp: v('CE-01', 'temp'),
    o2: v('CE-01', 'o2'), co: v('CE-01', 'co'), nox: v('CE-01', 'nox'), so2: v('CE-01', 'so2'), dust: v('CE-01', 'dust'),
    airFlow: k?.airFlow ?? 0, airP: v('AM-01', 'pressure'),
  };
  const su = sel ? utilityInfo(sel) : null;

  return (
    <div className="dash">
      <Scene data={data} selected={sel} onSelect={(u) => setSel((p) => (p === u ? null : u))} />

      <aside className="hud left">
        <div className="card hero">
          <div className="lbl">โหลดรวมโรงงาน</div>
          <div className="big">{fmt(k?.loadKw, 0)} <small>kW</small></div>
          <Sparkline data={hist['kpi.loadKw'] ?? []} color="#fbbf24" height={48} />
          <div className="split">
            <span><i style={{ background: '#fbbf24' }} />Grid {fmt(k?.gridKw, 0)}</span>
            <span><i style={{ background: '#fb923c' }} />Solar {fmt(k?.solarKw, 0)}</span>
          </div>
          <div className="bar"><div style={{ width: `${Math.min(100, k?.solarSharePct ?? 0)}%` }} /></div>
          <div className="lbl">สัดส่วน Solar {fmt(k?.solarSharePct, 1)}%</div>
        </div>
        <div className="mini">
          <div className="card"><div className="lbl">ไอน้ำ</div><div className="big sm">{fmt(k?.steamTph, 2)} <small>t/h</small></div></div>
          <div className="card"><div className="lbl">Boiler Eff. <em>ประมาณ</em></div><div className="big sm">{fmt(k?.boilerEffPct, 1)} <small>%</small></div></div>
          <div className="card"><div className="lbl">น้ำเข้า</div><div className="big sm">{fmt(k?.waterM3h, 1)} <small>m³/h</small></div></div>
          <div className="card"><div className="lbl">ลมอัด</div><div className="big sm">{fmt(k?.airFlow, 1)} <small>Nm³/min</small></div></div>
        </div>
      </aside>

      <aside className="hud right">
        <div className="card">
          <div className="lbl">การแจ้งเตือน {snap && <em>{snap.alerts.length}</em>}</div>
          {snap && snap.alerts.length === 0 && <div className="okmsg">ทุกระบบปกติ</div>}
          {snap?.alerts.map((a) => <div key={a.id} className={`alert ${a.level}`}>{a.text}</div>)}
        </div>
        {su ? (
          <div className="card sel" style={{ ['--c' as string]: su.color }}>
            <div className="mhead"><b>{su.name}</b><button className="x" onClick={() => setSel(null)} aria-label="ปิด">×</button></div>
            <KpiStrip utility={su.id} />
            <Link href={`/u/${su.id}`} className="more">ดูรายละเอียดมิเตอร์ทั้งหมด →</Link>
          </div>
        ) : null}
        <AiSummaryCard />
        <div className="legend card">
          {UTILITIES.map((u) => <span key={u.id}><i style={{ background: u.color }} />{u.short}</span>)}
          <div className="lbl" style={{ flexBasis: '100%', margin: 0 }}>คลิกป้ายค่าบนโมเดล 3D เพื่อดูรายละเอียด · ลากเพื่อหมุน · เลื่อนล้อเพื่อซูม</div>
        </div>
      </aside>
    </div>
  );
}
