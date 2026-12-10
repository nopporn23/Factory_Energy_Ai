'use client';
import type { ReactNode } from 'react';
import type { Confidence, Input, Prov } from '@/lib/aiIntel';

export const nf = (v: number | null | undefined, d = 0) => (v == null || !Number.isFinite(v) ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
export const baht = (v: number | null | undefined) => (v == null ? '—' : `฿${nf(v, 0)}`);
export const dshort = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${d}/${m}/${String(y + 543).slice(2)}`; };

const PROV_LABEL: Record<Prov['kind'], string> = { stat: 'คำนวณจริง (สถิติ)', rule: 'กฎ/เกณฑ์', llm: 'LLM', demo: 'ข้อมูลจำลอง', na: 'ไม่พร้อมใช้งาน' };
const PROV_CLS: Record<Prov['kind'], string> = { stat: 'ok', rule: 'info', llm: 'ai', demo: 'demo', na: '' };
export const provLabel = (k: Prov['kind']) => PROV_LABEL[k];

/** ป้าย provenance — ถ้าข้อมูลที่ใช้เป็นข้อมูลจำลองจะแสดงเป็น "ข้อมูลจำลอง" และบอกวิธีคำนวณ (สถิติ/กฎ) แยกไว้ */
export function ProvChip({ p, mini }: { p: Prov; mini?: boolean }) {
  return (
    <span className="ai-prov" title={p.why}>
      <span className={`ds-chip ${PROV_CLS[p.kind]}`}>{PROV_LABEL[p.kind]}</span>
      {p.kind === 'demo' && !mini && <span className="ds-chip">{p.method === 'stat' ? 'วิธี: สถิติ' : 'วิธี: กฎ/สูตร'}</span>}
    </span>
  );
}

const CONF_TH = { high: 'สูง', medium: 'กลาง', low: 'ต่ำ' } as const;
export function ConfBar({ c }: { c: Confidence }) {
  return (
    <span className={`ai-conf ${c.level}`} title={`${c.rule}${c.capped ? ' · ' + c.capped : ''}`}>
      <span className="ai-conf-l">ความเชื่อมั่น {CONF_TH[c.level]}</span>
      <span className="ai-conf-bar" role="img" aria-label={`ความเชื่อมั่น ${CONF_TH[c.level]} ${c.score}%`}><i style={{ width: `${c.score}%` }} /></span>
    </span>
  );
}

/** "ดูข้อมูลที่ใช้": ตัวเลขนำเข้า + กฎ confidence */
export function Support({ inputs, conf, children }: { inputs?: Input[]; conf: Confidence; children?: ReactNode }) {
  return (
    <details className="ai-sup">
      <summary>ดูข้อมูลที่ใช้</summary>
      {children}
      {inputs && inputs.length > 0 && (
        <dl className="ai-dl">{inputs.map((x, i) => <div key={i}><dt>{x.label}</dt><dd>{x.value}</dd></div>)}</dl>
      )}
      <div className="ai-rule"><b>เหตุผลความเชื่อมั่น ({CONF_TH[conf.level]}):</b> {conf.rule}{conf.capped ? ` — ${conf.capped} (ก่อนจำกัด: ${CONF_TH[conf.rawLevel]})` : ''}</div>
    </details>
  );
}

export function PanelHead({ n, title, prov, hint, extra }: { n: number; title: string; prov: Prov; hint?: string; extra?: ReactNode }) {
  return (
    <div className="ai-phead">
      <h3 id={`ai-p${n}`}><span className="ai-n">{n}</span>{title}</h3>
      <div className="ai-phead-r">{extra}<ProvChip p={prov} /></div>
      {hint && <div className="ai-hint">{hint}</div>}
    </div>
  );
}
