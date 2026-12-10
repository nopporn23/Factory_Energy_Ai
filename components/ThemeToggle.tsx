'use client';
import { useEffect, useState } from 'react';
/** สลับธีมสว่าง/มืด (จำค่าไว้ในเบราว์เซอร์; หน้า 3D/TV คงโทนมืดเสมอ) */
export default function ThemeToggle() {
  const [t, setT] = useState<'light' | 'dark'>('dark');
  useEffect(() => { setT((document.documentElement.dataset.theme as 'light' | 'dark') || 'dark'); }, []);
  const flip = () => { const n = t === 'light' ? 'dark' : 'light'; setT(n); document.documentElement.dataset.theme = n; try { localStorage.setItem('theme', n); } catch { /* ignore */ } };
  return <button className="ic-btn themebtn" onClick={flip} title="สลับธีม" aria-label="สลับธีมสว่าง/มืด">{t === 'light' ? '🌙' : '☀️'}</button>;
}
