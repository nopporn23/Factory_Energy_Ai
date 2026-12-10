'use client';
import { useCallback, useEffect, useState } from 'react';
import { TokenBar } from '@/components/AdminToken';
import { useAuth } from '@/components/useAuth';
import PushCard from '@/components/PushCard';

type Ch = 'line' | 'telegram' | 'email';
interface S { enabled: Record<Ch, boolean>; recipients: Record<Ch, string>; minLevel: 'warn' | 'crit'; cooldownMin: number; notifyRecovery: boolean }
const INFO: Record<Ch, { name: string; env: string; to: string; ph: string; help: string }> = {
  line: { name: 'LINE', env: 'LINE_CHANNEL_TOKEN', to: 'LINE User ID / Group ID', ph: 'Uxxxxxxxx...', help: 'สร้าง LINE Official Account + Messaging API แล้วออก Channel access token (long-lived) · ผู้รับต้องเพิ่มบอทเป็นเพื่อน/เข้ากลุ่มก่อน · LINE Notify เดิมปิดให้บริการแล้ว จึงใช้ Messaging API' },
  telegram: { name: 'Telegram', env: 'TELEGRAM_BOT_TOKEN', to: 'Chat ID', ph: '-100123456789', help: 'สร้างบอทกับ @BotFather ได้ Bot token · เพิ่มบอทเข้ากลุ่มแล้วหา Chat ID (กลุ่มมักขึ้นต้นด้วย -)' },
  email: { name: 'Email (SMTP)', env: 'SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM', to: 'อีเมลผู้รับ (คั่นด้วย , )', ph: 'a@company.com, b@company.com', help: 'ใช้ SMTP ของบริษัท/Gmail App Password/บริการส่งอีเมลอื่น · พอร์ต 465 = SSL, 587 = STARTTLS' },
};

