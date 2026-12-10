'use client';
import { useEffect, useState } from 'react';
const toKey = (b64: string) => { const p = '='.repeat((4 - (b64.length % 4)) % 4); const r = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
/** เปิดรับแจ้งเตือนแบบเด้ง (Web Push) บนอุปกรณ์นี้ */
export default function PushCard() {
  const [key, setKey] = useState<string | null | undefined>(undefined); const [count, setCount] = useState(0);
  const [on, setOn] = useState(false); const [msg, setMsg] = useState(''); const [ok, setOk] = useState(true);
  useEffect(() => {
    void fetch('/api/push/key').then((r) => r.json()).then((j) => { setKey(j.key); setCount(j.count); });
    setOk('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
    void navigator.serviceWorker?.getRegistration().then((r) => r?.pushManager.getSubscription()).then((s) => setOn(!!s));
  }, []);
  async function enable() {
    try {
      setMsg('กำลังตั้งค่า…');
      const perm = await Notification.requestPermission(); if (perm !== 'granted') throw new Error('ไม่ได้รับอนุญาตแจ้งเตือนจากเบราว์เซอร์');
      const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register('/sw.js')); await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(key!) });
      const r = await fetch('/api/push/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sub.toJSON()) }); const j = await r.json();
      if (!r.ok) throw new Error(j.error); setOn(true); setMsg('✔ เปิดแจ้งเตือนบนอุปกรณ์นี้แล้ว');
    } catch (e) { setMsg(`✖ ${(e as Error).message}`); }
  }
  async function disable() {
    const reg = await navigator.serviceWorker.getRegistration(); const sub = await reg?.pushManager.getSubscription();
    if (sub) { await fetch('/api/push/subscribe', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }); await sub.unsubscribe(); }
    setOn(false); setMsg('ปิดแจ้งเตือนบนอุปกรณ์นี้แล้ว');
  }
  return (
    <div className="card" style={{ marginTop: 12 }}>
      <div className="mhead"><b style={{ color: 'var(--tx)' }}>📱 แจ้งเตือนเด้งบนอุปกรณ์นี้ (Web Push)</b><span className={`chip ${key ? 'ok' : 'alert'}`} style={{ marginLeft: 'auto' }}>{key ? `ตั้งค่าแล้ว · ${count} อุปกรณ์` : 'ยังไม่ตั้ง VAPID'}</span></div>
      <div className="lbl">ได้รับแจ้งเตือนทันทีแม้ปิดหน้าเว็บ · Android/Chrome ใช้ได้เลย · iPhone ต้องกด "แชร์ → เพิ่มลงหน้าจอโฮม" ติดตั้งแอปก่อน (iOS 16.4 ขึ้นไป) แล้วเปิดจากไอคอนนั้น</div>
      {key === null && <div className="lbl" style={{ marginTop: 6 }}>ผู้ดูแลต้องตั้ง env บนเซิร์ฟเวอร์: <code>VAPID_PUBLIC_KEY</code>, <code>VAPID_PRIVATE_KEY</code>, <code>VAPID_SUBJECT</code> (สร้างกุญแจด้วย <code>npx web-push generate-vapid-keys</code>)</div>}
      {!ok && <div className="lbl" style={{ color: 'var(--warn)' }}>เบราว์เซอร์นี้ไม่รองรับ Web Push</div>}
      {key && ok && (on ? <button className="btn ghost" style={{ marginTop: 8 }} onClick={() => void disable()}>ปิดแจ้งเตือนบนอุปกรณ์นี้</button> : <button className="btn" style={{ marginTop: 8 }} onClick={() => void enable()}>เปิดแจ้งเตือนบนอุปกรณ์นี้</button>)}
      {msg && <div className="lbl" style={{ marginTop: 6 }}>{msg}</div>}
    </div>
  );
}
