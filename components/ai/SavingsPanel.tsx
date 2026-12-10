'use client';
import type { AiIntel, Targets } from '@/lib/aiIntel';
import { ConfBar, PanelHead, ProvChip, Support, baht, nf } from './ui';

export const TARGET_KEYS: (keyof Targets)[] = ['boilerEff', 'airSpec', 'waterLoss', 'peakKw', 'pf', 'o2Max', 'stackMax'];
const ST = { gap: ['warn', 'มีช่องว่าง'], ok: ['ok', 'ไม่พบช่องว่าง'], info: ['info', 'ข้อมูลประกอบ'], na: ['', 'ประเมิน ฿ ไม่ได้'] } as const;

/** 3) โอกาสประหยัดพลังงาน (rule-based) — ทุกรายการแสดงสูตร + ตัวเลขนำเข้า; เป้าหมายแก้ได้ (เก็บใน localStorage) */
export default function SavingsPanel({ d, user, onUser, onReset }: { d: AiIntel['savings']; user: Partial<Record<keyof Targets, string>>; onUser: (k: keyof Targets, v: string) => void; onReset: () => void }) {
  const hasUser = Object.values(user).some((v) => v !== undefined && v !== '');
  return (
    <section className="ds-card ai-panel" aria-labelledby="ai-p3">
      <PanelHead n={3} title="โอกาสประหยัดพลังงาน" prov={d.prov} hint={`รวมโอกาสที่ประเมินได้ ≈ ${baht(d.totalBaht)}/ปี (การประมาณ — ไม่ใช่ผลรับประกัน และไม่หักซ้ำซ้อนระหว่างรายการ)`} />
      <details className="ai-sup ai-targets">
        <summary>เป้าหมายสมมติ (แก้ได้){hasUser ? ' · มีค่าที่ผู้ใช้กำหนด' : ''}</summary>
        <p className="ai-hint">ค่าเริ่มต้นมาจากข้อมูลที่สังเกตได้ (P90/P10/Median) หรือเป็นค่าสมมติที่ระบุไว้ — ไม่ใช่มาตรฐาน/Benchmark อ้างอิง · ค่าที่คุณแก้เก็บในเบราว์เซอร์นี้เท่านั้น</p>
        <div className="ai-tgrid">
          {TARGET_KEYS.map((k) => { const t = d.targets[k]; return (
            <label key={k} className="ai-tf">
              <span>{t.label} <small>({t.unit || '—'})</small></span>
              <input className="inp" type="number" inputMode="decimal" step="any" value={user[k] ?? ''} placeholder={nf(t.def, 2)} onChange={(e) => onUser(k, e.target.value)} />
              <small className="ai-hint">{t.source === 'user' ? 'ใช้ค่าที่คุณกำหนด (เป้าหมายสมมติ)' : t.basis}</small>
            </label>); })}
        </div>
        <button className="ds-btn" onClick={onReset} disabled={!hasUser}>รีเซ็ตเป็นค่าเริ่มต้น</button>
      </details>
      <ul className="ai-list">
        {d.items.map((s) => (
          <li key={s.id} className="ai-item">
            <div className="ai-item-h">
              <b className="ai-title">{s.title}</b>
              <span className={`ds-chip ${ST[s.status][0]}`}>{ST[s.status][1]}</span>
              {s.target && <span className="ds-chip">{s.target.source === 'observed' ? 'เป้า: สังเกตจากข้อมูล' : 'เป้าหมายสมมติ'}</span>}
            </div>
            {(s.status === 'gap' || s.status === 'info' || (s.status === 'na' && s.qty)) && (
              <div className="ai-nums">
                {s.qty && <div><span>{s.status === 'info' ? 'ผลิตได้ (ประมาณ)' : 'ลดได้ (การประมาณ)'}</span><b>{nf(s.qty.value, s.qty.value < 100 ? 1 : 0)} <small>{s.qty.unit}</small></b></div>}
                {s.status === 'gap' && <div><span>มูลค่า (การประมาณ)</span><b>{baht(s.baht)} <small>/ปี</small></b></div>}
              </div>
            )}
            <div className="ai-text">{s.calc}</div>
            <div className="ai-item-f"><ConfBar c={s.confidence} /><ProvChip p={s.prov} mini />
              <Support inputs={s.inputs} conf={s.confidence}>
                <div className="ai-rule"><b>สูตร:</b> {s.formula}</div>
                {s.target && <div className="ai-rule"><b>เป้าหมาย:</b> {s.target.label} = {nf(s.target.value, 2)} {s.target.unit} — {s.target.basis}</div>}
                <div className="ai-rule"><b>การดำเนินการที่แนะนำ:</b> {s.action}</div>
                {s.note && <div className="ai-rule"><b>หมายเหตุ:</b> {s.note}</div>}
              </Support>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
