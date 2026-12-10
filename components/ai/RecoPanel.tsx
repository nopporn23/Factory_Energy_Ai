'use client';
import type { AiIntel } from '@/lib/aiIntel';
import { ConfBar, PanelHead, ProvChip, Support } from './ui';

/** 7) คำแนะนำสมรรถนะอุปกรณ์ — เป็นข้อเสนอแนะ ต้องมีผู้รับผิดชอบอนุมัติ */
export default function RecoPanel({ d }: { d: AiIntel['recommendations'] }) {
  return (
    <section className="ds-card ai-panel" aria-labelledby="ai-p7">
      <PanelHead n={7} title="คำแนะนำสมรรถนะอุปกรณ์" prov={d.prov} hint="Boiler · Compressor · เตาหลอม/ไฟฟ้า — ข้อเสนอแนะจากกฎ ไม่ใช่คำสั่งควบคุม" />
      <div className="ds-note crit"><b>⚠ ความปลอดภัย:</b> {d.safety}</div>
      <ul className="ai-list">
        {d.items.map((r) => (
          <li key={r.id} className="ai-item">
            <div className="ai-item-h"><b className="ai-title">{r.equipment}</b><span className={`ds-chip ${r.status === 'ok' ? 'ok' : 'warn'}`}>{r.status === 'ok' ? 'ปกติตามเกณฑ์' : 'ควรตรวจสอบ'}</span></div>
            <ul className="ai-bul">{r.findings.map((f, i) => <li key={i}>{f}</li>)}</ul>
            <div className="ai-rule"><b>ข้อเสนอแนะ:</b> {r.suggestions.join(' · ')}</div>
            <div className="ai-item-f"><ConfBar c={r.confidence} /><ProvChip p={r.prov} mini /><Support inputs={r.inputs} conf={r.confidence} /></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
