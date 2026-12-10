'use client';
import { useEffect, useState } from 'react';
import DataBadge from '@/components/DataBadge';
import type { SecReport } from '@/lib/sec';

const f = (v: number, d = 0) => v.toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d });
const CARDS: Record<string, { name: string; unit: string; d: number; color: string }> = {
  kwhPerTon: { name: 'ไฟฟ้า', unit: 'kWh/ตัน', d: 1, color: '#fbbf24' }, fuelLPerTon: { name: 'น้ำมันเตา', unit: 'L/ตัน', d: 2, color: '#fb923c' },
  steamPerTon: { name: 'ไอน้ำ', unit: 'ตัน/ตัน', d: 3, color: '#94a3b8' }, waterPerTon: { name: 'น้ำ', unit: 'm³/ตัน', d: 3, color: '#38bdf8' }, bahtPerTon: { name: 'ค่าพลังงานรวม', unit: '฿/ตัน', d: 0, color: '#34d399' },
};
const Pct = ({ v }: { v: number | null }) => v == null ? <span>—</span> : <span style={{ color: Math.abs(v) < 0.5 ? 'var(--mut)' : v > 0 ? 'var(--crit)' : 'var(--ok)' }}>{v > 0 ? '▲' : v < 0 ? '▼' : '■'} {v >= 0 ? '+' : ''}{v.toFixed(1)}%</span>;

export default function Page() {
  const [r, setR] = useState<SecReport | null>(null); const [k, setK] = useState<keyof typeof CARDS>('kwhPerTon');
  useEffect(() => { void fetch('/api/sec', { cache: 'no-store' }).then((x) => x.json()).then(setR); }, []);
  if (!r) return <div className="page"><h1>SEC · พลังงานต่อตันผลิตภัณฑ์</h1><div className="skeleton" /></div>;
  const c = CARDS[k]; const vals = r.months.map((m) => m[k as keyof typeof m] as number); const max = Math.max(...vals), min = Math.min(...vals);
  return (
    <div className="page">
      <h1>SEC · พลังงานต่อตันผลิตภัณฑ์</h1>
      <DataBadge mockData={!r.flags.dailyUploaded} mockProduction={!r.flags.productionUploaded} sampleTariff={r.flags.tariffIsSample} />
      <div className="lbl" style={{ margin: '6px 0 10px' }}>SEC = ปริมาณพลังงาน/ทรัพยากรรายเดือน ÷ ยอดผลิต (ตัน) · ค่าที่ลดลง = ใช้พลังงานต่อตันน้อยลง = ดีขึ้น · ยังไม่ปรับตามชนิดผลิตภัณฑ์ (Sodium/Potassium Silicate) หรือสภาพอากาศ</div>
      <div className="grid kpis">
        {r.cards.map((x) => { const m = CARDS[x.key]; return (
          <div key={x.key} className="card" onClick={() => setK(x.key as keyof typeof CARDS)} style={{ cursor: 'pointer', borderTop: `3px solid ${m.color}`, outline: k === x.key ? `2px solid ${m.color}` : 'none' }}>
            <div className="lbl">{m.name}</div><div className="big sm">{f(x.last, m.d)} <small>{m.unit}</small></div>
            <div className="lbl">เทียบเดือนก่อน <Pct v={x.momPct} /> · ปีก่อน <Pct v={x.yoyPct} /></div>
          </div>); })}
      </div>
      <div className="card" style={{ marginTop: 14 }}>
        <div className="lbl"><b style={{ color: 'var(--tx)' }}>แนวโน้ม 12 เดือน — {c.name} ({c.unit})</b> · แตะการ์ดด้านบนเพื่อเปลี่ยนหมวด</div>
        <div className="secchart">
          {r.months.map((m, i) => { const v = vals[i]; return <div key={m.label} className="secbar"><span className="v">{f(v, c.d)}</span><i style={{ height: `${20 + ((v - min) / Math.max(1e-9, max - min)) * 75}%`, background: c.color }} /><span>{m.label.split(' ')[0]}</span></div>; })}
        </div>
        <div className="lbl">แกนตั้งเริ่มที่ค่าต่ำสุดของช่วง เพื่อให้เห็นการเปลี่ยนแปลงชัด</div>
      </div>
      <div className="card" style={{ marginTop: 14, overflowX: 'auto' }}>
        <table className="devtbl"><thead><tr><th>เดือน</th><th>ผลิต (ตัน)</th><th>ไฟฟ้า kWh</th><th>kWh/ตัน</th><th>น้ำมัน L</th><th>L/ตัน</th><th>ไอน้ำ t/ตัน</th><th>น้ำ m³/ตัน</th><th>฿/ตัน</th></tr></thead>
          <tbody>{r.months.slice().reverse().map((m) => <tr key={m.label}><td>{m.label}</td><td>{f(m.tons)}</td><td>{f(m.kwh)}</td><td>{f(m.kwhPerTon, 1)}</td><td>{f(m.fuelL)}</td><td>{f(m.fuelLPerTon, 2)}</td><td>{f(m.steamPerTon, 3)}</td><td>{f(m.waterPerTon, 3)}</td><td>{f(m.bahtPerTon)}</td></tr>)}</tbody></table>
      </div>
    </div>
  );
}
