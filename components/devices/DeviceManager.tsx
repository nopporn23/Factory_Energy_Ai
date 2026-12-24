'use client';
import { useCallback, useEffect, useState } from 'react';
import { TokenBar } from '@/components/AdminToken';
import { useAuth } from '@/components/useAuth';
import { UTILITIES } from '@/lib/utilities';
import './devices.css';

interface Row { id: string; utility: string; name: string; host: string; port: number; unit: number; builtin: boolean; disabled: boolean; fields: number; edited: boolean }
interface Fld { key: string; label: string; unit: string; dec: number; reg: { addr: number; fc: 3 | 4; type: 'f32' | 'u16' | 'i16' | 'u32'; scale?: number; wordSwap?: boolean } }
interface Form { id: string; utility: string; name: string; host: string; port: number; unit: number; fields: Fld[]; builtin: boolean; isNew: boolean }
const F = (key: string, label: string, unit: string, dec: number, addr: number): Fld => ({ key, label, unit, dec, reg: { addr, fc: 3, type: 'f32' } });
const PRESETS: { name: string; utility: string; prefix: string; fields: Fld[] }[] = [
  { name: 'มิเตอร์ไฟฟ้า', utility: 'electric', prefix: 'EM', fields: [F('kw', 'กำลังไฟฟ้า', 'kW', 1, 0), F('kwh', 'พลังงานสะสม', 'kWh', 0, 2), F('v', 'แรงดัน', 'V', 1, 4), F('a', 'กระแส', 'A', 1, 6), F('pf', 'Power Factor', '', 2, 8), F('hz', 'ความถี่', 'Hz', 2, 10)] },
  { name: 'Inverter Solar', utility: 'solar', prefix: 'PV', fields: [F('kw', 'กำลังผลิต', 'kW', 1, 0), F('kwh', 'ผลิตสะสม', 'kWh', 0, 2)] },
  { name: 'มิเตอร์น้ำ', utility: 'water', prefix: 'WM', fields: [F('flow', 'อัตราการไหล', 'm³/h', 1, 0), F('total', 'ปริมาณสะสม', 'm³', 0, 2)] },
  { name: 'มิเตอร์ไอน้ำ', utility: 'steam', prefix: 'SM', fields: [F('flow', 'อัตราไอน้ำ', 't/h', 2, 0), F('total', 'ไอน้ำสะสม', 't', 0, 2), F('pressure', 'ความดัน', 'bar', 2, 4), F('temp', 'อุณหภูมิ', '°C', 1, 6)] },
  { name: 'มิเตอร์ลมอัด', utility: 'air', prefix: 'AM', fields: [F('flow', 'อัตราการไหล', 'Nm³/min', 1, 0), F('total', 'ปริมาณสะสม', 'Nm³', 0, 2), F('pressure', 'ความดัน', 'bar', 2, 4)] },
  { name: 'กำหนดเอง (1 ค่า)', utility: 'electric', prefix: 'DV', fields: [{ key: 'value', label: 'ค่า', unit: '', dec: 1, reg: { addr: 0, fc: 3, type: 'u16' } }] },
];
const blank = (): Form => ({ id: '', utility: 'electric', name: '', host: '', port: 502, unit: 1, fields: PRESETS[0].fields.map((f) => ({ ...f, reg: { ...f.reg } })), builtin: false, isNew: true });

