'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function Inner() {
  const router = useRouter(); const next = useSearchParams().get('next') || '/';
  const [me, setMe] = useState<{ sessionsEnabled: boolean; usersExist: boolean; authRequired: boolean } | null>(null);
  const [u, setU] = useState(''); const [p, setP] = useState(''); const [tok, setTok] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { void fetch('/api/auth/me', { cache: 'no-store' }).then((r) => r.json()).then(setMe); }, []);
  const setup = me && me.sessionsEnabled && !me.usersExist;
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      if (setup) { // สร้างผู้ดูแลคนแรกด้วย ADMIN_TOKEN
        const r = await fetch('/api/users', { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-token': tok }, body: JSON.stringify({ username: u, password: p, role: 'admin' }) });
        const j = await r.json(); if (!r.ok) throw new Error(j.error);
      }
      const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: u, password: p }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      router.push(next); router.refresh();
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="page" style={{ maxWidth: 440 }}>
      <h1>{setup ? 'สร้างผู้ดูแลคนแรก' : 'เข้าสู่ระบบ'}</h1>
      {me && !me.sessionsEnabled && <div className="warnbox">ยังไม่ได้ตั้ง <code>ADMIN_TOKEN</code> (หรือ <code>SESSION_SECRET</code>) บนเซิร์ฟเวอร์ — ระบบล็อกอินยังปิดอยู่</div>}
      {setup && <div className="note">ยังไม่มีผู้ใช้ในระบบ — กรอกรหัสผู้ดูแลเซิร์ฟเวอร์ (ADMIN_TOKEN) และตั้งชื่อ/รหัสผ่านของผู้ดูแลคนแรก (รหัสผ่านอย่างน้อย 10 ตัวอักษร)</div>}
      <form className="card loginf" onSubmit={(e) => void submit(e)}>
        {setup && <label>รหัสผู้ดูแลเซิร์ฟเวอร์ (ADMIN_TOKEN)<input className="inp" type="password" autoComplete="off" value={tok} onChange={(e) => setTok(e.target.value)} /></label>}
        <label>ชื่อผู้ใช้<input className="inp" autoComplete="username" value={u} onChange={(e) => setU(e.target.value)} /></label>
        <label>รหัสผ่าน<input className="inp" type="password" autoComplete={setup ? 'new-password' : 'current-password'} value={p} onChange={(e) => setP(e.target.value)} /></label>
        {err && <div style={{ color: 'var(--crit)', fontSize: 13 }}>✖ {err}</div>}
        <button className="btn" disabled={busy || !u || !p} style={{ textAlign: 'center' }}>{busy ? 'กำลังดำเนินการ…' : setup ? 'สร้างและเข้าสู่ระบบ' : 'เข้าสู่ระบบ'}</button>
      </form>
      <div className="lbl" style={{ marginTop: 10 }}>สิทธิ์: viewer = ดูอย่างเดียว · operator = อัปโหลดข้อมูล/บันทึก PM · admin = จัดการผู้ใช้/ล้างข้อมูล · ทุกการเข้าสู่ระบบและการเปลี่ยนแปลงถูกบันทึก Audit log</div>
    </div>
  );
}
export default function Page() { return <Suspense><Inner /></Suspense>; }
