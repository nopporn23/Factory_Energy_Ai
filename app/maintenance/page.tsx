'use client';
import { useCallback, useEffect, useState } from 'react';
import UploadCard from '@/components/UploadCard';
import { TokenBar } from '@/components/AdminToken';
import { useAuth } from '@/components/useAuth';
import type { EquipStatus } from '@/lib/maintenance';

const f = (v: number) => Math.round(v).toLocaleString('th-TH');
const ST = { ok: ['ปกติ', 'var(--ok)'], soon: ['ใกล้ถึงรอบ', 'var(--warn)'], overdue: ['เลยกำหนด', 'var(--crit)'] } as const;

export default function Page() {
  const auth = useAuth(); const { me, token, setToken, can } = auth;
  const [d, setD] = useState<{ items: EquipStatus[]; sample: boolean; log: { id: string; at: number; by: string; hours: number }[] } | null>(null); const [msg, setMsg] = useState('');
  const load = useCallback(() => { void fetch('/api/maintenance', { cache: 'no-store' }).then((r) => r.json()).then(setD); }, []);
  useEffect(load, [load]);
  const done = async (e: EquipStatus) => {
    if (!confirm(`ยืนยันว่าทำ PM ของ "${e.name}" เสร็จแล้ว?\nระบบจะเริ่มนับชั่วโมงใหม่จากตอนนี้`)) return;
    const r = await fetch('/api/maintenance', { method: 'POST', headers: { 'content-type': 'application/json', ...auth.headers() }, body: JSON.stringify({ id: e.id }) }); const j = await r.json();
    if (r.ok) { setD(j); setMsg('✔ บันทึกแล้ว'); } else setMsg(`✖ ${j.error}`);
  };
  if (!d) return <div className="page"><h1>บำรุงรักษา</h1><div className="skeleton" /></div>;
  const c = { overdue: d.items.filter((x) => x.status === 'overdue').length, soon: d.items.filter((x) => x.status === 'soon').length };
  return (
    <div className="page">
      <h1>บำรุงรักษา · รอบ PM ตามชั่วโมงเดินเครื่อง</h1>
      {d.sample && <div className="note">⚠ ตอนนี้เป็น<b>รายการตัวอย่าง</b> — อัปโหลดรายการอุปกรณ์จริงด้านล่าง (หรือกด "ทำ PM แล้ว" เพื่อเริ่มเก็บข้อมูลจริงจากรายการนี้) · ชั่วโมงเดินเครื่องคำนวณจากค่าที่บันทึกไว้ + ชั่วโมง/วัน ไม่ได้อ่านจากเครื่องจริง ควรอัปเดตค่าจริงเป็นระยะ</div>}
      <div className="grid kpis">
        <div className="card"><div className="lbl">เลยกำหนด PM</div><div className="big" style={{ color: c.overdue ? 'var(--crit)' : 'var(--ok)' }}>{c.overdue}</div></div>
        <div className="card"><div className="lbl">ใกล้ถึงรอบ (≤14 วัน)</div><div className="big" style={{ color: c.soon ? 'var(--warn)' : 'var(--ok)' }}>{c.soon}</div></div>
        <div className="card"><div className="lbl">อุปกรณ์ทั้งหมด</div><div className="big">{d.items.length}</div></div>
      </div>
      {!can('operator') && <TokenBar token={token} onChange={setToken} error={me?.role === 'viewer' ? 'บัญชีนี้เป็นผู้ชมเท่านั้น' : null} />}
      <div className="mtlist">
        {d.items.map((e) => { const [t, col] = ST[e.status]; return (
          <div key={e.id} className="card mt" style={{ borderLeft: `4px solid ${col}` }}>
            <div className="mth"><b>{e.name}</b><span className="lbl">{e.id} · {e.type}{e.location ? ` · ${e.location}` : ''}</span><span className="chip" style={{ color: col, borderColor: col }}>{t}</span></div>
            <div className="mtbar"><i style={{ width: `${Math.min(100, Math.max(0, e.pctUsed))}%`, background: col }} /></div>
            <div className="lbl">ใช้ไป {e.pctUsed.toFixed(0)}% ของรอบ ({f(e.sincePm)}/{f(e.pm_every_hours)} ชม.) · {e.remaining >= 0 ? `เหลือ ${f(e.remaining)} ชม.` : `เกิน ${f(-e.remaining)} ชม.`}{e.dueDate ? ` · คาดถึงรอบ ${e.dueDate}` : ''} · ชั่วโมงรวม {f(e.hoursNow)}</div>
            {e.hint && <div className="lbl" style={{ color: 'var(--warn)', marginTop: 4 }}>💡 {e.hint}</div>}
            {e.note && <div className="lbl">{e.note}</div>}
            {can('operator') && <button className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => void done(e)}>✔ ทำ PM แล้ว</button>}
          </div>); })}
      </div>
      {msg && <div className="lbl">{msg}</div>}
      <h2 className="h2">อัปโหลดรายการอุปกรณ์</h2>
      <UploadCard kind="equipment" title="อุปกรณ์ & ชั่วโมงเดินเครื่อง" accent="#a78bfa" auth={auth} onDone={load} desc="หนึ่งแถวต่ออุปกรณ์ — run_hours คือชั่วโมงสะสม ณ วันที่ as_of, last_pm_hours คือชั่วโมงสะสมตอน PM ครั้งล่าสุด" cols="id, name, type, location, run_hours, as_of, pm_every_hours, last_pm_hours, duty_hours_per_day, note" />
      {d.log.length > 0 && <><h2 className="h2">ประวัติ PM ล่าสุด</h2><div className="card"><table className="devtbl"><tbody>{d.log.map((l, i) => <tr key={i}><td>{new Date(l.at).toLocaleString('th-TH')}</td><td>{l.id}</td><td>{f(l.hours)} ชม.</td><td>{l.by}</td></tr>)}</tbody></table></div></>}
      <div className="warnbox">⚠ ความปลอดภัย: งานบำรุงรักษาต้องทำภายใต้ LOTO และ Permit to Work · รอบ PM ต้องยึดคู่มือผู้ผลิต/แผนของโรงงาน — ตัวเลขในหน้านี้เป็นตัวช่วยเตือนเท่านั้น</div>
    </div>
  );
}