export default function Page() {
  const auth = useAuth(); const { token, setToken } = auth; const ok = auth.can('admin');
  const [s, setS] = useState<S | null>(null);
  const [cfg, setCfg] = useState<Record<Ch, boolean> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [tests, setTests] = useState<Partial<Record<Ch, string>>>({});
  const H = useCallback(() => ({ 'content-type': 'application/json', ...(token ? { 'x-admin-token': token } : {}) }), [token]);

  useEffect(() => {
    if (!ok) { setS(null); return; }
    void fetch('/api/notify', { headers: H() }).then(async (r) => {
      const j = await r.json();
      if (!r.ok) { setErr(j.error); if (r.status === 401) setToken(''); return; }
      setErr(null); setS(j.settings); setCfg(j.configured);
    });
  }, [ok, token, setToken, H]);

  async function save() {
    if (!s) return;
    const r = await fetch('/api/notify', { method: 'PUT', headers: H(), body: JSON.stringify(s) });
    const j = await r.json();
    if (!r.ok) { setErr(j.error); return; }
    setS(j.settings); setCfg(j.configured);
    setMsg(j.persisted ? 'บันทึกแล้ว' : 'บันทึกในหน่วยความจำแล้ว แต่เขียนไฟล์ไม่ได้ (ค่าจะหายเมื่อ redeploy — ผูก Volume ที่ DATA_DIR)');
    setTimeout(() => setMsg(null), 6000);
  }
  async function test(ch: Ch) {
    setTests((t) => ({ ...t, [ch]: 'กำลังส่ง…' }));
    await save();
    const r = await fetch('/api/notify/test', { method: 'POST', headers: H(), body: JSON.stringify({ channel: ch }) });
    const j = await r.json();
    setTests((t) => ({ ...t, [ch]: r.ok ? `${j.ok ? '✅' : '❌'} ${j.detail}` : `❌ ${j.error}` }));
  }

  return (
    <div className="page">
      <h1>ตั้งค่าการแจ้งเตือน</h1>
      <div className="lbl" style={{ marginBottom: 12 }}>ส่งแจ้งเตือนเมื่อมี Alert ใหม่ / อุปกรณ์ Offline / กลับสู่ปกติ ผ่าน LINE, Telegram และ Email</div>
      <TokenBar token={token} onChange={setToken} error={err} />
      <PushCard />
      {s && cfg && (
        <>
          {msg && <div className="note" style={{ marginTop: 10 }}>{msg}</div>}
          <div className="grid kpis" style={{ marginTop: 14, alignItems: 'start' }}>
            {(Object.keys(INFO) as Ch[]).map((ch) => (
              <div className="card" key={ch}>
                <div className="mhead"><b style={{ color: 'var(--tx)' }}>{INFO[ch].name}</b>
                  <span className={`chip ${cfg[ch] ? 'ok' : 'alert'}`} style={{ marginLeft: 'auto' }}>{cfg[ch] ? 'ตั้งค่า env แล้ว' : 'ยังไม่ตั้ง env'}</span></div>
                <label className="row"><input type="checkbox" checked={s.enabled[ch]} onChange={(e) => setS({ ...s, enabled: { ...s.enabled, [ch]: e.target.checked } })} /> เปิดใช้งานช่องทางนี้</label>
                <div className="lbl" style={{ marginTop: 8 }}>{INFO[ch].to}</div>
                <input className="inp" style={{ width: '100%' }} value={s.recipients[ch]} placeholder={INFO[ch].ph} onChange={(e) => setS({ ...s, recipients: { ...s.recipients, [ch]: e.target.value } })} />
                <div className="lbl" style={{ marginTop: 8 }}>ตัวแปร env บน Railway: <code>{INFO[ch].env}</code></div>
                <div className="lbl" style={{ marginTop: 4 }}>{INFO[ch].help}</div>
                <button className="btn ghost" style={{ marginTop: 10 }} onClick={() => void test(ch)}>ส่งข้อความทดสอบ</button>
                {tests[ch] && <div className="lbl" style={{ marginTop: 6 }}>{tests[ch]}</div>}
              </div>
            ))}
          </div>
          <div className="card" style={{ marginTop: 14 }}>
            <div className="lbl">เงื่อนไขการแจ้ง</div>
            <label className="row">ระดับขั้นต่ำ:
              <select className="inp" value={s.minLevel} onChange={(e) => setS({ ...s, minLevel: e.target.value as S['minLevel'] })}>
                <option value="warn">เตือน (warn) และวิกฤต (crit)</option><option value="crit">เฉพาะวิกฤต (crit)</option>
              </select></label>
            <label className="row">ไม่แจ้งซ้ำภายใน (นาที):
              <input className="inp" type="number" min={1} max={1440} value={s.cooldownMin} onChange={(e) => setS({ ...s, cooldownMin: Number(e.target.value) })} style={{ width: 100 }} /></label>
            <label className="row"><input type="checkbox" checked={s.notifyRecovery} onChange={(e) => setS({ ...s, notifyRecovery: e.target.checked })} /> แจ้งเมื่อกลับสู่ปกติ</label>
            <button className="btn" style={{ marginTop: 10 }} onClick={() => void save()}>บันทึกการตั้งค่า</button>
          </div>
        </>
      )}
      <div className="note" style={{ marginTop: 14 }}>
        ⚠ ความปลอดภัย: Token/รหัสผ่านเก็บใน env ของ Railway เท่านั้น (ไม่กรอกในหน้านี้ ไม่เก็บในไฟล์) · ตั้ง <code>ADMIN_TOKEN</code> เป็นรหัสยาวที่เดายาก เพื่อป้องกันคนนอกแก้ค่า/สั่งส่งข้อความ · การแจ้งเตือนเป็นข้อมูลเฝ้าระวัง ห้ามใช้แทนระบบ Alarm/Interlock ด้านความปลอดภัยของ Boiler/ถังความดัน · ข้อความแจ้งเตือนอาจออกไปยังผู้ให้บริการภายนอก (LINE/Telegram/อีเมล) ไม่ควรมีข้อมูลลับ
      </div>
    </div>
  );
}
