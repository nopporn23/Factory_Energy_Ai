'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useData } from '@/components/DataProvider';
import { useAuth } from '@/components/useAuth';
import { TokenBar } from '@/components/AdminToken';
import type { AlarmRec, AlarmView } from '@/lib/alarms';
import './alarms.css';

type Scope = 'active' | 'history' | 'all';
type Lvl = 'all' | 'critical' | 'warning';
const UT: Record<string, string> = { electric: 'ไฟฟ้า', solar: 'Solar', water: 'น้ำ', steam: 'ไอน้ำ', air: 'ลมอัด' };
const dt = (t: number) => new Date(t).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'medium' });
const tm = (t: number) => new Date(t).toLocaleTimeString('th-TH');
function dur(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000)); if (s < 60) return `${s} วินาที`;
  const m = Math.floor(s / 60); if (m < 60) return `${m} นาที`;
  const h = Math.floor(m / 60); if (h < 24) return `${h} ชม. ${m % 60} นาที`;
  return `${Math.floor(h / 24)} วัน ${h % 24} ชม.`;
}
const fmt = (v: number | null, u: string) => (v == null ? '—' : `${Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(2).replace(/\.?0+$/, '')}${u ? ` ${u}` : ''}`);

export default function AlarmsPage() {
  const { snap } = useData(); const auth = useAuth(); const { me, token, setToken, can } = auth;
  const [d, setD] = useState<AlarmView | null>(null); const [err, setErr] = useState(false);
  const [scope, setScope] = useState<Scope>('active'); const [lvl, setLvl] = useState<Lvl>('all'); const [q, setQ] = useState('');
  const [now, setNow] = useState(() => Date.now()); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { const r = await fetch('/api/alarms', { cache: 'no-store' }); if (!r.ok) throw new Error(); setD(await r.json()); setErr(false); } catch { setErr(true); }
  }, []);
  useEffect(() => {
    void load();
    const t = setInterval(() => { if (!document.hidden) void load(); }, 3000);
    const c = setInterval(() => setNow(Date.now()), 5000);
    const vis = () => { if (!document.hidden) { void load(); setNow(Date.now()); } };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(t); clearInterval(c); document.removeEventListener('visibilitychange', vis); };
  }, [load]);

  const ack = async (body: { id: string } | { all: true }) => {
    setBusy(true); setMsg('');
    try {
      const r = await fetch('/api/alarms', { method: 'POST', headers: { 'content-type': 'application/json', ...auth.headers() }, body: JSON.stringify(body) }); const j = await r.json();
      if (r.ok) { setD(j); setMsg(`✔ รับทราบแล้ว ${j.acked} รายการ`); } else setMsg(`✖ ${j.error ?? 'ไม่สำเร็จ'}`);
    } catch { setMsg('✖ เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'); }
    setBusy(false);
  };

  const rows = useMemo(() => {
    if (!d) return [] as AlarmRec[];
    let a = scope === 'active' ? d.active : scope === 'history' ? d.history : [...d.active, ...d.history].sort((x, y) => (x.clearedAt == null ? 0 : 1) - (y.clearedAt == null ? 0 : 1) || y.raisedAt - x.raisedAt);
    if (lvl !== 'all') a = a.filter((x) => x.level === lvl);
    const s = q.trim().toLowerCase();
    if (s) a = a.filter((x) => `${x.equipment} ${x.text} ${x.key} ${UT[x.utility] ?? ''}`.toLowerCase().includes(s));
    return a;
  }, [d, scope, lvl, q]);

  const okCount = useMemo(() => {
    if (!snap || !d) return null;
    const on = snap.meters.filter((m) => m.online);
    return on.filter((m) => !d.active.some((a) => a.equipment === m.id || a.equipment.startsWith(`${m.id} `))).length;
  }, [snap, d]);

  const canAck = can('operator'); const unacked = d?.counts.unacked ?? 0;
  return (
    <div className="ds-page alm">
      <div className="ds-head"><h1>Alarm Center</h1><span className="sub">สัญญาณเตือนอุปกรณ์/สาธารณูปโภค · อัปเดตทุก 3 วินาที</span>
        {err && <span className="ds-chip warn">เชื่อมต่อไม่ได้ — แสดงข้อมูลล่าสุด</span>}
      </div>

      <div className="ds-grid c3 alm-tiles">
        <div className="ds-card alm-tile crit"><div className="ds-lbl"><span className={`ds-dot crit${d?.counts.critical ? ' alm-pulse' : ''}`} /> วิกฤต</div><div className="alm-n">{d ? d.counts.critical : '–'}</div></div>
        <div className="ds-card alm-tile warn"><div className="ds-lbl"><span className="ds-dot warn" /> เตือน</div><div className="alm-n">{d ? d.counts.warning : '–'}</div></div>
        <div className="ds-card alm-tile ok"><div className="ds-lbl"><span className="ds-dot ok" /> ปกติ <span className="alm-sm">(จุดที่ออนไลน์และไม่มีสัญญาณเตือน)</span></div><div className="alm-n">{okCount ?? '–'}</div></div>
      </div>

      <div className="ds-card alm-bar">
        <div className="ds-seg" role="group" aria-label="ขอบเขต">
          {([['active', 'ใช้งานอยู่'], ['history', 'ประวัติ'], ['all', 'ทั้งหมด']] as const).map(([k, t]) => <button key={k} className={scope === k ? 'on' : ''} onClick={() => setScope(k)}>{t}</button>)}
        </div>
        <div className="ds-seg" role="group" aria-label="ระดับ">
          {([['all', 'ทุกระดับ'], ['critical', 'วิกฤต'], ['warning', 'เตือน']] as const).map(([k, t]) => <button key={k} className={lvl === k ? 'on' : ''} onClick={() => setLvl(k)}>{t}</button>)}
        </div>
        <input className="alm-q" type="search" placeholder="ค้นหาอุปกรณ์ / ข้อความ" aria-label="ค้นหา" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="ds-btn primary alm-all" disabled={!canAck || busy || unacked === 0} onClick={() => void ack({ all: true })}>รับทราบทั้งหมด{unacked ? ` (${unacked})` : ''}</button>
      </div>

      {!canAck && (
        <div className="alm-auth">
          <div className="ds-note">การรับทราบ Alarm ต้องใช้สิทธิ์ผู้ปฏิบัติงาน (operator) ขึ้นไป — {me?.role === 'viewer' ? 'บัญชีนี้เป็นผู้ชมเท่านั้น' : me?.authRequired && !me?.user ? 'โปรดเข้าสู่ระบบ หรือใส่รหัสผู้ดูแล' : 'ใส่รหัสผู้ดูแลหรือเข้าสู่ระบบ'}</div>
          {me?.role !== 'viewer' && <TokenBar token={token} onChange={setToken} />}
        </div>
      )}
      {msg && <div className="ds-lbl alm-msg" role="status">{msg}</div>}

      <div className="ds-card alm-tbl">
        {!d ? <div className="ds-lbl">กำลังโหลด…</div> : rows.length === 0 ? (
          <div className="alm-empty">{scope === 'history' ? 'ยังไม่มีประวัติสัญญาณเตือน' : lvl !== 'all' || q ? 'ไม่พบรายการที่ตรงกับตัวกรอง' : 'ไม่มีสัญญาณเตือนที่ใช้งานอยู่'}</div>
        ) : (
          <table className="ds-table alm-t">
            <thead><tr><th>ระดับ</th><th>อุปกรณ์</th><th>ข้อความ</th><th>เวลาเกิด</th><th>ค่าปัจจุบัน</th><th>เกณฑ์</th><th>การรับทราบ</th><th /></tr></thead>
            <tbody>{rows.map((a) => {
              const cleared = a.clearedAt != null;
              return (
                <tr key={a.id} className={`alm-r ${a.level}${cleared ? ' cleared' : ''}`}>
                  <td data-l="ระดับ"><div className="alm-c"><span className={`ds-chip ${a.level === 'critical' ? 'crit' : 'warn'}`}>{a.level === 'critical' ? 'วิกฤต' : 'เตือน'}</span>{cleared && <span className="ds-chip ok alm-gap">สิ้นสุดแล้ว</span>}</div></td>
                  <td data-l="อุปกรณ์" className="alm-eq"><div className="alm-c">{a.equipment}<div className="alm-sm">{UT[a.utility]}</div></div></td>
                  <td data-l="ข้อความ" className="alm-tx"><div className="alm-c">{a.text}</div></td>
                  <td data-l="เวลาเกิด"><div className="alm-c">{dt(a.raisedAt)}<div className="alm-sm">{cleared ? `นาน ${dur(a.clearedAt! - a.raisedAt)} · สิ้นสุด ${dt(a.clearedAt!)}` : `ผ่านมา ${dur(now - a.raisedAt)}`}</div></div></td>
                  <td data-l="ค่าปัจจุบัน" className="num alm-v"><div className="alm-c">{fmt(a.value, a.unit)}</div></td>
                  <td data-l="เกณฑ์" className="num"><div className="alm-c">{a.threshold == null ? '—' : <>{fmt(a.threshold, a.unit)}<div className="alm-sm">เกณฑ์ตัวอย่าง</div></>}</div></td>
                  <td data-l="การรับทราบ"><div className="alm-c">{a.ackedAt ? <><span className="ds-chip info">รับทราบแล้ว</span><div className="alm-sm">{a.ackedBy} · {tm(a.ackedAt)}</div></> : cleared ? <span className="alm-sm">ไม่ได้รับทราบ</span> : <span className="alm-sm">รอรับทราบ</span>}</div></td>
                  <td className="alm-act">{!cleared && !a.ackedAt && <button className="ds-btn" disabled={!canAck || busy} title={canAck ? undefined : 'ต้องมีสิทธิ์ operator ขึ้นไป'} onClick={() => void ack({ id: a.id })}>รับทราบ</button>}</td>
                </tr>);
            })}</tbody>
          </table>
        )}
      </div>

      <div className="alm-notes">
        <div className="ds-note">เกณฑ์ทั้งหมดในหน้านี้เป็น<b>ค่าตัวอย่าง</b> — ต้องแทนด้วยเกณฑ์ตามใบอนุญาต/มาตรฐานที่โรงงานกำหนดก่อนใช้งานจริง</div>
        <div className="ds-note crit">⚠ ความปลอดภัย: หน้านี้ใช้เพื่อเฝ้าสังเกตเท่านั้น ไม่ทดแทนระบบ Alarm/Interlock ด้านความปลอดภัยของโรงงาน และห้าม bypass หรือปิดสัญญาณเตือนของระบบความปลอดภัยโดยเด็ดขาด</div>
      </div>
    </div>
  );
}
