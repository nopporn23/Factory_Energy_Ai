'use client';
import { useRef, useState } from 'react';
import { parseFile, type Row } from './parseFile';

export interface UploadAuth { headers: () => Record<string, string> }
/** การ์ดอัปโหลด: เลือก/ลากไฟล์ → ตรวจตัวอย่าง → กดยืนยัน (CSV หรือ Excel .xlsx) */
export default function UploadCard({ kind, title, desc, cols, auth, onDone, accent = '#38bdf8' }: { kind: string; title: string; desc: string; cols: string; auth: UploadAuth; onDone?: () => void; accent?: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [name, setName] = useState(''); const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; errs?: string[] } | null>(null);
  const [drag, setDrag] = useState(false); const inp = useRef<HTMLInputElement>(null);

  async function pick(f: File | undefined) {
    if (!f) return; setMsg(null); setRows(null); setName(f.name);
    try { const r = await parseFile(f); if (!r.length) throw new Error('ไม่พบแถวข้อมูล (ต้องมีหัวคอลัมน์ในแถวแรก)'); setRows(r); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  }
  async function send() {
    if (!rows) return; setBusy(true); setMsg(null);
    try {
      let acc = 0, rej = 0; const errs: string[] = []; let note = '';
      for (let i = 0; i < rows.length; i += 5000) {
        const res = await fetch('/api/data/upload', { method: 'POST', headers: { 'content-type': 'application/json', ...auth.headers() }, body: JSON.stringify({ kind, rows: rows.slice(i, i + 5000), filename: name }) });
        const j = await res.json(); if (!res.ok) throw new Error(j.error ?? `HTTP ${res.status}`);
        acc += j.accepted; rej += j.rejected; errs.push(...(j.errors ?? [])); if (j.note) note = j.note;
      }
      setMsg({ ok: rej === 0, text: `บันทึกแล้ว ${acc} แถว${rej ? ` · ข้าม ${rej} แถว` : ''}${note ? ` · ${note}` : ''}`, errs: errs.slice(0, 10) });
      setRows(null); setName(''); if (inp.current) inp.current.value = ''; onDone?.();
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  }
  const head = rows ? Object.keys(rows[0]).slice(0, 8) : [];
  return (
    <div className="card upc" style={{ ['--c' as string]: accent }}>
      <div className="upt"><b>{title}</b><a className="btn ghost sm" href={`/api/data/template?kind=${kind}`}>⬇ เทมเพลต CSV</a></div>
      <div className="lbl">{desc}</div>
      <div className="lbl cols">คอลัมน์: <code>{cols}</code></div>
      <div className={`drop ${drag ? 'on' : ''}`} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); void pick(e.dataTransfer.files[0]); }} onClick={() => inp.current?.click()}>
        <input ref={inp} type="file" accept=".csv,.txt,.xlsx" hidden onChange={(e) => void pick(e.target.files?.[0])} />
        {name ? <>📄 {name}</> : <>📂 แตะเพื่อเลือกไฟล์ หรือวางไฟล์ที่นี่<br /><small>CSV หรือ Excel (.xlsx)</small></>}
      </div>
      {rows && (
        <div className="prev">
          <div className="lbl">พบ {rows.length.toLocaleString('th-TH')} แถว · ตัวอย่าง 3 แถวแรก</div>
          <div style={{ overflowX: 'auto' }}><table className="devtbl"><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.slice(0, 3).map((r, i) => <tr key={i}>{head.map((h) => <td key={h}>{String(r[h] ?? '')}</td>)}</tr>)}</tbody></table></div>
          <button className="btn" disabled={busy} onClick={() => void send()}>{busy ? 'กำลังบันทึก…' : `✔ ยืนยันอัปโหลด ${rows.length} แถว`}</button>
        </div>
      )}
      {msg && <div className="lbl" style={{ color: msg.ok ? 'var(--ok)' : 'var(--crit)', marginTop: 8 }}>{msg.ok ? '✔ ' : '✖ '}{msg.text}{msg.errs?.map((e) => <div key={e}>• {e}</div>)}</div>}
    </div>
  );
}
