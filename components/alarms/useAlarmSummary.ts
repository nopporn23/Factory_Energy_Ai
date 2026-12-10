'use client';
import { useEffect, useState } from 'react';

export interface AlarmCounts { critical: number; warning: number; unacked: number; total: number }
const ZERO: AlarmCounts = { critical: 0, warning: 0, unacked: 0, total: 0 };

/** สรุปจำนวน Alarm ที่ใช้งานอยู่ (poll /api/alarms?summary=1 ทุก 5 วินาที, หยุดเมื่อแท็บถูกซ่อน) */
export function useAlarmSummary() {
  const [counts, setCounts] = useState<AlarmCounts>(ZERO); const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.hidden) return;
      try { const j = await (await fetch('/api/alarms?summary=1', { cache: 'no-store' })).json(); if (alive && j?.counts) setCounts(j.counts); } catch { /* ignore */ }
      if (alive) setLoading(false);
    };
    void tick(); const t = setInterval(() => void tick(), 5000);
    const vis = () => { if (!document.hidden) void tick(); }; document.addEventListener('visibilitychange', vis);
    return () => { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, []);
  return { counts, loading };
}
