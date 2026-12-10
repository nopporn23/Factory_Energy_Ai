'use client';
import { useEffect, useState } from 'react';

const K = 'adminToken';
/** เก็บรหัสผู้ดูแลไว้ใน sessionStorage (หายเมื่อปิดแท็บ) */
export function useAdminToken() {
  const [token, setTok] = useState('');
  useEffect(() => { setTok(sessionStorage.getItem(K) ?? ''); }, []);
  const set = (t: string) => { setTok(t); if (t) sessionStorage.setItem(K, t); else sessionStorage.removeItem(K); };
  return [token, set] as const;
}

export function TokenBar({ token, onChange, error }: { token: string; onChange: (t: string) => void; error?: string | null }) {
  const [v, setV] = useState('');
  return (
    <div className="card tokenbar">
      <div className="lbl">{token ? '🔓 ใส่รหัสผู้ดูแลแล้ว' : '🔒 ต้องใส่รหัสผู้ดูแล (ADMIN_TOKEN) เพื่อใช้งานหน้านี้'}</div>
      <form onSubmit={(e) => { e.preventDefault(); onChange(v.trim()); setV(''); }} style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <input type="password" autoComplete="off" placeholder="รหัสผู้ดูแล" value={v} onChange={(e) => setV(e.target.value)} className="inp" />
        <button className="btn" type="submit">ยืนยัน</button>
        {token && <button className="btn ghost" type="button" onClick={() => onChange('')}>ออก</button>}
      </form>
      {error && <div className="lbl" style={{ color: 'var(--crit)', marginTop: 6 }}>{error}</div>}
    </div>
  );
}
