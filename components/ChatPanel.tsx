'use client';
import { useEffect, useRef, useState } from 'react';
import { TokenBar, useAdminToken } from '@/components/AdminToken';

interface Msg { role: 'user' | 'assistant'; content: string; llm?: boolean; provider?: string }
export const CHAT_SUGGEST = ['สรุปสถานะโรงงานตอนนี้', 'ตอนนี้มีอะไรผิดปกติหรือต้องระวังบ้าง', 'ค่าใช้จ่ายเดือนนี้เป็นอย่างไร แนวโน้มมากหรือน้อยลง', 'ประสิทธิภาพ Boiler เป็นอย่างไร ควรปรับปรุงอะไร', 'ค่าคาร์บอนเดือนที่แล้วเท่าไร มาจากอะไรมากสุด', 'อุปกรณ์ Modbus ตัวไหนออฟไลน์'];

/** แสดง **ตัวหนา** แบบง่าย โดยไม่ใช้ HTML ดิบ (กัน XSS) */
const Rich = ({ text }: { text: string }) => (
  <>{text.split('\n').map((ln, i) => <div key={i} style={{ minHeight: '1em' }}>{ln.split(/(\*\*[^*]+\*\*)/g).map((p, j) => p.startsWith('**') && p.endsWith('**') ? <b key={j}>{p.slice(2, -2)}</b> : <span key={j}>{p}</span>)}</div>)}</>
);

/** UI แชต AI ที่ใช้ซ้ำได้ (หน้า /chat และหน้า /ai) — เรียก /api/chat เดิม ต้องใส่รหัสผู้ดูแล/มีสิทธิ์ตามเดิม
 *  showMode: แสดงว่าคำตอบมาจาก LLM หรือจากกฎ (ใช้ธง `llm` จาก API) */
export default function ChatPanel({ suggestions = CHAT_SUGGEST, showMode = false }: { suggestions?: string[]; showMode?: boolean }) {
  const [token, setToken] = useAdminToken();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [llm, setLlm] = useState<boolean | null>(null);
  const [info, setInfo] = useState<{ local?: boolean; anthropic?: boolean; localModel?: string | null } | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!token) return;
    void fetch('/api/chat', { headers: { 'x-admin-token': token } }).then(async (r) => {
      const j = await r.json(); if (!r.ok) { setErr(j.error); if (r.status === 401) setToken(''); } else { setErr(null); setLlm(j.llm); setInfo(j); }
    });
  }, [token, setToken]);
  useEffect(() => { if (msgs.length || busy) end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);

  async function ask(text: string) {
    if (!text.trim() || busy) return;
    const next = [...msgs, { role: 'user' as const, content: text.trim() }];
    setMsgs(next); setQ(''); setBusy(true); setErr(null);
    try {
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-token': token }, body: JSON.stringify({ messages: next.map(({ role, content }) => ({ role, content })) }) });
      const j = await r.json();
      if (!r.ok) { setErr(j.error ?? 'เกิดข้อผิดพลาด'); if (r.status === 401) setToken(''); }
      else setMsgs([...next, { role: 'assistant', content: j.text, llm: !!j.llm, provider: j.provider }]);
    } catch { setErr('ติดต่อเซิร์ฟเวอร์ไม่ได้'); } finally { setBusy(false); }
  }

  return (
    <>
      <TokenBar token={token} onChange={setToken} error={err} />
      {showMode && token && llm !== null && (
        <div className="chat-mode" style={{ marginTop: 10 }}>
          <span className={`ds-chip ${llm ? 'ai' : 'warn'}`}>{llm ? `LLM${info?.local ? ` (Local${info.localModel ? ` · ${info.localModel}` : ''})` : info?.anthropic ? ' (Claude API)' : ''}` : 'กฎ (rule-based) — ไม่ใช่ LLM'}</span>
        </div>
      )}
      {token && llm === false && <div className="note" style={{ marginTop: 10 }}>ยังไม่ได้ตั้ง LLM (Local: LLM_BASE_URL+LLM_MODEL หรือ Claude: ANTHROPIC_API_KEY) บนเซิร์ฟเวอร์ — จะตอบเป็นสรุปจากกฎของระบบ ไม่ใช่ AI</div>}
      <div className="note" style={{ margin: '10px 0' }}>ข้อมูลที่ส่งให้ AI มีเฉพาะตัวเลขสรุปของโรงงาน · คำตอบเป็น "ข้อเสนอแนะ" ไม่แทนการตรวจหน้างาน · ⚠ ห้ามปิด/ข้าม Alarm หรือ Interlock ความปลอดภัย และงานไอน้ำ/ไฟฟ้า/ลมอัดต้องทำตาม LOTO และ Permit to Work</div>

      {token && (
        <>
          <div className="chatbox card">
            {msgs.length === 0 && (
              <div className="chips">{suggestions.map((s) => <button key={s} className="chip2" onClick={() => void ask(s)}>{s}</button>)}</div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={`bubble ${m.role}`}>
                <Rich text={m.content} />
                {showMode && m.role === 'assistant' && <div style={{ marginTop: 6 }}><span className={`ds-chip ${m.llm ? 'ai' : 'warn'}`}>{m.llm ? `LLM${m.provider ? ` · ${m.provider}` : ''}` : 'กฎ (rule-based)'}</span></div>}
              </div>
            ))}
            {busy && <div className="bubble assistant"><span className="lbl">กำลังวิเคราะห์ข้อมูล…</span></div>}
            <div ref={end} />
          </div>
          <form className="askbar" onSubmit={(e) => { e.preventDefault(); void ask(q); }}>
            <input className="inp" value={q} onChange={(e) => setQ(e.target.value)} placeholder="พิมพ์คำถาม เช่น ทำไมไอน้ำใช้เพิ่มขึ้น?" maxLength={500} />
            <button className="btn" disabled={busy || !q.trim()} type="submit">ส่ง</button>
            {msgs.length > 0 && <button className="btn ghost" type="button" onClick={() => setMsgs([])}>ล้าง</button>}
          </form>
        </>
      )}
    </>
  );
}
