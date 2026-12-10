'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { utilityInfo } from '@/lib/utilities';

export interface InsightLite { utility: string; name: string; status: 'ok' | 'watch' | 'alert'; headline: string; bullets: { text: string; level: string }[]; suggestions: string[]; narrative?: string }

export function StatusChip({ s }: { s: 'ok' | 'watch' | 'alert' }) {
  return <span className={`chip ${s}`}>{s === 'ok' ? 'ปกติ' : s === 'watch' ? 'เฝ้าระวัง' : 'ผิดปกติ'}</span>;
}

export function useInsights(refreshMs = 60_000) {
  const [list, setList] = useState<InsightLite[] | null>(null);
  useEffect(() => {
    let off = false;
    const load = () => fetch('/api/insights').then((r) => r.json()).then((j) => { if (!off) setList(j.insights); }).catch(() => {});
    load(); const t = setInterval(load, refreshMs);
    return () => { off = true; clearInterval(t); };
  }, [refreshMs]);
  return list;
}

/** การ์ดสรุป AI บน Dashboard: คลิกแต่ละหมวดเพื่อเข้ารายงานรายวัน/เดือน/ปี */
export default function AiSummaryCard() {
  const list = useInsights();
  return (
    <div className="card aisum">
      <div className="lbl">สรุปจาก AI · พลังงานแต่ละหมวด <Link href="/insights" className="all">ดูทั้งหมด →</Link></div>
      {!list && <div className="skeleton" style={{ height: 120 }} />}
      {list?.map((i) => {
        const ui = utilityInfo(i.utility)!;
        return (
          <Link key={i.utility} href={`/insights/${i.utility}`} className="airow">
            <i style={{ background: ui.color }} />
            <div><div className="t"><b>{ui.short}</b><StatusChip s={i.status} /></div><div className="h">{i.headline.replace(/^(ปกติ|เฝ้าระวัง|ผิดปกติ) — /, '')}</div></div>
          </Link>
        );
      })}
      <div className="lbl" style={{ marginTop: 8 }}>วิเคราะห์จากข้อมูล Real-time + ย้อนหลัง (ย้อนหลังเป็นข้อมูลจำลอง) · คลิกแต่ละหมวดเพื่อดูรายวัน/เดือน/ปี</div>
    </div>
  );
}
