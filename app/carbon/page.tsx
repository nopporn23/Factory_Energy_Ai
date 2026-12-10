'use client';
import { useEffect, useState } from 'react';
import type { CarbonReport } from '@/lib/carbon';

const t = (v: number, d = 1) => v.toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d });
const Pct = ({ v }: { v: number | null }) => v == null ? <span>—</span> : (
  <span style={{ color: Math.abs(v) < 0.5 ? 'var(--mut)' : v > 0 ? 'var(--crit)' : 'var(--ok)' }}>{v > 0 ? '▲' : v < 0 ? '▼' : '■'} {v >= 0 ? '+' : ''}{v.toFixed(1)}%</span>
);

export default function Page() {
  const [r, setR] = useState<CarbonReport | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => { void fetch('/api/carbon', { cache: 'no-store' }).then((x) => x.json()).then(setR); }, []);
  if (!r) return <div className="page"><h1>Carbon Footprint</h1><div className="skeleton" /></div>;

  const sc = r.current.daysInMonth / r.current.daysPassed;
  const all = [...r.months, { key: 'cur', label: `${r.current.label}*`, scope1: r.current.scope1 * sc, scope2: r.current.scope2 * sc, total: r.current.forecast, avoided: r.current.avoided * sc, kwhGrid: 0, fuelL: 0 }];
  const max = Math.max(...all.map((m) => m.total));
  const i = sel ?? r.months.length - 1; const m = all[i];
  const tTxt = r.trend === 'up' ? 'มีแนวโน้มเพิ่มขึ้น' : r.trend === 'down' ? 'มีแนวโน้มลดลง' : 'ทรงตัว';

  return (
    <div className="page">
      <h1>Carbon Footprint (tCO₂e)</h1>
      <div className="lbl" style={{ marginBottom: 14 }}>การปล่อยก๊าซเรือนกระจกโดยประมาณ — Scope 1 (น้ำมันเตา Boiler) + Scope 2 (ไฟฟ้าจากการไฟฟ้า)</div>
      <div className="note" style={{ marginBottom: 14 }}>
        ⚠ <b>การประมาณ:</b> ปริมาณย้อนหลังเป็นข้อมูลจำลอง{r.efIsSample && ' และ Emission Factor เป็นค่าตัวอย่างที่ไม่ได้อ้างอิงเอกสารทางการ'} — ห้ามใช้รายงานภายนอก/อ้างต่อลูกค้า จนกว่าจะตั้งค่า EF จริง (EF_GRID, EF_FUEL) จากแหล่งทางการ เช่น อบก. (TGO) และใช้ข้อมูลมิเตอร์จริง · ยังไม่รวมเชื้อเพลิงเตาหลอม/ยานพาหนะ/สารทำความเย็น
      </div>

      <div className="grid kpis">
        <div className="card"><div className="lbl">เดือนที่แล้ว ({r.last.label})</div><div className="big">{t(r.last.total)} <small>tCO₂e</small></div><div className="lbl"><Pct v={r.last.momPct} /> เทียบเดือนก่อน</div></div>
        <div className="card"><div className="lbl">เดือนนี้ถึงเมื่อวาน ({r.current.daysPassed} วัน)</div><div className="big">{t(r.current.total)} <small>t</small></div><div className="lbl">คาดการณ์สิ้นเดือน (ประมาณ) {t(r.current.forecast)} t · <Pct v={r.current.forecastVsLastPct} /></div></div>
        <div className="card"><div className="lbl">รวม 12 เดือนล่าสุด</div><div className="big">{t(r.total12, 0)} <small>tCO₂e</small></div><div className="lbl">เฉลี่ย {t(r.avg12)} t/เดือน</div></div>
        <div className="card"><div className="lbl">หลีกเลี่ยงได้จาก Solar (12 เดือน)</div><div className="big" style={{ color: 'var(--ok)' }}>{t(r.avoided12, 0)} <small>tCO₂e</small></div><div className="lbl">= kWh Solar × EF ไฟฟ้า</div></div>
      </div>

      <h3 className="sec">การปล่อยรายเดือน (tCO₂e)</h3>
      <div className="card bchart">
        <div className="breadout"><b>{t(m.total)}</b> <small>tCO₂e · {m.label}{i === all.length - 1 && ' (คาดการณ์)'}</small>
          <span><span style={{ color: '#f97316', marginRight: 12 }}>● Scope 1 น้ำมันเตา {t(m.scope1)}</span><span style={{ color: '#fbbf24' }}>● Scope 2 ไฟฟ้า {t(m.scope2)}</span></span>
        </div>
        <div className="bplot">
          {all.map((x, k) => (
            <button key={k} className={`bar-col ${k === i ? 'on' : ''}`} onMouseEnter={() => setSel(k)} onClick={() => setSel(k)} aria-label={`${x.label} ${t(x.total)} tCO2e`}>
              <div style={{ height: `${(x.total / max) * 100}%`, display: 'flex', flexDirection: 'column-reverse', width: '100%', opacity: k === all.length - 1 ? 0.55 : 1 }}>
                <i style={{ height: `${(x.scope2 / x.total) * 100}%`, background: '#fbbf24', width: '100%' }} />
                <i style={{ height: `${(x.scope1 / x.total) * 100}%`, background: '#f97316', width: '100%' }} />
              </div>
            </button>
          ))}
        </div>
        <div className="blabels">{all.map((x, k) => <span key={k}>{k % 2 === 0 || k === all.length - 1 ? x.label : ''}</span>)}</div>
        <div className="lbl" style={{ marginTop: 6 }}>* เดือนปัจจุบัน = คาดการณ์ (ประมาณ)</div>
      </div>

      <div className="card aicard" style={{ marginTop: 14 }}>
        <b>แนวโน้ม 12 เดือน:</b> การปล่อยรวม<b>{tTxt}</b> ({r.trendPctPerMonth >= 0 ? '+' : ''}{r.trendPctPerMonth.toFixed(2)}% ต่อเดือน) · เดือนที่แล้วสูงกว่า/ต่ำกว่าปีก่อน: <Pct v={r.last.yoyPct} /> ·
        สัดส่วน Scope 1 {r.last.scope1SharePct.toFixed(0)}% / Scope 2 {(100 - r.last.scope1SharePct).toFixed(0)}%
        <div className="lbl">ข้อเสนอแนะ: ถ้า Scope 1 สูง ให้ดูประสิทธิภาพ Boiler, การคืนคอนเดนเสท และอุณหภูมิน้ำป้อน · ถ้า Scope 2 สูง ให้ดู Peak/Power Factor และการเดินเครื่องช่วงไม่จำเป็น — ข้อเสนอแนะนี้ยังไม่ยืนยันสาเหตุ</div>
      </div>

      <div className="grid kpis" style={{ marginTop: 14 }}>
        <div className="card"><div className="lbl">Emission Factor ที่ใช้{r.efIsSample && ' (ตัวอย่าง)'}</div><div className="lbl" style={{ lineHeight: 1.7 }}>ไฟฟ้า {r.ef.grid} kgCO₂e/kWh<br />น้ำมันเตา {r.ef.fuel} kgCO₂e/L</div></div>
        <div className="card"><div className="lbl">สูตร</div><div className="lbl" style={{ lineHeight: 1.7 }}>Scope 2 = kWh Grid × EF ÷ 1,000<br />Scope 1 = ลิตรน้ำมัน × EF ÷ 1,000 (หน่วย tCO₂e)</div></div>
      </div>

      <h3 className="sec">ตารางรายเดือน</h3>
      <div className="card tbl devtbl" style={{ maxHeight: 'none' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th>เดือน</th><th className="num">kWh Grid</th><th className="num">น้ำมัน (L)</th><th className="num">Scope 2 (t)</th><th className="num">Scope 1 (t)</th><th className="num">รวม (tCO₂e)</th><th className="num">Solar หลีกเลี่ยง (t)</th></tr></thead>
          <tbody>{[...r.months].reverse().map((x) => (
            <tr key={x.key}><td>{x.label}</td><td className="num">{t(x.kwhGrid, 0)}</td><td className="num">{t(x.fuelL, 0)}</td><td className="num">{t(x.scope2)}</td><td className="num">{t(x.scope1)}</td><td className="num"><b>{t(x.total)}</b></td><td className="num">{t(x.avoided)}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