export default function DeviceManager({ onChanged }: { onChanged?: () => void }) {
  const auth = useAuth(); const { token, setToken } = auth; const ok = auth.can('admin');
  const [rows, setRows] = useState<Row[]>([]); const [source, setSource] = useState(''); const [custom, setCustom] = useState<{ id: string; fields: Fld[] }[]>([]);
  const [err, setErr] = useState<string | null>(null); const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null); const [tests, setTests] = useState<Record<string, { ok: boolean; t: string }>>({}); const [busy, setBusy] = useState(false);
  const H = useCallback(() => ({ 'content-type': 'application/json', ...(token ? { 'x-admin-token': token } : {}) }), [token]);

  const load = useCallback(async () => {
    const r = await fetch('/api/devices/manage', { headers: H(), cache: 'no-store' }); const j = await r.json();
    if (!r.ok) { setErr(j.error); if (r.status === 401) setToken(''); return; }
    setErr(null); setRows(j.devices); setSource(j.source); setCustom(j.custom);
  }, [H, setToken]);
  useEffect(() => { if (ok) void load(); else setRows([]); }, [ok, load]);

  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(null), 6000); };
  const edit = (r: Row) => setForm({ id: r.id, utility: r.utility, name: r.name, host: r.host, port: r.port, unit: r.unit, fields: custom.find((c) => c.id === r.id)?.fields ?? [], builtin: r.builtin, isNew: false });
  const upd = (p: Partial<Form>) => setForm((f) => (f ? { ...f, ...p } : f));
  const updF = (i: number, p: Partial<Fld>, rp?: Partial<Fld['reg']>) => setForm((f) => f && { ...f, fields: f.fields.map((x, k) => (k === i ? { ...x, ...p, reg: { ...x.reg, ...rp } } : x)) });

  async function testRow(key: string, f: Form, fl?: Fld) {
    setTests((t) => ({ ...t, [key]: { ok: true, t: 'กำลังทดสอบ…' } }));
    const reg = fl?.reg ?? { addr: 0, fc: 3, type: 'u16' as const };
    const r = await fetch('/api/devices/test', { method: 'POST', headers: H(), body: JSON.stringify({ host: f.host, port: f.port, unit: f.unit, ...reg }) });
    const j = await r.json();
    setTests((t) => ({ ...t, [key]: r.ok && j.ok ? { ok: true, t: `✅ เชื่อมต่อได้ ${j.ms} ms · ค่าที่อ่านได้ = ${Number(j.value).toFixed(3)} (raw 0x${j.raw})` } : { ok: false, t: `❌ ${j.error ?? 'ทดสอบไม่สำเร็จ'}` } }));
  }
  async function save() {
    if (!form) return; setBusy(true);
    const r = await fetch('/api/devices/manage', { method: 'POST', headers: H(), body: JSON.stringify(form) }); const j = await r.json(); setBusy(false);
    if (!r.ok) { setErr(j.error); return; }
    setErr(null); setForm(null); flash(j.persisted ? `บันทึก ${j.id} แล้ว — ระบบจะเริ่มอ่านในรอบถัดไป (เมื่อ DATA_SOURCE=modbus)` : `บันทึก ${j.id} ในหน่วยความจำแล้ว แต่เขียนไฟล์ไม่ได้ (หายเมื่อ redeploy — ผูก Volume ที่ DATA_DIR)`);
    await load(); onChanged?.();
  }
  async function act(id: string, action: 'disable' | 'enable' | 'reset') {
    await fetch('/api/devices/manage', { method: 'PATCH', headers: H(), body: JSON.stringify({ id, action }) }); await load(); onChanged?.();
  }
  async function del(id: string) {
    if (!confirm(`ลบอุปกรณ์ ${id} ?`)) return;
    const r = await fetch(`/api/devices/manage?id=${encodeURIComponent(id)}`, { method: 'DELETE', headers: H() }); const j = await r.json();
    if (!r.ok) { setErr(j.error); return; } await load(); onChanged?.();
  }
  const pick = (p: typeof PRESETS[number]) => upd({ utility: p.utility, fields: p.fields.map((f) => ({ ...f, reg: { ...f.reg } })), id: form?.id || `${p.prefix}-` });

  return (
    <section className="dm" aria-label="จัดการการเชื่อมต่ออุปกรณ์">
      <div className="dm-head">
        <h2>จัดการการเชื่อมต่ออุปกรณ์</h2>
        {ok && <button className="dm-add" onClick={() => setForm(blank())}>＋ เพิ่มการเชื่อมต่ออุปกรณ์</button>}
      </div>
      {!ok && <TokenBar token={token} onChange={setToken} error={err} />}
      {ok && err && <div className="note" style={{ borderColor: 'var(--crit)' }}>{err}</div>}
      {msg && <div className="note">{msg}</div>}
      {source === 'mock' && ok && <div className="note">ตอนนี้เซิร์ฟเวอร์อยู่โหมดข้อมูลจำลอง (DATA_SOURCE=mock) — บันทึกรายการได้ แต่ระบบจะเริ่มอ่านอุปกรณ์จริงเมื่อตั้ง DATA_SOURCE=modbus บน Local server ในโรงงาน · ปุ่ม “ทดสอบ” ยิงจากเซิร์ฟเวอร์ จึงต้องอยู่ในเครือข่ายเดียวกับอุปกรณ์</div>}

      {form && (
        <div className="dm-form">
          <h3 style={{ margin: '0 0 4px' }}>{form.isNew ? 'เพิ่มอุปกรณ์ใหม่' : `แก้ไข ${form.id}`}{form.builtin && <span className="dm-tag ed">อุปกรณ์เดิมของระบบ — แก้ได้เฉพาะชื่อ/IP/พอร์ต/Unit ID</span>}</h3>
          {form.isNew && <div className="dm-pre">{PRESETS.map((p) => <button key={p.name} type="button" onClick={() => pick(p)}>{p.name}</button>)}</div>}
          <div className="dm-grid">
            <label className="dm-f">รหัสอุปกรณ์<input value={form.id} disabled={!form.isNew} onChange={(e) => upd({ id: e.target.value.toUpperCase() })} placeholder="เช่น EM-09" /></label>
            <label className="dm-f">ชื่ออุปกรณ์<input value={form.name} onChange={(e) => upd({ name: e.target.value })} placeholder="เช่น เครื่องบด Mill 2" /></label>
            <label className="dm-f">ประเภทระบบ<select value={form.utility} disabled={!form.isNew} onChange={(e) => upd({ utility: e.target.value })}>{UTILITIES.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
            <label className="dm-f">IP / Hostname<input value={form.host} onChange={(e) => upd({ host: e.target.value })} placeholder="192.168.10.60" inputMode="decimal" /></label>
            <label className="dm-f">พอร์ต<input type="number" value={form.port} onChange={(e) => upd({ port: Number(e.target.value) })} /></label>
            <label className="dm-f">Unit (Slave) ID<input type="number" value={form.unit} onChange={(e) => upd({ unit: Number(e.target.value) })} /></label>
          </div>
          {!form.builtin && (
            <div className="dm-fields">
              <table>
                <thead><tr><th>key</th><th>ชื่อค่า</th><th>หน่วย</th><th>ทศนิยม</th><th>Address</th><th>FC</th><th>ชนิด</th><th>scale</th><th>wordSwap</th><th></th><th></th></tr></thead>
                <tbody>
                  {form.fields.map((fl, i) => (
                    <tr key={i}>
                      <td><input value={fl.key} onChange={(e) => updF(i, { key: e.target.value })} aria-label="key" /></td>
                      <td><input value={fl.label} onChange={(e) => updF(i, { label: e.target.value })} aria-label="ชื่อค่า" /></td>
                      <td><input value={fl.unit} onChange={(e) => updF(i, { unit: e.target.value })} style={{ width: 70 }} aria-label="หน่วย" /></td>
                      <td><input type="number" min={0} max={4} value={fl.dec} onChange={(e) => updF(i, { dec: Number(e.target.value) })} style={{ width: 60 }} aria-label="ทศนิยม" /></td>
                      <td><input type="number" value={fl.reg.addr} onChange={(e) => updF(i, {}, { addr: Number(e.target.value) })} style={{ width: 84 }} aria-label="address" /></td>
                      <td><select value={fl.reg.fc} onChange={(e) => updF(i, {}, { fc: Number(e.target.value) as 3 | 4 })} aria-label="function code"><option value={3}>03</option><option value={4}>04</option></select></td>
                      <td><select value={fl.reg.type} onChange={(e) => updF(i, {}, { type: e.target.value as Fld['reg']['type'] })} aria-label="ชนิดข้อมูล"><option value="f32">f32</option><option value="u16">u16</option><option value="i16">i16</option><option value="u32">u32</option></select></td>
                      <td><input type="number" step="any" value={fl.reg.scale ?? ''} placeholder="1" onChange={(e) => updF(i, {}, { scale: e.target.value === '' ? undefined : Number(e.target.value) })} style={{ width: 70 }} aria-label="scale" /></td>
                      <td style={{ textAlign: 'center' }}><input type="checkbox" checked={!!fl.reg.wordSwap} onChange={(e) => updF(i, {}, { wordSwap: e.target.checked })} style={{ width: 18, height: 18 }} aria-label="wordSwap" /></td>
                      <td><button type="button" className="dm-mini" onClick={() => testRow(`f${i}`, form, fl)}>ทดสอบ</button></td>
                      <td><button type="button" className="x" onClick={() => upd({ fields: form.fields.filter((_, k) => k !== i) })} aria-label="ลบแถว">✕</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button type="button" className="dm-mini" style={{ marginTop: 8 }} onClick={() => upd({ fields: [...form.fields, { key: `v${form.fields.length + 1}`, label: 'ค่าใหม่', unit: '', dec: 1, reg: { addr: 0, fc: 3, type: 'u16' } }] })}>＋ เพิ่มค่าที่อ่าน</button>
              {Object.entries(tests).filter(([k]) => k.startsWith('f')).map(([k, t]) => <div key={k} className={`dm-res ${t.ok ? 'ok' : 'bad'}`} style={{ marginTop: 6 }}>แถว {Number(k.slice(1)) + 1}: {t.t}</div>)}
            </div>
          )}
          <div className="dm-act">
            <button type="button" className="dm-b pri" disabled={busy} onClick={save}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
            <button type="button" className="dm-b" onClick={() => testRow('conn', form, form.fields[0])}>ทดสอบการเชื่อมต่อ</button>
            <button type="button" className="dm-b" onClick={() => setForm(null)}>ยกเลิก</button>
            {tests.conn && <span className={`dm-res ${tests.conn.ok ? 'ok' : 'bad'}`}>{tests.conn.t}</span>}
          </div>
          <div className="dm-warn">⚠ ความปลอดภัย: ระบบนี้ <b>อ่านค่าอย่างเดียว</b> ไม่เขียน/สั่งอุปกรณ์ · ตรวจ register address/ชนิดข้อมูล/scale กับ datasheet ของรุ่นนั้นก่อน (ห้ามเดา) · อย่าเปิดพอร์ต 502 ออกอินเทอร์เน็ต · Modbus ไม่มีการยืนยันตัวตน ใช้ใน VLAN ควบคุมเท่านั้น</div>
        </div>
      )}

      {ok && (
        <details className="dm-det">
          <summary>รายการอุปกรณ์ทั้งหมดและการตั้งค่า IP ({rows.length})</summary>
        <div className="dm-list">
          <table>
            <thead><tr><th>รหัส</th><th>ชื่อ</th><th>ระบบ</th><th>IP : พอร์ต</th><th>Unit</th><th>ค่า</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={r.disabled ? 'off' : ''}>
                  <td><b>{r.id}</b>{!r.builtin && <span className="dm-tag new">เพิ่มเอง</span>}{r.edited && <span className="dm-tag ed">แก้ไข</span>}{r.disabled && <span className="dm-tag">ปิดใช้งาน</span>}</td>
                  <td>{r.name}</td><td>{UTILITIES.find((u) => u.id === r.utility)?.short ?? r.utility}</td>
                  <td><code>{r.host}:{r.port}</code></td><td>{r.unit}</td><td>{r.fields}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button className="dm-mini" onClick={() => edit(r)}>แก้ไข</button>
                    <button className="dm-mini" onClick={() => act(r.id, r.disabled ? 'enable' : 'disable')}>{r.disabled ? 'เปิดใช้' : 'ปิดใช้'}</button>
                    {r.edited && <button className="dm-mini" onClick={() => act(r.id, 'reset')}>คืนค่าเดิม</button>}
                    {!r.builtin && <button className="dm-mini" style={{ color: '#ff4757' }} onClick={() => del(r.id)}>ลบ</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </details>
      )}
    </section>
  );
}
