'use client';
import { useEffect, useState } from 'react';
import type { MonthlyReport } from '@/lib/report';
import { useAuth } from '@/components/useAuth';

const f = (v: number, d = 0) => v.toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d });
const baht = (v: number) => (Math.abs(v) >= 1e6 ? `฿${(v / 1e6).toFixed(2)} ล้าน` : `฿${f(v)}`);
const C = { electric: '#f59e0b', demand: '#ea580c', water: '#0ea5e9', fuel: '#7c3aed' } as const;
const Delta = ({ v, goodWhenDown = true }: { v: number | null; goodWhenDown?: boolean }) => v == null ? <span>—</span> : (
  <span className={Math.abs(v) < 0.5 ? 'rd-flat' : (v < 0) === goodWhenDown ? 'rd-good' : 'rd-bad'}>{v > 0 ? '▲' : v < 0 ? '▼' : '■'} {v >= 0 ? '+' : ''}{v.toFixed(1)}%</span>
);
const ST = { ok: 'ปกติ', watch: 'เฝ้าระวัง', alert: 'ผิดปกติ' } as const;

export default function Page() {
  const [r, setR] = useState<MonthlyReport | null>(null);
  const [month, setMonth] = useState('');
  const auth = useAuth(); const [sch, setSch] = useState<{ enabled: boolean; day: number; hour: number; lastSent: string | null } | null>(null); const [smsg, setSmsg] = useState('');
  useEffect(() => { const m = new URLSearchParams(window.location.search).get('month'); if (m) setMonth(m); void fetch('/api/report/schedule').then((x) => x.json()).then(setSch); }, []);
  useEffect(() => { setR(null); void fetch(`/api/report${month ? `?month=${month}` : ''}`, { cache: 'no-store' }).then((x) => x.json()).then(setR); }, [month]);
  const saveSch = async (n: NonNullable<typeof sch>) => { setSch(n); const x = await fetch('/api/report/schedule', { method: 'PUT', headers: { 'content-type': 'application/json', ...auth.headers() }, body: JSON.stringify(n) }); const j = await x.json(); setSmsg(x.ok ? '✔ บันทึกการตั้งเวลาแล้ว' : `✖ ${j.error}`); };
  const sendNow = async () => { setSmsg('กำลังส่ง…'); const x = await fetch('/api/report/send', { method: 'POST', headers: { 'content-type': 'application/json', ...auth.headers() }, body: JSON.stringify({ month: r?.period.key }) }); const j = await x.json(); setSmsg(x.ok ? `ส่งแล้ว: ${j.results.map((q: { channel: string; ok: boolean; detail: string }) => `${q.channel} ${q.ok ? '✅' : '❌'} ${q.detail}`).join(' · ') || 'ไม่มีช่องทางที่เปิดใช้งาน (ตั้งที่หน้าแจ้งเตือน)'}${j.push ? ` · push ${j.push.sent}` : ''}` : `✖ ${j.error}`); };
  if (!r) return <div className="page"><h1>รายงานผู้บริหารประจำเดือน</h1><div className="skeleton" /></div>;
  const { cost, carbon } = r; const max = Math.max(...cost.months.map((m) => m.total));
  const today = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="rp-wrap">
      <div className="rp-tools">
        <label>เลือกเดือน <select className="inp" value={r.period.key} onChange={(e) => setMonth(e.target.value)}>{r.options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}</select></label>
        <button className="btn" onClick={() => window.print()}>🖨 พิมพ์ / บันทึกเป็น PDF</button>
        <span className="lbl">แนะนำ: ในหน้าต่างพิมพ์เลือก "Save as PDF" · กระดาษ A4 · เปิดตัวเลือก "Background graphics"</span>
      </div>

      {auth.can('admin') && sch && (
        <div className="card rp-tools" style={{ display: 'block' }}>
          <div className="lbl"><b style={{ color: 'var(--tx)' }}>ส่งรายงานอัตโนมัติ</b> (ช่องทางตามหน้า <a href="/settings/notify" style={{ textDecoration: 'underline' }}>แจ้งเตือน</a>: LINE / Telegram / Email / Push)</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginTop: 6 }}>
            <label className="row"><input type="checkbox" checked={sch.enabled} onChange={(e) => void saveSch({ ...sch, enabled: e.target.checked })} /> เปิดใช้งาน</label>
            <label className="row">ทุกวันที่ <input className="inp" type="number" min={1} max={28} value={sch.day} style={{ width: 70, flex: 'none' }} onChange={(e) => setSch({ ...sch, day: Number(e.target.value) })} onBlur={() => void saveSch(sch)} /></label>
            <label className="row">เวลา <input className="inp" type="number" min={0} max={23} value={sch.hour} style={{ width: 70, flex: 'none' }} onChange={(e) => setSch({ ...sch, hour: Number(e.target.value) })} onBlur={() => void saveSch(sch)} /> น.</label>
            <button className="btn ghost" onClick={() => void sendNow()}>ส่งรายงานเดือนนี้ที่เลือกตอนนี้</button>
          </div>
          <div className="lbl" style={{ marginTop: 6 }}>ส่งรายงานของ "เดือนที่แล้ว" ครั้งเดียวต่อเดือนตามวัน/เวลา (เวลาไทย){sch.lastSent ? ` · ส่งล่าสุด: ${sch.lastSent}` : ''}{smsg ? ` · ${smsg}` : ''}</div>
        </div>
      )}

      <article className="rp">
        <header className="rp-head">
          <div><div className="rp-co">บริษัท ช.เคมีไทย จำกัด · C.Thai Chemicals Co., Ltd.</div><h1>รายงานสรุปผู้บริหารด้านพลังงาน</h1><div className="rp-sub">ประจำเดือน {r.period.fullName} ({r.period.days} วัน)</div></div>
          <div className="rp-meta">วันที่จัดทำ {today}<br />ระบบ Factory Energy</div>
        </header>
        {(r.dataIsMock || r.tariffIsSample || r.efIsSample) && (
          <div className="rp-warn">⚠ ข้อมูลในรายงานนี้เป็น<b>การประมาณ</b>: {[r.dataIsMock && 'ปริมาณย้อนหลังเป็นข้อมูลจำลอง', r.tariffIsSample && 'อัตราค่าพลังงานเป็นค่าตัวอย่าง', r.efIsSample && 'Emission Factor เป็นค่าตัวอย่าง'].filter(Boolean).join(' · ')} — ห้ามใช้อ้างอิงเชิงตัวเลขจริงจนกว่าจะเชื่อมข้อมูลมิเตอร์และอัตราจริง</div>
        )}

        <section>
          <h2>Executive Summary</h2>
          <p className="rp-lead">{r.headline}</p>
          <div className="rp-kpis">
            <div className="rp-k" style={{ ['--c' as string]: '#0ea5e9' }}><span>ค่าพลังงานรวม</span><b>{baht(cost.cur.total)}</b><em>เทียบเดือนก่อน <Delta v={cost.momPct} /></em></div>
            <div className="rp-k" style={{ ['--c' as string]: '#f59e0b' }}><span>ไฟฟ้า (Grid + Solar)</span><b>{f(r.utils[0].value)} kWh</b><em>Peak ≈ {f(cost.cur.peakKw)} kW</em></div>
            <div className="rp-k" style={{ ['--c' as string]: '#f97316' }}><span>Carbon Footprint</span><b>{f(carbon.cur.total, 1)} tCO₂e</b><em>เทียบเดือนก่อน <Delta v={carbon.momPct} /></em></div>
            <div className="rp-k" style={{ ['--c' as string]: '#10b981' }}><span>Solar ช่วยลดค่าไฟ</span><b>{baht(cost.cur.solarSaving)}</b><em>ผลิต {f(cost.cur.solarKwh)} kWh</em></div>
          </div>
        </section>

        <section>
          <h2>1. ค่าใช้จ่ายพลังงาน</h2>
          <div className="rp-two">
            <div>
              <table className="rp-t">
                <thead><tr><th>รายการ</th><th>฿ เดือนนี้</th><th>สัดส่วน</th><th>เดือนก่อน</th></tr></thead>
                <tbody>
                  {cost.lines.map((l, i) => { const key = (['electric', 'demand', 'water', 'fuel'] as const)[i]; return <tr key={l.k}><td><i style={{ background: C[key] }} />{l.k}</td><td>{f(l.v)}</td><td>{f(l.share, 1)}%</td><td><Delta v={cost.prev[key] ? ((l.v - cost.prev[key]) / cost.prev[key]) * 100 : null} /></td></tr>; })}
                  <tr className="tot"><td>รวม</td><td>{f(cost.cur.total)}</td><td>100%</td><td><Delta v={cost.momPct} /></td></tr>
                </tbody>
              </table>
              <p className="rp-note">เทียบเดือนเดียวกันปีก่อน <Delta v={cost.yoyPct} /> · เทียบค่าเฉลี่ย 12 เดือน ({baht(cost.avg12)}) <Delta v={cost.vsAvgPct} /></p>
            </div>
            <div>
              <div className="rp-chart">
                {cost.months.map((m) => (
                  <div key={m.label} className={`rp-bar ${m.selected ? 'sel' : ''}`} title={`${m.label}: ฿${f(m.total)}`}>
                    <div className="rp-stack" style={{ height: `${(m.total / max) * 100}%` }}>
                      {(['fuel', 'water', 'demand', 'electric'] as const).map((k) => <i key={k} style={{ height: `${(m[k] / m.total) * 100}%`, background: C[k] }} />)}
                    </div>
                    <span>{m.label.split(' ')[0]}</span>
                  </div>
                ))}
              </div>
              <div className="rp-leg">{(['electric', 'demand', 'water', 'fuel'] as const).map((k, i) => <span key={k}><i style={{ background: C[k] }} />{cost.lines[i].k}</span>)}</div>
            </div>
          </div>
        </section>

        <section>
          <h2>2. การใช้พลังงานแต่ละหมวด</h2>
          <table className="rp-t wide">
            <thead><tr><th>หมวด</th><th>ปริมาณเดือนนี้</th><th>เทียบเดือนก่อน</th><th>เทียบปีก่อน</th><th>ตัวชี้วัดประสิทธิภาพ</th><th>สถานะ</th></tr></thead>
            <tbody>
              {r.utils.map((u) => (
                <tr key={u.id}>
                  <td><i style={{ background: u.color }} /><b>{u.name}</b></td>
                  <td>{f(u.value, u.dec)} {u.unit}</td>
                  <td><Delta v={u.momPct} goodWhenDown={u.upBad} /></td><td><Delta v={u.yoyPct} goodWhenDown={u.upBad} /></td>
                  <td>{u.secLabel}: <b>{f(u.sec, u.secDec)}</b> {u.secUnit}</td>
                  <td><span className={`rp-chip ${u.status}`}>{ST[u.status]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="rp-note">สถานะตัดสินจากการเปลี่ยนแปลงเทียบเดือนก่อนในทิศทางที่แย่ลง: &gt;10% = เฝ้าระวัง, &gt;20% = ผิดปกติ (เกณฑ์ภายใน เป็นข้อเสนอแนะ ไม่ใช่มาตรฐาน)</p>
        </section>

        <section>
          <h2>3. Carbon Footprint</h2>
          <div className="rp-kpis three">
            <div className="rp-k" style={{ ['--c' as string]: '#ea580c' }}><span>Scope 1 · น้ำมันเตา</span><b>{f(carbon.cur.scope1, 1)} t</b><em>{f(cost.cur.fuelL)} L × {r.ef.fuel} kg/L ÷ 1000</em></div>
            <div className="rp-k" style={{ ['--c' as string]: '#f59e0b' }}><span>Scope 2 · ไฟฟ้า Grid</span><b>{f(carbon.cur.scope2, 1)} t</b><em>{f(cost.cur.kwhGrid)} kWh × {r.ef.grid} kg/kWh ÷ 1000</em></div>
            <div className="rp-k" style={{ ['--c' as string]: '#10b981' }}><span>หลีกเลี่ยงได้จาก Solar</span><b>{f(carbon.cur.avoided, 1)} t</b><em>{f(cost.cur.solarKwh)} kWh × {r.ef.grid} ÷ 1000</em></div>
          </div>
          <p className="rp-note">ยังไม่รวมเชื้อเพลิงเตาหลอม ยานพาหนะ และสารทำความเย็น · ค่า Emission Factor ต้องอ้างอิงแหล่งทางการ (เช่น อบก./TGO) ก่อนใช้รายงานภายนอก</p>
        </section>

        <section>
          <h2>4. ประเด็นสำคัญ</h2>
          <ul className="rp-list">{r.findings.map((x, i) => <li key={i} className={x.level}>{x.text}</li>)}</ul>
        </section>

        <section>
          <h2>5. ข้อเสนอแนะ</h2>
          <ol className="rp-list num">{r.recs.map((x, i) => <li key={i}>{x}</li>)}</ol>
          <div className="rp-safe">⚠ <b>ความปลอดภัย:</b> งานที่เกี่ยวกับไฟฟ้า ระบบไอน้ำ/Boiler ลมอัด และน้ำมันเตา ต้องทำโดยผู้มีคุณวุฒิภายใต้ LOTO และ Permit to Work · การปรับตั้งค่า Boiler/เตา ต้องไม่ข้าม Alarm/Interlock</div>
        </section>

        <section className="rp-basis">
          <h2>หลักการคำนวณและข้อจำกัด</h2>
          <p>ค่าไฟ = kWh Grid × {r.tariff.elec} ฿/kWh · ค่า Demand = Peak kW Grid × {r.tariff.demand} ฿/kW · ค่าน้ำ = m³ × {r.tariff.water} ฿ · ค่าน้ำมันเตา = ลิตร × {r.tariff.fuel} ฿ · ประสิทธิภาพ Boiler = (ไอน้ำ kg × Δh) ÷ (น้ำมัน L × ค่าความร้อน) (ประมาณ) · ข้อสรุป/ข้อเสนอแนะสร้างจากกฎอัตโนมัติ ต้องให้วิศวกรทบทวนก่อนใช้ตัดสินใจ · ยังไม่มีข้อมูลยอดผลิต จึงไม่แสดง SEC (kWh/ตัน)</p>
        </section>

        <footer className="rp-sign">
          {['จัดทำโดย', 'ตรวจสอบโดย', 'อนุมัติโดย'].map((t) => <div key={t}><div className="line" />{t}<small>(................................)</small><small>วันที่ ........ / ........ / ........</small></div>)}
        </footer>
      </article>
    </div>
  );
}
