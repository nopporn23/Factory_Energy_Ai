'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { AiIntel } from '@/lib/aiIntel';
import { PanelHead, ProvChip } from './ui';

const ST = { ok: ['ok', 'ปกติ'], watch: ['warn', 'เฝ้าระวัง'], alert: ['crit', 'ผิดปกติ'] } as const;

/** 2) Insight รายวัน — ข้อความจากกฎ; LLM เรียบเรียงเฉพาะเมื่อกดขอและ API ส่งข้อความกลับมาจริง */
export default function InsightsPanel({ d, llm }: { d: AiIntel['insights']; llm: AiIntel['llm'] }) {
  const [nar, setNar] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function narrate() {
    setBusy(true); setMsg(null);
    const got: Record<string, string> = {};
    for (const i of d.items) {
      try {
        const j = await (await fetch(`/api/insights?utility=${i.utility}`)).json() as { insights?: { narrative?: string; source?: string }[] };
        const x = j.insights?.[0]; if (x?.narrative && x.source === 'llm') got[i.utility] = x.narrative;
      } catch { /* ข้าม */ }
    }
    setNar((p) => ({ ...p, ...got }));
    setMsg(Object.keys(got).length ? null : 'เรียก LLM ไม่สำเร็จ (Timeout/เครือข่าย/ตั้งค่า) — แสดงข้อความจากกฎต่อไป');
    setBusy(false);
  }

  return (
    <section className="ds-card ai-panel" aria-labelledby="ai-p2">
      <PanelHead n={2} title="สรุป Insight รายวัน" prov={d.prov} hint="วิเคราะห์จากค่าสดของมิเตอร์ + ข้อมูลย้อนหลัง · ข้อความมาจากกฎ (rule-based)"
        extra={<Link className="ai-link" href="/insights">รายงานเต็ม /insights →</Link>} />
      {llm.enabled
        ? <div className="ai-row-actions"><button className="ds-btn" onClick={() => void narrate()} disabled={busy}>{busy ? 'กำลังเรียก LLM…' : 'ให้ LLM เรียบเรียงข้อความ'}</button><span className="ai-hint">ส่งเฉพาะตัวเลขสรุป · ป้าย LLM จะขึ้นเมื่อได้ข้อความจริงเท่านั้น</span></div>
        : <div className="ds-note ai">ยังไม่ได้ตั้งค่า LLM บนเซิร์ฟเวอร์ — ข้อความทั้งหมดในส่วนนี้มาจากกฎ ไม่ใช่ LLM</div>}
      {msg && <div className="ds-note" style={{ marginTop: 8 }}>{msg}</div>}
      <ul className="ai-list">
        {d.items.map((i) => (
          <li key={i.utility} className="ai-item">
            <div className="ai-item-h"><b className="ai-title">{i.name}</b><span className={`ds-chip ${ST[i.status][0]}`}>{ST[i.status][1]}</span></div>
            <div className="ai-text">{i.headline.replace(/^(ปกติ|เฝ้าระวัง|ผิดปกติ) — /, '')}</div>
            {nar[i.utility] && <div className="ds-note ai ai-nar"><ProvChip p={{ kind: 'llm', method: 'rule', why: 'ข้อความเรียบเรียงโดย LLM จากตัวเลขที่คำนวณไว้' }} /> {nar[i.utility]}</div>}
            <details className="ai-sup"><summary>รายละเอียด / ข้อเสนอแนะ</summary>
              <ul className="ai-bul">{i.bullets.map((b, k) => <li key={k} className={b.level}>{b.text}</li>)}</ul>
              <div className="ai-rule"><b>ข้อเสนอแนะ:</b> {i.suggestions.join(' · ')}</div>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}
