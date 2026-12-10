'use client';
import { useEffect, useState } from 'react';
import type { CostReport } from '@/lib/cost';

const C = { electric: '#fbbf24', demand: '#f97316', water: '#38bdf8', fuel: '#a78bfa' } as const;
const NAME: Record<string, string> = { electric: 'ค่าไฟ (พลังงาน)', demand: 'ค่าไฟ (Demand)', water: 'ค่าน้ำประปา', fuel: 'ค่าน้ำมันเตา (Boiler)', total: 'รวมทั้งหมด' };
const baht = (v: number) => Math.round(v).toLocaleString('th-TH');
const mb = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(2)} ล้าน` : baht(v));
const Pct = ({ v, bad = 'up' }: { v: number | null; bad?: 'up' }) => v == null ? <span>—</span> : (
  <span style={{ color: Math.abs(v) < 0.5 ? 'var(--mut)' : (v > 0) === (bad === 'up') ? 'var(--crit)' : 'var(--ok)' }}>{v > 0 ? '▲' : v < 0 ? '▼' : '■'} {v >= 0 ? '+' : ''}{v.toFixed(1)}%</span>
);

export default function Page() {
  const [r, setR] = useState<CostReport | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => { void fetch('/api/cost', { cache: 'no-store' }).then((x) => x.json()).then(setR); }, []);
  if (!r) return <div className="page"><h1>ค่าใช้จ่ายพลังงาน (฿)</h1><div className="skeleton" /></div>;

  const sc = r.current.daysInMonth / r.current.daysPassed; // คาดการณ์สิ้นเดือน: ปรับตามสัดส่วนวัน (Demand ใช้ Peak ที่เห็นแล้ว)
  const all = [...r.months, { ...r.current, label: `${r.current.label}*`, electric: r.current.electric * sc, water: r.current.water * sc, fuel: r.current.fuel * sc, total: r.current.forecast }];
  const max = Math.max(...all.map((m) => m.total));
  const i = sel ?? r.months.length - 1;
  const m = all[i];
  const tot = r.cats.find((c) => c.key === 'total')!;
  const tTxt = tot.trend === 'up' ? 'มีแนวโน้มเพิ่มขึ้น' : tot.trend === 'down' ? 'มีแนวโน้มลดลง' : 'ทรงตัว';

  return (
    <div className="page">
      <h1>ค่าใช้จ่ายพลังงาน (฿)</h1>
      <div className="lbl" style={{ marginBottom: 14 }}>แปลงปริมาณการใช้เป็นเงิน — ไฟฟ้า น้ำประปา และน้ำมันเตา (ไอน้ำคิดผ่านน้ำมันเตา · ลมอัดรวมอยู่ในค่าไฟแล้ว)</div>
      <div className="note" style={{ marginBottom: 14 }}>
        ⚠ <b>การประมาณ:</b> ปริมาณย้อนหลังเป็นข้อมูลจำลอง{r.tariffIsSample && ' และอัตราค่าพลังงานเป็นค่าตัวอย่าง'} — ยังไม่ใช่ยอดบิลจริง ตั้งอัตราจริงผ่าน env บน Railway (RATE_ELEC, RATE_DEMAND, RATE_WATER, RATE_FUEL) · ยังไม่แยก TOU/Ft/VAT
      </div>

      <div className="grid kpis">
        <div className="card"><div className="lbl">เดือนที่แล้ว ({r.months[r.months.length - 1].label})</div><div className="big">฿{mb(tot.last)}</div><div className="lbl"><Pct v={tot.momPct} /> เทียบเดือนก่อน</div></div>
        <div className="card"><div className="lbl">เดือนนี้ถึงเมื่อวาน ({r.current.daysPassed} วัน)</div><div className="big">฿{mb(r.current.total)}</div><div className="lbl">คาดการณ์สิ้นเดือน (ประมาณ) ฿{mb(r.current.forecast)} · <Pct v={r.current.forecastVsLastPct} /></div></div>
        <div className="card"><div className="lbl">รวม 12 เดือนล่าสุด</div><div className="big">฿{mb(r.total12)}</div><div className="lbl">เฉลี่ย ฿{mb(r.avg12)}/เดือน</div></div>
        <div className="card"><div className="lbl">ปีนี้สะสม เทียบช่วงเดียวกันปีก่อน</div><div className="big">฿{mb(r.ytd.total)}</div><div className="lbl"><Pct v={r.ytd.pct} /> (ปีก่อน ฿{mb(r.ytd.prev)})</div></div>
      </div>

      <h3 className="sec">ค่าใช้จ่ายรายเดือน (฿)</h3>
      <div className="card bchart">
        <div className="breadout"><b>฿{baht(m.total)}</b> <small>{m.label}{i === all.length - 1 && ' (คาดการณ์)'}</small>
          <span>{(['electric', 'demand', 'water', 'fuel'] as const).map((k) => <span key={k} style={{ color: C[k], marginRight: 12 }}>● {NAME[k].replace(' (Boiler)', '')} {baht(m[k])}</span>)}</span>
        </div>
        <div className="bplot">
          {all.map((x, k) => (
            <button key={k} className={`bar-col ${k === i ? 'on' : ''}`} onMouseEnter={() => setSel(k)} onClick={() => setSel(k)} aria-label={`${x.label} ${baht(x.total)} บาท`}>
              <div style={{ height: `${(x.total / max) * 100}%`, display: 'flex', flexDirection: 'column-reverse', width: '100%', opacity: k === all.length - 1 ? 0.55 : 1 }}>
                {(['electric', 'demand', 'water', 'fuel'] as const).map((key) => <i key={key} style={{ height: `${(x[key] / x.total) * 100}%`, background: C[key], width: '100%' }} />)}
              </div>
            </button>
          ))}
        </div>
        <div className="blabels">{all.map((x, k) => <span key={k}>{k % 2 === 0 || k === all.length - 1 ? x.label : ''}</span>)}</div>
        <div className="lbl" style={{ marginTop: 6 }}>* เดือนปัจจุบัน = คาดการณ์ (ประมาณ จากค่าเฉลี่ยรายวัน)</div>
      </div>

      <div className="card aicard" style={{ marginTop: 14 }}>
        <b>แนวโน้ม 12 เดือน:</b> ค่าใช้จ่ายรวม<b>{tTxt}</b> ({tot.trendPctPerMonth >= 0 ? '+' : ''}{tot.trendPctPerMonth.toFixed(2)}% ต่อเดือน จากการถดถอยเชิงเส้น) ·
        เดือนที่แล้ว {tot.last >= tot.avg12 ? 'สูงกว่า' : 'ต่ำกว่า'}ค่าเฉลี่ย 12 เดือน {Math.abs(((tot.last - tot.avg12) / tot.avg12) * 100).toFixed(1)}%
        <ul className="aibul">
          {r.cats.filter((c) => c.key !== 'total').map((c) => (
            <li key={c.key}>{NAME[c.key]}: {c.trend === 'up' ? 'เพิ่มขึ้น' : c.trend === 'down' ? 'ลดลง' : 'ทรงตัว'} ({c.trendPctPerMonth >= 0 ? '+' : ''}{c.trendPctPerMonth.toFixed(2)}%/เดือน)</li>
          ))}
        </ul>
        <div className="lbl">ข้อเสนอแนะ: ตรวจสอบหมวดที่เพิ่มขึ้นต่อเนื่องก่อน (เช่น ประสิทธิภาพ Boiler, การรั่วของน้ำ/ลมอัด, Peak Demand) — ตัวเลขนี้ยังไม่ยืนยันสาเหตุ</div>
      </div>

      <h3 className="sec">แยกตามหมวด</h3>
      <div className="card tbl devtbl" style={{ maxHeight: 'none' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th>หมวด</th><th className="num">เดือนที่แล้ว (฿)</th><th className="num">เดือนก่อนหน้า</th><th className="num">เทียบเดือนก่อน</th><th className="num">เทียบปีก่อน</th><th className="num">เฉลี่ย 12 เดือน</th></tr></thead>
          <tbody>
            {r.cats.map((c) => (
              <tr key={c.key} style={c.key === 'total' ? { fontWeight: 700 } : undefined}>
                <td>{c.key !== 'total' && <span className="dot" style={{ background: C[c.key as keyof typeof C] }} />}{NAME[c.key]}</td>
                <td className="num">{baht(c.last)}</td><td className="num">{baht(c.prev)}</td>
                <td className="num"><Pct v={c.momPct} /></td><td className="num"><Pct v={c.yoyPct} /></td><td className="num">{baht(c.avg12)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid kpis" style={{ marginTop: 14 }}>
        <div className="card"><div className="lbl">ค่าไฟที่ประหยัดได้จาก Solar (12 เดือน, ประมาณ)</div><div className="big" style={{ color: 'var(--ok)' }}>฿{mb(r.solarSaving12)}</div><div className="lbl">= พลังงาน Solar × ค่าไฟ ฿{r.tariff.elec}/kWh (ไม่รวมในยอดค่าใช้จ่าย)</div></div>
        <div className="card"><div className="lbl">อัตราที่ใช้คำนวณ{r.tariffIsSample && ' (ตัวอย่าง)'}</div>
          <div className="lbl" style={{ lineHeight: 1.7 }}>ไฟฟ้า ฿{r.tariff.elec}/kWh · Demand ฿{r.tariff.demand}/kW-เดือน<br />น้ำ ฿{r.tariff.water}/m³ · น้ำมันเตา ฿{r.tariff.fuel}/L</div></div>
      </div>

      <h3 className="sec">ตารางรายเดือน</h3>
      <div className="card tbl devtbl" style={{ maxHeight: 'none' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th>เดือน</th><th className="num">ไฟฟ้า (kWh Grid)</th><th className="num">Peak (kW)</th><th className="num">น้ำ (m³)</th><th className="num">น้ำมัน (L)</th><th className="num">ค่าไฟ</th><th className="num">Demand</th><th className="num">ค่าน้ำ</th><th className="num">ค่าน้ำมัน</th><th className="num">รวม (฿)</th></tr></thead>
          <tbody>
            {[...r.months].reverse().map((x) => (
              <tr key={x.key}><td>{x.label}</td><td className="num">{baht(x.kwhGrid)}</td><td className="num">{baht(x.peakKw)}</td><td className="num">{baht(x.waterM3)}</td><td className="num">{baht(x.fuelL)}</td><td className="num">{baht(x.electric)}</td><td className="num">{baht(x.demand)}</td><td className="num">{baht(x.water)}</td><td className="num">{baht(x.fuel)}</td><td className="num"><b>{baht(x.total)}</b></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
