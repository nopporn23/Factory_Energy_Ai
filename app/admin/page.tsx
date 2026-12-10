'use client';
import { useCallback, useEffect, useState } from 'react';
import { TokenBar } from '@/components/AdminToken';
import { useAuth } from '@/components/useAuth';

interface U { u: string; role: string; created: number; disabled: boolean }
interface A { at: number; by: string; action: string; detail?: string; ip: string }
const ROLES = ['viewer', 'operator', 'admin'];

export default function Page() {
  const auth = useAuth(); const { me, token, setToken, can } = auth;
  const [users, setUsers] = useState<U[]>([]); const [audit, setAudit] = useState<A[]>([]); const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  const [nu, setNu] = useState({ username: '', password: '', role: 'viewer' });
  const load = useCallback(async () => {
    const h = auth.headers(); const [a, b] = await Promise.all([fetch('/api/users', { headers: h }), fetch('/api/audit', { headers: h })]);
    if (a.ok) { setUsers((await a.json()).users); setErr(''); } else setErr((await a.json()).error ?? 'ไม่มีสิทธิ์');
    if (b.ok) setAudit((await b.json()).entries);
  }, [auth]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (me || token) void load(); }, [me, token]); // eslint-disable-line react-hooks/exhaustive-deps
  const call = async (method: string, body: object) => {
    const r = await fetch('/api/users', { method, headers: { 'content-type': 'application/json', ...auth.headers() }, body: JSON.stringify(body) }); const j = await r.json();
    if (!r.ok) { setMsg(`✖ ${j.error}`); return false; } setUsers(j.users); setMsg('✔ สำเร็จ'); void load(); return true;
  };
  if (!can('admin')) return <div className="page"><h1>ผู้ใช้ & Audit log</h1><TokenBar token={token} onChange={setToken} error={err || (me?.user ? 'บัญชีนี้ไม่ใช่ admin' : null)} /><div className="lbl">หรือเข้าสู่ระบบด้วยบัญชี admin ที่หน้า <a href="/login" style={{ textDecoration: 'underline' }}>เข้าสู่ระบบ</a></div></div>;
  return (
    <div className="page">
      <h1>ผู้ใช้ & Audit log</h1>
      {err && <div className="warnbox">{err}</div>}
      <h2 className="h2">ผู้ใช้</h2>
      <div className="card" style={{ overflowX: 'auto' }}><table className="devtbl"><thead><tr><th>ชื่อผู้ใช้</th><th>สิทธิ์</th><th>สถานะ</th><th>สร้างเมื่อ</th><th></th></tr></thead><tbody>
        {users.map((x) => <tr key={x.u}><td>{x.u}</td>
          <td><select className="inp" value={x.role} onChange={(e) => void call('PATCH', { username: x.u, role: e.target.value })}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></td>
          <td>{x.disabled ? '🚫 ปิดใช้งาน' : '✔ ใช้งาน'}</td><td>{new Date(x.created).toLocaleDateString('th-TH')}</td>
          <td style={{ whiteSpace: 'nowrap' }}>
            <button className="btn ghost sm" onClick={() => void call('PATCH', { username: x.u, disabled: !x.disabled })}>{x.disabled ? 'เปิด' : 'ปิด'}</button>{' '}
            <button className="btn ghost sm" onClick={() => { const p = prompt(`ตั้งรหัสผ่านใหม่ของ ${x.u} (≥ 10 ตัว)`); if (p) void call('PATCH', { username: x.u, password: p }); }}>รหัสผ่าน</button>{' '}
            <button className="btn ghost sm" style={{ color: 'var(--crit)' }} onClick={() => { if (confirm(`ลบผู้ใช้ ${x.u}?`)) void call('DELETE', { username: x.u }); }}>ลบ</button></td></tr>)}
        {users.length === 0 && <tr><td colSpan={5} className="lbl">ยังไม่มีผู้ใช้</td></tr>}
      </tbody></table></div>
      <div className="card" style={{ marginTop: 12 }}><div className="lbl">เพิ่มผู้ใช้</div>
        <div className="setgrid">
          <input className="inp" placeholder="ชื่อผู้ใช้ (a-z 0-9 . _ -)" value={nu.username} onChange={(e) => setNu({ ...nu, username: e.target.value })} />
          <input className="inp" type="password" placeholder="รหัสผ่าน ≥ 10 ตัว" autoComplete="new-password" value={nu.password} onChange={(e) => setNu({ ...nu, password: e.target.value })} />
          <select className="inp" value={nu.role} onChange={(e) => setNu({ ...nu, role: e.target.value })}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select>
          <button className="btn" onClick={() => void call('POST', nu).then((ok) => ok && setNu({ username: '', password: '', role: 'viewer' }))}>เพิ่ม</button>
        </div></div>
      {msg && <div className="lbl" style={{ marginTop: 8 }}>{msg}</div>}
      <h2 className="h2">Audit log (300 รายการล่าสุด)</h2>
      <div className="card" style={{ overflowX: 'auto', maxHeight: 460, overflowY: 'auto' }}><table className="devtbl"><thead><tr><th>เวลา</th><th>ผู้ใช้</th><th>เหตุการณ์</th><th>รายละเอียด</th><th>IP</th></tr></thead><tbody>
        {audit.map((a, i) => <tr key={i}><td style={{ whiteSpace: 'nowrap' }}>{new Date(a.at).toLocaleString('th-TH')}</td><td>{a.by}</td><td>{a.action}</td><td>{a.detail}</td><td>{a.ip}</td></tr>)}
      </tbody></table></div>
      <div className="warnbox">ข้อมูลส่วนบุคคลในระบบนี้มีเฉพาะชื่อผู้ใช้และ IP ของการเข้าใช้ — เก็บเท่าที่จำเป็นต่อความมั่นคงปลอดภัย (PDPA) และกำหนดนโยบายระยะเวลาเก็บ Audit log ของโรงงานเอง · ไฟล์เก็บใน DATA_DIR (ต้องผูก Volume เพื่อให้คงอยู่)</div>
    </div>
  );
}
