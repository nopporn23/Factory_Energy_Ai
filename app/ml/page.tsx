'use client';
import { useEffect, useState } from 'react';
import DataBadge from '@/components/DataBadge';
import type { MlReport, MlSeries } from '@/lib/ml';

const f = (v: number, d = 0) => v.toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d });
const dm = (d: string) => `${+d.slice(8)}/${+d.slice(5, 7)}`;

function Chart({ s }: { s: MlSeries }) {
  const W = 640, H = 200, P = 28; const pts = [...s.history.map((h) => h.v), ...s.forecast.flatMap((x) => [x.lo, x.hi, x.v])];
  const lo = Math.min(...pts) * 0.97, hi = Math.max(...pts) * 1.03; const n = s.history.length + s.forecast.length;
  const X = (i: number) => P + (i / (n - 1)) * (W - P * 2), Y = (v: number) => H - P - ((v - lo) / (hi - lo)) * (H - P * 2);
  const hist = s.history.map((h, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(h.v).toFixed(1)}`).join(' ');
  const off = s.history.length;
  const fc = [{ v: s.history.at(-1)!.v, lo: s.history.at(-1)!.v, hi: s.history.at(-1)!.v }, ...s.forecast];
  const fline = fc.map((h, i) => `${i ? 'L' : 'M'}${X(off - 1 + i).toFixed(1)},${Y(h.v).toFixed(1)}`).join(' ');
  const band = fc.map((h, i) => `${X(off - 1 + i).toFixed(1)},${Y(h.hi).toFixed(1)}`).join(' ') + ' ' + [...fc].reverse().map((h, i) => `${X(off - 1 + fc.length - 1 - i).toFixed(1)},${Y(h.lo).toFixed(1)}`).join(' ');
  const an = new Set(s.anomalies.map((a) => a.date));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mlsvg">
      <polygon points={band} fill={s.color} opacity=".18" />
      <line x1={X(off - 1)} x2={X(off - 1)} y1={P / 2} y2={H - P} stroke="var(--line)" strokeDasharray="4 4" />
      <path d={hist} fill="none" stroke={s.color} strokeWidth="2" />
      <path d={fline} fill="none" stroke={s.color} strokeWidth="2.5" strokeDasharray="6 4" />
      {s.history.map((h, i) => an.has(h.date) && <circle key={h.date} cx={X(i)} cy={Y(h.v)} r="5" fill="none" stroke="var(--crit)" strokeWidth="2" />)}
      {[0, 7, 14, 21, 27].map((i) => <text key={i} x={X(i)} y={H - 8} fontSize="10" fill="var(--mut)" textAnchor="middle">{dm(s.history[i].date)}</text>)}
      {s.forecast.filter((_, i) => i % 2 === 0).map((x, i) => <text key={x.date} x={X(off + i * 2)} y={H - 8} fontSize="10" fill="var(--mut)" textAnchor="middle">{dm(x.date)}</text>)}
      <text x={P} y="12" fontSize="10" fill="var(--mut)">{f(hi, s.dec)}</text><text x={P} y={H - P + 12} fontSize="10" fill="var(--mut)">{f(lo, s.dec)}</text>
    </svg>
  );
}

export default function Page() {
  const [r, setR] = useState<MlReport | null>(null); const [sel, setSel] = useState(0);
  useEffect(() => { void fetch('/api/ml', { cache: 'no-store' }).then((x) => x.json()).then(setR); }, []);
  if (!r) return <div className="page"><h1>AI วิเคราะห์ · พยากรณ์ & ตรวจความผิดปกติ</h1><div className="skeleton" /></div>;
  const s = r.series[sel]; const m = s.metrics;
  const totalAnom = r.series.reduce((a, x) => a + x.anomalies.length, 0) + r.ratios.reduce((a, x) => a + x.points.length, 0);
  return (
    <div className="page">
      <h1>AI วิเคราะห์ · พยากรณ์ & ตรวจความผิดปกติ</h1>
      <DataBadge mockData={!r.flags.dailyUploaded} />
      <div className="lbl" style={{ margin: '6px 0 10px' }}>แบบจำลองสถิติขนาดเล็ก (ถดถอยเชิงเส้น: แนวโน้ม + ผลวันในสัปดาห์) ฝึกจากข้อมูล {r.params.TRAIN} วันล่าสุดบนเซิร์ฟเวอร์ · ตรวจความผิดปกติด้วย Modified z-score (MAD) เกณฑ์ |z| &gt; {r.params.Z_LIM} · <b>ไม่ใช่ deep learning</b> และไม่แทนการวินิจฉัยของวิศวกร</div>

      <div className="tabs">{r.series.map((x, i) => <button key={x.u} className={`tabb ${i === sel ? 'on' : ''}`} style={{ ['--c' as string]: x.color }} onClick={() => setSel(i)}>{x.name}{x.anomalies.length > 0 && <em>{x.anomalies.length}</em>}</button>)}</div>

      <div className="card">
        <div className="lbl"><b style={{ color: 'var(--tx)' }}>{s.label}</b> ({s.unit}/วัน) — เส้นทึบ = จริง 28 วัน · เส้นประ = พยากรณ์ 7 วัน (แถบ = ช่วง ~95%) · วงแดง = ผิดปกติ</div>
        <Chart s={s} />
        <div className="grid kpis" style={{ marginTop: 8 }}>
          <div className="card"><div className="lbl">ความคลาดเคลื่อน (MAPE) ใน Backtest {m.holdout} วัน</div><div className="big sm">{m.mape.toFixed(2)} <small>%</small></div><div className="lbl">MAE {f(m.mae, s.dec)} · RMSE {f(m.rmse, s.dec)} {s.unit}</div></div>
          <div className="card"><div className="lbl">เทียบวิธีง่าย (เท่าสัปดาห์ก่อน)</div><div className="big sm" style={{ color: m.skillPct > 0 ? 'var(--ok)' : 'var(--crit)' }}>{m.skillPct >= 0 ? 'ดีกว่า ' : 'แย่กว่า '}{Math.abs(m.skillPct).toFixed(0)} <small>%</small></div><div className="lbl">MAPE วิธีง่าย {m.naiveMape.toFixed(2)}%</div></div>
          <div className="card"><div className="lbl">พรุ่งนี้ (พยากรณ์)</div><div className="big sm">{f(s.forecast[0].v, s.dec)} <small>{s.unit}</small></div><div className="lbl">ช่วง {f(s.forecast[0].lo, s.dec)}–{f(s.forecast[0].hi, s.dec)}</div></div>
          <div className="card"><div className="lbl">แนวโน้ม</div><div className="big sm">{s.trendPctPerMonth >= 0 ? '+' : ''}{s.trendPctPerMonth.toFixed(2)} <small>%/เดือน</small></div><div className="lbl">จากสัมประสิทธิ์แนวโน้มของแบบจำลอง</div></div>
        </div>
      </div>

      <h2 className="h2">ความผิดปกติใน 30 วันล่าสุด ({totalAnom} รายการ)</h2>
      <div className="card" style={{ overflowX: 'auto' }}>
        <table className="devtbl"><thead><tr><th>วันที่</th><th>หมวด</th><th>ค่าจริง</th><th>ที่คาด</th><th>ส่วนต่าง</th><th>z</th><th>ผล</th></tr></thead><tbody>
          {r.series.flatMap((x) => x.anomalies.map((a) => <tr key={x.u + a.date}><td>{a.date}</td><td>{x.name}</td><td>{f(a.v, x.dec)} {x.unit}</td><td>{f(a.expected, x.dec)}</td><td style={{ color: a.bad ? 'var(--crit)' : 'var(--ok)' }}>{a.devPct >= 0 ? '+' : ''}{a.devPct.toFixed(1)}%</td><td>{a.z.toFixed(1)}</td><td>{a.bad ? '⚠ ควรตรวจ' : 'ดีกว่าที่คาด'}</td></tr>))}
          {r.ratios.flatMap((x) => x.points.map((p) => <tr key={x.key + p.date}><td>{p.date}</td><td>{x.name}</td><td>{f(p.v, x.dec)} {x.unit}</td><td>{f(x.median, x.dec)} (มัธยฐาน)</td><td style={{ color: 'var(--crit)' }}>{x.badDir === 'low' ? 'ต่ำ' : 'สูง'}ผิดปกติ</td><td>{p.z.toFixed(1)}</td><td>⚠ ควรตรวจ</td></tr>))}
          {totalAnom === 0 && <tr><td colSpan={7} style={{ color: 'var(--ok)' }}>✔ ไม่พบความผิดปกติเชิงสถิติใน 30 วันล่าสุด</td></tr>}
        </tbody></table>
      </div>
      <div className="warnbox">⚠ ความผิดปกติเชิงสถิติ ≠ ความผิดปกติของเครื่องจักร — ต้องตรวจสอบหน้างานโดยผู้มีคุณวุฒิ (LOTO/Permit to Work ก่อนเข้าใกล้ Boiler ไฟฟ้า ลมอัด ท่อไอน้ำ) · ผลพยากรณ์ใช้วางแผนเท่านั้น ห้ามใช้ปรับตั้งค่าควบคุมอัตโนมัติ หรือข้าม Alarm/Interlock</div>
    </div>
  );
}
