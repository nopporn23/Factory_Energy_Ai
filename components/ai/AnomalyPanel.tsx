'use client';
import Link from 'next/link';
import type { AiIntel } from '@/lib/aiIntel';
import { ConfBar, PanelHead, Support, dshort, nf } from './ui';

/** 1) ตรวจความผิดปกติของพลังงาน — จาก mlReport (OLS + Modified z-score) */
export default function AnomalyPanel({ d }: { d: AiIntel['anomalies'] }) {
  return (
    <section className="ds-card ai-panel" aria-labelledby="ai-p1">
      <PanelHead n={1} title="ตรวจความผิดปกติของพลังงาน" prov={d.prov} hint={`ย้อนหลัง ${d.windowDays} วัน · พบ ${d.total} รายการ (ทิศทางที่ไม่ดี ${d.bad})`} extra={<Link className="ai-link" href="/ml">รายละเอียด /ml →</Link>} />
      {d.items.length === 0 && <div className="ds-note">ไม่พบความผิดปกติทางสถิติใน {d.windowDays} วันล่าสุด (เกณฑ์ |z| &gt; 3.5)</div>}
      <ul className="ai-list">
        {d.items.map((a) => (
          <li key={a.id} className="ai-item">
            <div className="ai-item-h">
              <span className="ai-date">{dshort(a.date)}</span>
              <b className="ai-title">{a.name}{a.kind === 'ratio' ? '' : ` · ${a.metric}`}</b>
              <span className={`ds-chip ${a.bad ? 'crit' : 'info'}`}>{a.dir === 'high' ? 'สูงกว่าคาด' : 'ต่ำกว่าคาด'}{a.bad ? ' · ไม่ดี' : ''}</span>
            </div>
            <div className="ai-nums">
              <div><span>ค่าจริง</span><b>{nf(a.value, a.dec)} <small>{a.unit}</small></b></div>
              <div><span>{a.kind === 'ratio' ? 'Median 60 วัน' : 'ค่าคาดหวัง'}</span><b>{nf(a.expected, a.dec)} <small>{a.unit}</small></b></div>
              <div><span>ต่างจากคาด</span><b>{a.devPct >= 0 ? '+' : ''}{nf(a.devPct, 1)}%</b></div>
              <div><span>Modified z</span><b>{nf(a.z, 2)}</b></div>
            </div>
            <div className="ai-item-f"><ConfBar c={a.confidence} /><Support inputs={a.support} conf={a.confidence} /></div>
          </li>
        ))}
      </ul>
      <p className="ai-foot">วิธี: {d.method}. เป็นข้อสังเกตทางสถิติ — ยังไม่ยืนยันสาเหตุ ต้องตรวจหน้างาน</p>
    </section>
  );
}
