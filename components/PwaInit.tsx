'use client';
import { useEffect, useState } from 'react';
interface BIPEvent extends Event { prompt: () => Promise<void> }
/** ลงทะเบียน Service Worker (เฉพาะ production) + ปุ่ม "ติดตั้งแอป" เมื่อเบราว์เซอร์รองรับ */
export default function PwaInit() {
  const [ev, setEv] = useState<BIPEvent | null>(null);
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    const h = (e: Event) => { e.preventDefault(); setEv(e as BIPEvent); };
    window.addEventListener('beforeinstallprompt', h); return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);
  if (!ev) return null;
  return <button className="installbtn" onClick={() => { void ev.prompt(); setEv(null); }}>⬇ ติดตั้งแอปลงมือถือ/เดสก์ท็อป</button>;
}
