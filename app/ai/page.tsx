'use client';
import '../design.css';
import './ai.css';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AiIntel, Targets } from '@/lib/aiIntel';
import AnomalyPanel from '@/components/ai/AnomalyPanel';
import ChatSection from '@/components/ai/ChatSection';
import CostPanel from '@/components/ai/CostPanel';
import EquipmentPanel from '@/components/ai/EquipmentPanel';
import InsightsPanel from '@/components/ai/InsightsPanel';
import PeakPanel from '@/components/ai/PeakPanel';
import RecoPanel from '@/components/ai/RecoPanel';
import SavingsPanel, { TARGET_KEYS } from '@/components/ai/SavingsPanel';
import { baht, dshort, nf, provLabel } from '@/components/ai/ui';

const LS_KEY = 'aiIntel.targets.v1';
type UserT = Partial<Record<keyof Targets, string>>;

export default function AiPage() {
  const [data, setData] = useState<AiIntel | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [user, setUser] = useState<UserT>({});
  const [ready, setReady] = useState(false);
  const first = useRef(true);

  useEffect(() => { try { const j = JSON.parse(localStorage.getItem(LS_KEY) ?? '{}') as UserT; if (j && typeof j === 'object') setUser(j); } catch { /* ใช้ค่าเริ่มต้น */ } setReady(true); }, []);
  const qs = useMemo(() => { const p = new URLSearchParams(); for (const k of TARGET_KEYS) { const v = user[k]; if (v !== undefined && v.trim() !== '' && Number.isFinite(Number(v))) p.set(k, v.trim()); } return p.toString(); }, [user]);

  const load = useCallback(async (signal?: AbortSignal) => {
    setBusy(true);
    try {
      const r = await fetch(`/api/ai/intel${qs ? `?${qs}` : ''}`, { cache: 'no-store', signal });
      const j = await r.json(); if (!r.ok) throw new Error(j.error ?? 'โหลดไม่สำเร็จ');
      setData(j as AiIntel); setErr(null);
    } catch (e) { if ((e as Error).name !== 'AbortError') setErr((e as Error).message || 'ติดต่อเซิร์ฟเวอร์ไม่ได้'); } finally { setBusy(false); }
  }, [qs]);

  useEffect(() => {
    if (!ready) return;
    const ctl = new AbortController();
    const t0 = setTimeout(() => void load(ctl.signal), first.current ? 0 : 500); first.current = false; // หน่วงเมื่อผู้ใช้กำลังพิมพ์เป้าหมาย
    const t = setInterval(() => void load(ctl.signal), 60_000);
    return () => { ctl.abort(); clearTimeout(t0); clearInterval(t); };
  }, [ready, load]);

  const setT = (k: keyof Targets, v: string) => setUser((p) => { const n = { ...p, [k]: v }; try { localStorage.setItem(LS_KEY, JSON.stringify(n)); } catch { /* ignore */ } return n; });
  const resetT = () => { setUser({}); try { localStorage.removeItem(LS_KEY); } catch { /* ignore */ } };

  const s = data?.summary, demo = !!data && (data.data.historyIsDemo || data.data.liveIsDemo);
  return (
    <div className="ds-page ai-page">
      <div className="ds-head">
        <div><h1>AI Energy Intelligence</h1><div className="sub">ศูนย์รวมการวิเคราะห์พลังงานด้วยสถิติ/กฎ + แชต AI — เป็นข้อเสนอแนะ ไม่ใช่คำสั่งควบคุม</div></div>
        <div className="ai-head-r">
          <Link className="ai-link" href="/ml">AI พยากรณ์ /ml</Link><Link className="ai-link" href="/insights">สรุป AI /insights</Link><Link className="ai-link" href="/cost">ค่าใช้จ่าย /cost</Link>
          <button className="ds-btn" onClick={() => void load()} disabled={busy}>{busy ? 'กำลังคำนวณ…' : '↻ รีเฟรช'}</button>
        </div>
      </div>
      {err && <div className="ds-note crit" role="alert" style={{ marginBottom: 12 }}>{err}{data ? ' — แสดงผลล่าสุดที่โหลดได้' : ''}</div>}
      <div className="ai-upd">{data ? `อัปเดต ${new Date(data.ts).toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok' })} · รีเฟรชอัตโนมัติทุก 60 วินาที` : 'กำลังโหลด…'}</div>

      <section className="ds-card ai-legend" aria-labelledby="ai-legend-h">
        <h3 id="ai-legend-h">AI ที่ทำงานจริง vs จำลอง</h3>
        <div className="ai-legend-g">
          <div><span className="ds-chip ok">{provLabel('stat')}</span><p>ตัวเลขจากสถิติ (OLS, MAD) คำนวณจากข้อมูลจริงที่อัปโหลด/มิเตอร์จริง</p></div>
          <div><span className="ds-chip info">{provLabel('rule')}</span><p>สูตร/เกณฑ์ที่เปิดเผยได้ (ไม่ใช่ AI เรียนรู้) เช่น ช่องว่างเทียบเป้าหมาย</p></div>
          <div><span className="ds-chip ai">{provLabel('llm')}</span><p>ข้อความที่ LLM เขียนจริงเท่านั้น (ต้องตั้งค่า LLM บนเซิร์ฟเวอร์)</p></div>
          <div><span className="ds-chip demo">{provLabel('demo')}</span><p>วิธีคำนวณเป็นของจริง แต่ข้อมูลที่ป้อนเป็นข้อมูลจำลอง — ตัวเลขไม่ใช่ค่าจริงของโรงงาน</p></div>
          <div><span className="ds-chip">{provLabel('na')}</span><p>ไม่มีข้อมูล/อัตราพอที่จะคำนวณอย่างซื่อสัตย์</p></div>
        </div>
        {data && (
          <div className="ds-note ai ai-state">
            <b>สถานะตอนนี้:</b> ข้อมูลย้อนหลัง = {data.data.historyIsDemo ? <b>จำลอง</b> : 'ข้อมูลจริงครบ'} (ครอบคลุมข้อมูลจริง {nf(Math.min(...Object.values(data.data.coverage)) * 100, 0)}% ของ 90 วัน) · ค่าสดมิเตอร์ = {data.data.liveIsDemo ? <b>จำลอง</b> : data.data.snapshotSource} · LLM = {data.llm.enabled ? <b>เปิดใช้ ({data.llm.local ? `Local ${data.llm.localModel ?? ''}` : 'Claude API'})</b> : <b>ไม่ได้ตั้งค่า (ไม่มีข้อความจาก LLM)</b>} · อัตราค่าพลังงาน = {data.data.tariffIsSample ? <b>ค่าตัวอย่าง</b> : 'ตั้งค่าจริง'}
          </div>
        )}
      </section>

      <div className="ds-grid c4 ai-strip" role="list">
        {!data && [0, 1, 2, 3].map((i) => <div key={i} className="ds-card ai-skel" role="listitem" />)}
        {data && s && <>
          <div className="ds-card ai-kpi" role="listitem"><span className="ds-lbl">ความผิดปกติ 30 วันล่าสุด</span><b>{s.anomalyCount}</b><small>ทิศทางที่ไม่ดี {s.anomalyBad} รายการ</small></div>
          <div className="ds-card ai-kpi" role="listitem"><span className="ds-lbl">โอกาสประหยัดสูงสุด (การประมาณ)</span><b>{s.topSaving ? baht(s.topSaving.baht) : '—'}<em>/ปี</em></b><small>{s.topSaving?.title ?? 'ไม่พบช่องว่างตามเป้า'}</small></div>
          <div className="ds-card ai-kpi" role="listitem"><span className="ds-lbl">Peak ที่พยากรณ์ 7 วัน</span><b>{nf(s.forecastPeak.kw, 0)}<em>kW</em></b><small>วันที่ {dshort(s.forecastPeak.date)}</small></div>
          <div className="ds-card ai-kpi" role="listitem"><span className="ds-lbl">ค่าใช้จ่ายสิ้นเดือน ({s.monthEnd.label}) · การประมาณ</span><b>{baht(s.monthEnd.baht)}</b><small>{s.monthEnd.vsLastPct == null ? '' : `${s.monthEnd.vsLastPct >= 0 ? '+' : ''}${nf(s.monthEnd.vsLastPct, 1)}% เทียบเดือนที่แล้ว`}</small></div>
        </>}
      </div>
      {demo && data && <div className="ds-note ai-demo-note"><span className="ds-chip demo">ข้อมูลจำลอง</span> ตัวเลขด้านบนคำนวณจากข้อมูลจำลอง — ใช้ดูรูปแบบการทำงานของระบบเท่านั้น ยังไม่ใช่ค่าจริงของโรงงาน (อัปโหลดข้อมูลจริงที่ <Link href="/data" style={{ textDecoration: 'underline' }}>/data</Link>)</div>}

      {!data && !err && <div className="ds-card ai-skel tall" aria-busy="true" />}
      {data && (
        <>
          <div className="ds-grid c2 ai-gap">
            <AnomalyPanel d={data.anomalies} />
            <InsightsPanel d={data.insights} llm={data.llm} />
          </div>
          <div className="ai-gap"><SavingsPanel d={data.savings} user={user} onUser={setT} onReset={resetT} /></div>
          <div className="ds-grid c2 ai-gap">
            <EquipmentPanel />
            <RecoPanel d={data.recommendations} />
          </div>
          <div className="ds-grid c2 ai-gap">
            <PeakPanel d={data.peak} />
            <CostPanel d={data.cost} />
          </div>
          <section className="ds-card ai-panel ai-gap" aria-labelledby="ai-p8">
            <div className="ai-phead"><h3 id="ai-p8"><span className="ai-n">8</span>ความเชื่อมั่นและข้อมูลที่ใช้</h3></div>
            <p className="ai-hint">ทุกรายการในหน้านี้มีแถบความเชื่อมั่น (สูง/กลาง/ต่ำ) และปุ่ม "ดูข้อมูลที่ใช้" — ระดับคำนวณจากกฎต่อไปนี้ ไม่ใช่ความรู้สึกของ AI</p>
            <ol className="ai-bul num">{data.confidenceRules.map((r, i) => <li key={i}>{r}</li>)}</ol>
          </section>
        </>
      )}
      <div className="ai-gap"><ChatSection llm={data?.llm ?? null} /></div>
      <div className="ai-foot ai-gap">⚠ ข้อเสนอแนะทั้งหมดเป็นการประมาณ/ข้อสังเกตทางสถิติ ไม่แทนการตรวจหน้างาน · งาน Boiler/เตา/ไฟฟ้า/ลมอัด ต้องให้ผู้รับผิดชอบอนุมัติ ปฏิบัติตาม LOTO และ Permit to Work · ห้ามข้าม Alarm/Interlock</div>
    </div>
  );
}
