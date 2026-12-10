'use client';
import Link from 'next/link';
import { UTILITIES } from '@/lib/utilities';
import { StatusChip, useInsights } from '@/components/AiSummaryCard';

export default function Page() {
  const list = useInsights();
  return (
    <div className="page">
      <h1>สรุปพลังงานจาก AI — ทุกหมวด</h1>
      <div className="lbl" style={{ marginBottom: 14 }}>วิเคราะห์ด้วยกฎ/สถิติจากข้อมูล Real-time และย้อนหลัง · คลิกเพื่อดูรายวัน รายเดือน รายปี</div>
      <div className="grid trends">
        {UTILITIES.map((u) => {
          const i = list?.find((x) => x.utility === u.id);
          return (
            <Link key={u.id} href={`/insights/${u.id}`} className="card insc" style={{ ['--c' as string]: u.color }}>
              <div className="mhead"><i style={{ background: u.color, width: 10, height: 10, borderRadius: '50%', display: 'inline-block' }} /><b style={{ color: 'var(--tx)' }}>{u.name}</b>{i && <span style={{ marginLeft: 'auto' }}><StatusChip s={i.status} /></span>}</div>
              {!i ? <div className="skeleton" /> : (
                <>
                  <p className="ailine">{i.narrative ?? i.headline}</p>
                  <ul className="aibul">{i.bullets.slice(0, 3).map((b, k) => <li key={k} className={b.level}>{b.text}</li>)}</ul>
                  <div className="more" style={{ color: u.color }}>ดูรายวัน/เดือน/ปี →</div>
                </>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
