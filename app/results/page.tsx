'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import DataBadge from '@/components/DataBadge';
import type { ResultsReport } from '@/lib/sec';

const f = (v: number, d = 0) => v.toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d });
const baht = (v: number) => (Math.abs(v) >= 1e6 ? `฿${(v / 1e6).toFixed(2)} ล้าน` : `฿${f(v)}`);
const Pct = ({ v }: { v: number | null }) => v == null ? <span>—</span> : <span style={{ color: Math.abs(v) < 0.5 ? 'var(--mut)' : v > 0 ? 'var(--crit)' : 'var(--ok)' }}>{v > 0 ? '▲' : '▼'} {v >= 0 ? '+' : ''}{v.toFixed(1)}%</span>;

export default function Page() {
  const [r, setR] = useState<ResultsReport | null>(null);
  useEffect(() => { void fetch('/api/results', { cache: 'no-store' }).then((x) => x.json()).then(setR); }, []);
  if (!r) return <div className="page"><h1>ผลลัพธ์เทียบ Baseline</h1><div className="skeleton" /></div>;
  const s = r.settings; const good = r.totalSaving > 0;
  const max = Math.max(1, ...r.rows.map((x) => Math.abs(x.savingBaht)));
  return (
    <div className="page">
      <h1>ผลลัพธ์เทียบ Baseline</h1>
      <DataBadge mockData={!r.flags.dailyUploaded} mockProduction={!r.flags.productionUploaded} sampleTariff={r.flags.tariffIsSample} />
      <div className="lbl" style={{ margin: '6px 0 10px' }}>
        วิธีคำนวณ: ค่าที่คาดหวัง = SEC ช่วง Baseline ({s.baselineStart} → {s.baselineEnd}) × ตันที่ผลิตจริงหลัง Go-live ({s.projectStart}) · ประหยัด = ค่าที่คาดหวัง − ใช้จริง (kWh, L, m³) × อัตราค่าพลังงาน · ตั้งช่วงวันที่/เงินลงทุนที่ <Link href="/data" style={{ textDecoration: 'underline' }}>หน้าข้อมูล</Link>
      </div>
      {r.warnings.length > 0 && <div className="warnbox">{r.warnings.map((w) => <div key={w}>• {w}</div>)}</div>}

      <div className="grid kpis" style={{ marginTop: 12 }}>
        <div className="card"><div className="lbl">ประหยัดสะสมหลัง Go-live (ประมาณ)</div><div className="big" style={{ color: good ? 'var(--ok)' : 'var(--crit)' }}>{baht(r.totalSaving)}</div><div className="lbl">{r.post.days} วัน · ผลิต {f(r.post.tons)} ตัน</div></div>
        <div className="card"><div className="lbl">คาดการณ์ประหยัดต่อปี</div><div className="big sm" style={{ color: good ? 'var(--ok)' : 'var(--crit)' }}>{baht(r.perYear)}</div><div className="lbl">= เฉลี่ย {baht(r.perMonth)}/เดือน × 12</div></div>
        <div className="card"><div className="lbl">ระยะคืนทุน (ประมาณ)</div><div className="big sm">{r.paybackMonths == null ? '—' : `${r.paybackMonths.toFixed(1)} เดือน`}</div><div className="lbl">{s.investment > 0 ? `เงินลงทุน ${baht(s.investment)}` : 'ยังไม่ได้ใส่เงินลงทุน'}</div></div>
      </div>

      <div className="card" style={{ marginTop: 14, overflowX: 'auto' }}>
        <div className="lbl"><b style={{ color: 'var(--tx)' }}>SEC: Baseline เทียบหลัง Go-live</b></div>
        <table className="devtbl"><thead><tr><th>ตัวชี้วัด</th><th>Baseline</th><th>หลัง Go-live</th><th>เปลี่ยนแปลง (ลด = ดี)</th></tr></thead><tbody>
          <tr><td>ไฟฟ้า kWh/ตัน</td><td>{f(r.baseline.kwhPerTon, 1)}</td><td>{f(r.post.kwhPerTon, 1)}</td><td><Pct v={r.changePct.kwh} /></td></tr>
          <tr><td>น้ำมันเตา L/ตัน</td><td>{f(r.baseline.fuelLPerTon, 2)}</td><td>{f(r.post.fuelLPerTon, 2)}</td><td><Pct v={r.changePct.fuel} /></td></tr>
          <tr><td>ไอน้ำ ตัน/ตัน</td><td>{f(r.baseline.steamPerTon, 3)}</td><td>{f(r.post.steamPerTon, 3)}</td><td><Pct v={r.changePct.steam} /></td></tr>
          <tr><td>น้ำ m³/ตัน</td><td>{f(r.baseline.waterPerTon, 3)}</td><td>{f(r.post.waterPerTon, 3)}</td><td><Pct v={r.changePct.water} /></td></tr>
        </tbody></table>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="lbl"><b style={{ color: 'var(--tx)' }}>ประหยัด/(เกิน) รายเดือน</b> · เขียว = ใช้น้อยกว่าที่คาด</div>
        {r.rows.length === 0 ? <div className="lbl">ยังไม่มีข้อมูลหลังวัน Go-live</div> : r.rows.map((x) => (
          <div key={x.label} className="resrow"><span>{x.label}{x.days < 28 ? ` (${x.days} วัน)` : ''}</span>
            <div className="resbar"><i style={{ width: `${(Math.abs(x.savingBaht) / max) * 100}%`, background: x.savingBaht >= 0 ? 'var(--ok)' : 'var(--crit)' }} /></div>
            <b style={{ color: x.savingBaht >= 0 ? 'var(--ok)' : 'var(--crit)' }}>{x.savingBaht >= 0 ? '' : '−'}{baht(Math.abs(x.savingBaht))}</b>
            <small>{f(x.savingKwh)} kWh · {f(x.savingL)} L · {f(x.savingM3)} m³</small></div>
        ))}
      </div>
      <div className="warnbox">⚠ ผลนี้เป็นการประมาณเชิงสถิติ ไม่ได้ปรับตามชนิดผลิตภัณฑ์ สภาพอากาศ หรือการเปลี่ยนแปลงอื่นในโรงงาน และไม่ใช่การรับรองผลประหยัด — การยื่นขอทุน/ตรวจวัดอย่างเป็นทางการต้องมีวิธีการ M&V ที่ผู้ประเมินยอมรับ</div>
    </div>
  );
}
