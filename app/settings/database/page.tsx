'use client';
import { useCallback, useEffect, useState } from 'react';
import { TokenBar } from '@/components/AdminToken';
import { useAuth } from '@/components/useAuth';
import '@/components/devices/devices.css';

type T = 'file' | 'postgres' | 'timescale' | 'mysql' | 'mssql';
interface TypeInfo { id: T; name: string; port: number; writable: boolean; note: string }
interface Cfg { type: T; host: string; port: number; database: string; user: string; ssl: boolean; schema: string; syncEnabled: boolean; hasPassword: boolean; envManaged: boolean; canStoreSecret: boolean }
interface Sink { active: boolean; ok: number; fail: number; lastOk: number | null; lastError: string | null; rows: number }
const ICON: Record<T, string> = { file: '🗂️', postgres: '🐘', timescale: '⏱️', mysql: '🐬', mssql: '🪟' };

export default function Page() {
  const auth = useAuth(); const { token, setToken } = auth; const ok = auth.can('admin');
  const [types, setTypes] = useState<TypeInfo[]>([]); const [cfg, setCfg] = useState<Cfg | null>(null); const [sink, setSink] = useState<Sink | null>(null); const [dir, setDir] = useState('');
  const [pw, setPw] = useState(''); const [err, setErr] = useState<string | null>(null); const [msg, setMsg] = useState<string | null>(null); const [test, setTest] = useState<{ ok: boolean; t: string } | null>(null); const [busy, setBusy] = useState(false);
  const H = useCallback(() => ({ 'content-type': 'application/json', ...(token ? { 'x-admin-token': token } : {}) }), [token]);
  const load = useCallback(async () => {
    const r = await fetch('/api/settings/db', { headers: H(), cache: 'no-store' }); const j = await r.json();
    if (!r.ok) { setErr(j.error); if (r.status === 401) setToken(''); return; }
    setErr(null); setTypes(j.types); setCfg(j.config); setSink(j.sink); setDir(j.dataDir);
  }, [H, setToken]);
  useEffect(() => { if (ok) void load(); else setCfg(null); }, [ok, load]);
  const set = (p: Partial<Cfg>) => setCfg((c) => (c ? { ...c, ...p } : c));
  const ti = types.find((t) => t.id === cfg?.type);
  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(null), 7000); };

  async function doTest() {
    if (!cfg) return; setTest({ ok: true, t: 'กำลังทดสอบ…' });
    const r = await fetch('/api/settings/db/test', { method: 'POST', headers: H(), body: JSON.stringify({ ...cfg, password: pw }) }); const j = await r.json();
    setTest(r.ok && j.ok ? { ok: true, t: `✅ ${j.detail}` } : { ok: false, t: `❌ ${j.error ?? 'ไม่สำเร็จ'}` });
  }
  async function save() {
    if (!cfg) return; setBusy(true);
    const r = await fetch('/api/settings/db', { method: 'PUT', headers: H(), body: JSON.stringify({ ...cfg, password: pw }) }); const j = await r.json(); setBusy(false);
    if (!r.ok) { setErr(j.error); return; }
    setErr(null); setPw(''); setCfg(j.config); setSink(j.sink); flash(j.persisted ? 'บันทึกการตั้งค่าแล้ว' : 'บันทึกในหน่วยความจำ แต่เขียนไฟล์ไม่ได้ (หายเมื่อ redeploy — ผูก Volume ที่ DATA_DIR หรือใช้ DATABASE_URL)');
  }
  async function backfill() {
    setBusy(true); const r = await fetch('/api/settings/db/sync', { method: 'POST', headers: H() }); const j = await r.json(); setBusy(false);
    if (!r.ok) { setErr(j.error); return; } setSink(j.sink); setErr(null);
    flash(j.ok ? `ส่งข้อมูลรายชั่วโมงขึ้นฐานข้อมูลแล้ว ${j.written}/${j.total} ชั่วโมง` : `ส่งไม่สำเร็จ: ${j.error}`);
  }

  return (
    <div className="page">
      <h1>เชื่อมต่อฐานข้อมูล</h1>
      <div className="lbl" style={{ marginBottom: 12 }}>เลือกว่าจะให้ระบบเก็บข้อมูลที่ไหน · ตั้งค่า Host / พอร์ต / ฐานข้อมูล / ผู้ใช้ แล้วกดทดสอบก่อนบันทึก</div>
      <TokenBar token={token} onChange={setToken} error={err} />
      {msg && <div className="note" style={{ marginTop: 10 }}>{msg}</div>}
      {cfg && (
        <div className="dm-form" style={{ marginTop: 14 }}>
          {cfg.envManaged && <div className="note" style={{ marginBottom: 12 }}>เซิร์ฟเวอร์ตั้ง <code>DATABASE_URL</code> ไว้ใน environment — ระบบใช้ค่านั้นก่อนเสมอ (ปลอดภัยกว่า เพราะไม่เก็บรหัสผ่านในไฟล์) ค่าในหน้านี้จะไม่มีผลกับการเชื่อมต่อจริงของ PostgreSQL</div>}
          <div className="dm-pre" role="radiogroup" aria-label="ชนิดฐานข้อมูล" style={{ marginTop: 0 }}>
            {types.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={cfg.type === t.id} onClick={() => set({ type: t.id, port: t.port || cfg.port })} style={cfg.type === t.id ? { color: '#fff', borderColor: '#00d9ff', background: 'rgba(0,217,255,.14)', boxShadow: '0 0 16px rgba(0,217,255,.25)' } : undefined}>
                {ICON[t.id]} {t.name.split(' (')[0]}
              </button>
            ))}
          </div>
          {ti && <div className="lbl" style={{ marginBottom: 12 }}>{ti.note}</div>}
          {cfg.type === 'file' ? (
            <div className="note">เก็บที่: <code>{dir}</code> · ข้อมูลทั้งหมด (อุปกรณ์ที่เพิ่ม, Alarm, ข้อมูลรายชั่วโมง, การอัปโหลด) อยู่ในโฟลเดอร์นี้ · บน Railway ต้องผูก Volume ไว้ที่ <code>DATA_DIR</code> ไม่เช่นนั้นข้อมูลหายเมื่อ redeploy</div>
          ) : (
            <>
              <div className="dm-grid">
                <label className="dm-f">Host / IP ของฐานข้อมูล<input value={cfg.host} onChange={(e) => set({ host: e.target.value })} placeholder="192.168.10.5" /></label>
                <label className="dm-f">พอร์ต<input type="number" value={cfg.port} onChange={(e) => set({ port: Number(e.target.value) })} /></label>
                <label className="dm-f">ชื่อฐานข้อมูล<input value={cfg.database} onChange={(e) => set({ database: e.target.value })} placeholder="factory_energy" /></label>
                <label className="dm-f">ผู้ใช้ (User)<input value={cfg.user} onChange={(e) => set({ user: e.target.value })} autoComplete="off" /></label>
                <label className="dm-f">รหัสผ่าน {cfg.hasPassword && <span style={{ color: '#00e5a0' }}>(บันทึกไว้แล้ว — เว้นว่างเพื่อใช้ค่าเดิม)</span>}<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" placeholder={cfg.hasPassword ? '••••••••' : ''} /></label>
                <label className="dm-f">Schema<input value={cfg.schema} onChange={(e) => set({ schema: e.target.value })} /></label>
              </div>
              <div className="dm-act" style={{ marginTop: 12 }}>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}><input type="checkbox" checked={cfg.ssl} onChange={(e) => set({ ssl: e.target.checked })} /> ใช้ SSL/TLS</label>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}><input type="checkbox" checked={cfg.syncEnabled} onChange={(e) => set({ syncEnabled: e.target.checked })} /> เปิดส่งข้อมูลรายชั่วโมงขึ้นฐานข้อมูลอัตโนมัติ</label>
              </div>
              {!cfg.canStoreSecret && <div className="dm-warn">⚠ เซิร์ฟเวอร์ยังไม่ได้ตั้ง ADMIN_TOKEN/SESSION_SECRET จึงเก็บรหัสผ่านแบบเข้ารหัสไม่ได้ — ให้ตั้งค่าเหล่านั้น หรือกำหนด <code>DATABASE_URL</code> ใน environment แทน</div>}
            </>
          )}
          <div className="dm-act">
            <button className="dm-b pri" disabled={busy} onClick={save}>{busy ? 'กำลังทำงาน…' : 'บันทึกการตั้งค่า'}</button>
            {cfg.type !== 'file' && <button className="dm-b" onClick={doTest}>ทดสอบการเชื่อมต่อ</button>}
            {test && <span className={`dm-res ${test.ok ? 'ok' : 'bad'}`}>{test.t}</span>}
          </div>
        </div>
      )}
      {cfg && sink && (cfg.type === 'postgres' || cfg.type === 'timescale' || cfg.envManaged) && (
        <div className="dm-form" style={{ marginTop: 14 }}>
          <h3 style={{ margin: '0 0 8px' }}>สถานะการส่งข้อมูลขึ้นฐานข้อมูล</h3>
          <div className="dm-grid">
            <div className="dm-f">สถานะ<b style={{ fontSize: 16, color: sink.active ? '#00e5a0' : '#94a3b8' }}>{sink.active ? 'เปิดใช้งาน' : 'ปิดอยู่'}</b></div>
            <div className="dm-f">ส่งสำเร็จ / ล้มเหลว<b style={{ fontSize: 16, color: '#e8eef8' }}>{sink.ok} / {sink.fail}</b></div>
            <div className="dm-f">จำนวนแถวที่เขียน (นับตั้งแต่รีสตาร์ท)<b style={{ fontSize: 16, color: '#e8eef8' }}>{sink.rows}</b></div>
            <div className="dm-f">ส่งสำเร็จล่าสุด<b style={{ fontSize: 14, color: '#e8eef8' }}>{sink.lastOk ? new Date(sink.lastOk).toLocaleString('th-TH') : '—'}</b></div>
          </div>
          {sink.lastError && <div className="dm-res bad" style={{ marginTop: 10 }}>ข้อผิดพลาดล่าสุด: {sink.lastError}</div>}
          <div className="dm-act"><button className="dm-b" disabled={busy || !sink.active} onClick={backfill}>ส่งข้อมูลย้อนหลังที่เก็บไว้ขึ้นฐานข้อมูลตอนนี้</button></div>
          <div className="lbl" style={{ marginTop: 10 }}>ระบบสร้างตาราง <code>{cfg.schema}.energy_hourly</code> ให้เอง (ค่าเฉลี่ย kW รายชั่วโมงของ Load / Grid / Solar) และเขียนเมื่อขึ้นชั่วโมงใหม่ · ข้อมูลที่ติดป้ายจำลอง (is_mock) จะถูกทำเครื่องหมายไว้ในตาราง · ส่วนอื่น (อุปกรณ์ที่เพิ่ม, Alarm, ผู้ใช้) ยังเก็บเป็นไฟล์ใน DATA_DIR</div>
        </div>
      )}
      <div className="note" style={{ marginTop: 14 }}>
        ⚠ ความปลอดภัย: ใช้บัญชีฐานข้อมูลเฉพาะแอปนี้ สิทธิ์เท่าที่จำเป็น (สร้าง/เขียนตารางใน schema ที่กำหนด) · ห้ามใช้บัญชี admin/superuser · อย่าเปิดพอร์ตฐานข้อมูลออกอินเทอร์เน็ต · รหัสผ่านถูกเข้ารหัสบนเซิร์ฟเวอร์และไม่ถูกส่งกลับมาที่เบราว์เซอร์ · ถ้ารันบน Railway จะต่อ DB ภายในโรงงานไม่ได้ ให้ใช้ DB ที่เข้าถึงได้จากภายนอกอย่างปลอดภัย (เช่น Railway PostgreSQL) หรือรันระบบบน Local server
      </div>
    </div>
  );
}
