'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import UploadCard from '@/components/UploadCard';
import { TokenBar } from '@/components/AdminToken';
import { useAuth } from '@/components/useAuth';

interface Status { daily: R | null; production: R | null; bills: R | null; equipment: number; uploads: { kind: string; at: number; rows: number; accepted: number; by: string; filename?: string }[]; settings: { baselineStart: string; baselineEnd: string; projectStart: string; investment: number }; productionUploaded: boolean }
type R = { from: string; to: number | string; n: number };
interface Rec { month: string; kwh: D; peak: D; water: D; fuel: D; baht: D }
type D = { bill: number | null; sys: number; diffPct: number | null };
const KIND: Record<string, string> = { daily: 'ค่ารายวันจากมิเตอร์', production: 'ยอดผลิต', bills: 'บิลรายเดือน', equipment: 'อุปกรณ์/ชั่วโมงเดินเครื่อง' };
const f = (v: number | null, d = 0) => (v == null ? '—' : v.toLocaleString('th-TH', { maximumFractionDigits: d }));

export default function Page() {
  const auth = useAuth(); const { me, token, setToken, can } = auth;
  const [st, setSt] = useState<Status | null>(null); const [rec, setRec] = useState<Rec[]>([]);
  const [set, setSet] = useState<Status['settings'] | null>(null); const [msg, setMsg] = useState('');
  const load = useCallback(() => {
    void fetch('/api/data/status', { cache: 'no-store' }).then((r) => r.json()).then((j: Status) => { setSt(j); setSet((p) => p ?? j.settings); });
    void fetch('/api/data/reconcile', { cache: 'no-store' }).then((r) => r.json()).then((j) => setRec(j.rows));
  }, []);
  useEffect(load, [load]);
  const writer = can('operator'); const admin = can('admin');
  const saveSet = async () => {
    const r = await fetch('/api/data/settings', { method: 'PUT', headers: { 'content-type': 'application/json', ...auth.headers() }, body: JSON.stringify(set) });
    const j = await r.json(); setMsg(r.ok ? '✔ บันทึกการตั้งค่าแล้ว' : `✖ ${j.error}`); if (r.ok) load();
  };
  const clear = async (k: string) => {
    if (!confirm(`ล้างข้อมูลที่อัปโหลด: ${k === 'all' ? 'ทั้งหมด' : KIND[k]}?\nระบบจะกลับไปใช้ข้อมูลจำลอง`)) return;
    const r = await fetch(`/api/data/upload?kind=${k}`, { method: 'DELETE', headers: auth.headers() }); const j = await r.json();
    setMsg(r.ok ? '✔ ล้างข้อมูลแล้ว' : `✖ ${j.error}`); load();
  };
  const rng = (r: R | null) => (r ? `${r.from} → ${r.to} (${r.n.toLocaleString('th-TH')} รายการ)` : 'ยังไม่มี — ใช้ข้อมูลจำลอง');
  return (
    <div className="page">
      <h1>ข้อมูล · อัปโหลด</h1>
      <div className="note">อัปโหลดข้อมูลจริงเป็น <b>CSV หรือ Excel (.xlsx)</b> ทีละไฟล์ — ทุกหน้า (ค่าใช้จ่าย, Carbon, SEC, รายงาน, ML) จะใช้ข้อมูลที่อัปโหลดแทนข้อมูลจำลองโดยอัตโนมัติ · ดาวน์โหลดเทมเพลตเพื่อดูรูปแบบ · วันที่ใช้ YYYY-MM-DD หรือ วว/ดด/ปปปป (รองรับ พ.ศ.)</div>
      {!writer && <TokenBar token={token} onChange={setToken} error={me?.role === 'viewer' ? 'บัญชีนี้เป็นผู้ชมเท่านั้น ไม่มีสิทธิ์อัปโหลด' : null} />}
      {me && !me.user && !token && <div className="lbl" style={{ margin: '6px 0' }}>หรือ <Link href="/login" style={{ color: 'var(--blue,#38bdf8)' }}>เข้าสู่ระบบ</Link> ด้วยบัญชีผู้ใช้</div>}

      <h2 className="h2">ข้อมูลที่ระบบใช้อยู่</h2>
      <div className="card"><table className="devtbl"><tbody>
        <tr><td>ค่ารายวันจากมิเตอร์</td><td>{rng(st?.daily ?? null)}</td></tr>
        <tr><td>ยอดผลิต</td><td>{rng(st?.production ?? null)}</td></tr>
        <tr><td>บิลรายเดือน</td><td>{rng(st?.bills ?? null)}</td></tr>
        <tr><td>อุปกรณ์</td><td>{st?.equipment ? `${st.equipment} รายการ` : 'ยังไม่มี — ใช้ข้อมูลตัวอย่าง'}</td></tr>
      </tbody></table>
        <div className="lbl" style={{ marginTop: 6 }}>⚠ ที่เก็บข้อมูลบน Railway เป็นแบบชั่วคราว — ต้องผูก Volume ที่ <code>DATA_DIR</code> ไม่เช่นนั้นข้อมูลที่อัปโหลดจะหายเมื่อ redeploy</div>
      </div>

      <h2 className="h2">อัปโหลด</h2>
      <div className="upgrid">
        <UploadCard kind="daily" title="① ค่ารายวันจากมิเตอร์" accent="#fbbf24" auth={auth} onDone={load} desc="ปริมาณรายวันของไฟฟ้า/Solar/น้ำ/ไอน้ำ/ลมอัด (จากมิเตอร์หรือใบบันทึกประจำวัน) ใส่เฉพาะคอลัมน์ที่มีได้ หมวดที่ข้อมูลไม่ครบจะยังใช้ข้อมูลจำลอง" cols="date, electric_grid_kwh, electric_kwh, electric_peak_kw, solar_kwh, water_main_m3, water_sub_m3, steam_tons, steam_fuel_l, air_nm3, air_kwh" />
        <UploadCard kind="production" title="② ยอดผลิตรายวัน" accent="#34d399" auth={auth} onDone={load} desc="ตันผลิตภัณฑ์ต่อวัน ใช้คำนวณ SEC (kWh/ตัน, L/ตัน, ฿/ตัน) — หลายแถวต่อวัน (หลายผลิตภัณฑ์) จะถูกรวมกัน" cols="date, production_tons" />
        <UploadCard kind="bills" title="③ บิลรายเดือน (การไฟฟ้า/ประปา/น้ำมัน)" accent="#38bdf8" auth={auth} onDone={load} desc="ใช้เทียบกับค่าที่ระบบรวมจากมิเตอร์ เพื่อตรวจความถูกต้อง (Reconciliation) และเป็นหลักฐาน Baseline" cols="month (YYYY-MM), kwh, peak_kw, pf, water_m3, fuel_l, total_baht" />
        <UploadCard kind="equipment" title="④ อุปกรณ์ & ชั่วโมงเดินเครื่อง" accent="#a78bfa" auth={auth} onDone={load} desc="รายการเครื่องจักรสำหรับหน้าบำรุงรักษา (Boiler, คอมเพรสเซอร์, ปั๊ม, หม้อแปลง ฯลฯ) — id ซ้ำจะอัปเดตทับ" cols="id, name, type, location, run_hours, as_of, pm_every_hours, last_pm_hours, duty_hours_per_day, note" />
      </div>
      {!writer && <div className="lbl">🔒 ต้องเข้าสู่ระบบ (สิทธิ์ operator ขึ้นไป) หรือใส่รหัสผู้ดูแลก่อนจึงจะอัปโหลดสำเร็จ</div>}

      <h2 className="h2">เทียบบิลกับมิเตอร์ (Reconciliation)</h2>
      {rec.length === 0 ? <div className="note">ยังไม่มีบิล — อัปโหลดข้อมูลชุด ③ เพื่อเทียบ (ส่วนต่างที่ควรตรวจสอบ: เกิน ±3% เป็นข้อเสนอแนะเบื้องต้น)</div> : (
        <div className="card" style={{ overflowX: 'auto' }}><table className="devtbl"><thead><tr><th>เดือน</th><th>kWh บิล</th><th>kWh ระบบ</th><th>ส่วนต่าง</th><th>น้ำ m³ ส่วนต่าง</th><th>น้ำมัน L ส่วนต่าง</th><th>ค่าใช้จ่าย ส่วนต่าง</th></tr></thead><tbody>
          {rec.map((r) => { const c = (d: D) => <td style={{ color: d.diffPct == null ? 'var(--mut)' : Math.abs(d.diffPct) > 3 ? 'var(--crit)' : 'var(--ok)' }}>{d.diffPct == null ? '—' : `${d.diffPct >= 0 ? '+' : ''}${d.diffPct.toFixed(1)}%`}</td>; return <tr key={r.month}><td>{r.month}</td><td>{f(r.kwh.bill)}</td><td>{f(r.kwh.sys)}</td>{c(r.kwh)}{c(r.water)}{c(r.fuel)}{c(r.baht)}</tr>; })}
        </tbody></table></div>
      )}

      <h2 className="h2">ตั้งค่า Baseline (สำหรับหน้า "ผลลัพธ์เทียบ Baseline")</h2>
      {set && (
        <div className="card"><div className="setgrid">
          <label>Baseline เริ่ม<input type="date" className="inp" value={set.baselineStart} onChange={(e) => setSet({ ...set, baselineStart: e.target.value })} /></label>
          <label>Baseline สิ้นสุด<input type="date" className="inp" value={set.baselineEnd} onChange={(e) => setSet({ ...set, baselineEnd: e.target.value })} /></label>
          <label>วันเริ่มโครงการ (Go-live)<input type="date" className="inp" value={set.projectStart} onChange={(e) => setSet({ ...set, projectStart: e.target.value })} /></label>
          <label>เงินลงทุนทั้งหมด (฿)<input type="number" className="inp" min={0} value={set.investment} onChange={(e) => setSet({ ...set, investment: Number(e.target.value) })} /></label>
        </div>
          <button className="btn" style={{ marginTop: 10 }} disabled={!writer} onClick={() => void saveSet()}>บันทึกการตั้งค่า</button>
          <Link href="/results" className="btn ghost" style={{ marginLeft: 8 }}>ดูผลลัพธ์ →</Link>
        </div>
      )}

      <h2 className="h2">ประวัติการอัปโหลด</h2>
      <div className="card" style={{ overflowX: 'auto' }}>{st?.uploads.length ? <table className="devtbl"><thead><tr><th>เวลา</th><th>ชนิด</th><th>แถว</th><th>โดย</th><th>ไฟล์</th></tr></thead><tbody>{st.uploads.map((u, i) => <tr key={i}><td>{new Date(u.at).toLocaleString('th-TH')}</td><td>{KIND[u.kind] ?? u.kind}</td><td>{u.accepted}/{u.rows}</td><td>{u.by}</td><td>{u.filename ?? ''}</td></tr>)}</tbody></table> : <div className="lbl">ยังไม่มีการอัปโหลด</div>}</div>

      {admin && <div className="card" style={{ marginTop: 14 }}><div className="lbl">ล้างข้อมูลที่อัปโหลด (ผู้ดูแลเท่านั้น) — ระบบจะกลับไปใช้ข้อมูลจำลอง</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>{Object.entries(KIND).map(([k, v]) => <button key={k} className="btn ghost" onClick={() => void clear(k)}>ล้าง: {v}</button>)}<button className="btn ghost" style={{ color: 'var(--crit)' }} onClick={() => void clear('all')}>ล้างทั้งหมด</button></div></div>}
      {msg && <div className="lbl" style={{ marginTop: 10 }}>{msg}</div>}
      <div className="warnbox">⚠ ความปลอดภัยข้อมูล: ข้อมูลการผลิตเป็นความลับทางธุรกิจ ใช้บัญชีผู้ใช้ที่มีสิทธิ์เหมาะสม และอย่าอัปโหลดข้อมูลส่วนบุคคลของพนักงาน (PDPA) ในระบบนี้</div>
    </div>
  );
}
