'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { utilityInfo } from '@/lib/utilities';
import { fmt } from '@/lib/format';
import BarChart from './BarChart';
import Sparkline from './Sparkline';
import { StatusChip } from './AiSummaryCard';

type G = 'day' | 'month' | 'year';
interface Metric { label: string; unit: string; dec: number }
interface Hist {
  source: string; primary: Metric; secondary: Metric; cmpLabel: string;
  points: { key: string; label: string; days: number; p: number; s: number; change: number | null }[];
  stats: { total: number; avg: number; secondary: number; max: { label: string; p: number } };
  explain: string[];
}
interface Ins { status: 'ok' | 'watch' | 'alert'; headline: string; bullets: { text: string; level: string }[]; suggestions: string[]; narrative?: string; source: 'rules' | 'llm' }

const TABS: { g: G; name: string; span: string; per: string }[] = [
  { g: 'day', name: 'รายวัน', span: '30 วันล่าสุด', per: 'วัน' },
  { g: 'month', name: 'รายเดือน', span: '12 เดือนล่าสุด', per: 'เดือน' },
  { g: 'year', name: 'รายปี', span: '3 ปีล่าสุด (พ.ศ.)', per: 'ปี' },
];

export default function InsightReport({ id }: { id: string }) {
  const u = utilityInfo(id)!;
  const [g, setG] = useState<G>('day');
  const [h, setH] = useState<Hist | null>(null);
  const [ins, setIns] = useState<Ins | null>(null);

  useEffect(() => {
    let off = false;
    fetch(`/api/insights?utility=${id}`).then((r) => r.json()).then((j) => { if (!off) setIns(j.insights[0]); }).catch(() => {});
    return () => { off = true; };
  }, [id]);
  useEffect(() => {
    let off = false; setH(null);
    fetch(`/api/history?utility=${id}&g=${g}`).then((r) => r.json()).then((j) => { if (!off) setH(j); }).catch(() => {});
    return () => { off = true; };
  }, [id, g]);

  const tab = TABS.find((t) => t.g === g)!;
  return (
    <div className="page">
      <div className="crumb"><Link href="/insights">← สรุป AI ทุกหมวด</Link> · <Link href={`/u/${id}`}>ดูข้อมูล Real-time</Link></div>
      <h1><i style={{ background: u.color }} />สรุปพลังงาน: {u.name}</h1>

      <div className="card ai" style={{ ['--c' as string]: u.color }}>
        <div className="aihead"><span className="aitag">AI วิเคราะห์</span>{ins && <StatusChip s={ins.status} />}
          <small>{ins?.source === 'llm' ? 'เรียบเรียงโดย Claude จากตัวเลขที่คำนวณไว้' : 'วิเคราะห์ด้วยกฎ/สถิติ (rule-based)'}</small></div>
        {!ins ? <div className="skeleton" /> : (
          <>
            <p className="ailine">{ins.narrative ?? ins.headline}</p>
            <ul className="aibul">{ins.bullets.map((b, i) => <li key={i} className={b.level}>{b.text}</li>)}</ul>
            <div className="aitips"><b>ข้อเสนอแนะ</b>{ins.suggestions.map((t, i) => <div key={i}>• {t}</div>)}</div>
          </>
        )}
      </div>

      <div className="tabs">
        {TABS.map((t) => <button key={t.g} className={t.g === g ? 'on' : ''} onClick={() => setG(t.g)}>{t.name}</button>)}
      </div>

      {!h ? <div className="card skeleton" style={{ height: 260 }} /> : (
        <>
          <div className="grid kpis">
            <div className="card"><div className="lbl">รวม {tab.span}</div><div className="big">{fmt(h.stats.total, h.primary.dec)} <small>{h.primary.unit}</small></div></div>
            <div className="card"><div className="lbl">เฉลี่ยต่อ{tab.per}</div><div className="big">{fmt(h.stats.avg, h.primary.dec)} <small>{h.primary.unit}</small></div></div>
            <div className="card"><div className="lbl">สูงสุด ({h.stats.max.label})</div><div className="big">{fmt(h.stats.max.p, h.primary.dec)} <small>{h.primary.unit}</small></div></div>
            <div className="card"><div className="lbl">{h.secondary.label}{g === 'day' ? ' (เฉลี่ยช่วงนี้)' : ' (เฉลี่ยช่วงนี้)'}</div><div className="big">{fmt(h.stats.secondary, h.secondary.dec)} <small>{h.secondary.unit}</small></div></div>
          </div>

          <h2>{h.primary.label} ({h.primary.unit}) — {tab.name}</h2>
          <div className="card"><BarChart data={h.points.map((p) => ({ label: p.label, v: p.p, change: p.change }))} color={u.color} unit={h.primary.unit} dec={h.primary.dec} /></div>

          <h2>{h.secondary.label} ({h.secondary.unit})</h2>
          <div className="card"><Sparkline data={h.points.map((p) => p.s)} color={u.color} height={90} />
            <div className="lbl" style={{ marginTop: 6 }}>ต่ำสุด {fmt(Math.min(...h.points.map((p) => p.s)), h.secondary.dec)} · สูงสุด {fmt(Math.max(...h.points.map((p) => p.s)), h.secondary.dec)} {h.secondary.unit}</div></div>

          <h2>ข้อสังเกตจากข้อมูล{tab.name}</h2>
          <div className="card"><ul className="aibul">{h.explain.map((t, i) => <li key={i}>{t}</li>)}</ul>
            <div className="lbl">ข้อสังเกตเหล่านี้คำนวณจากตัวเลข ยังไม่ยืนยันสาเหตุ ควรตรวจสอบหน้างานประกอบ</div></div>

          <h2>ตารางข้อมูล{tab.name}</h2>
          <div className="card tbl">
            <table>
              <thead><tr><th>{tab.per === 'วัน' ? 'วันที่' : tab.per}</th><th className="num">{h.primary.unit}</th><th className="num">{h.secondary.unit}</th><th className="num">{h.cmpLabel}</th></tr></thead>
              <tbody>{[...h.points].reverse().map((p) => (
                <tr key={p.key}><td>{p.label}</td><td className="num">{fmt(p.p, h.primary.dec)}</td><td className="num">{fmt(p.s, h.secondary.dec)}</td>
                  <td className={`num ${p.change == null ? '' : p.change > 10 ? 'up' : p.change < -10 ? 'dn' : ''}`}>{p.change == null ? '—' : `${p.change >= 0 ? '+' : ''}${p.change.toFixed(1)}%`}</td></tr>
              ))}</tbody>
            </table>
          </div>
          {h.source === 'mock' && <div className="alert warn">ข้อมูลย้อนหลังในหน้านี้เป็นข้อมูลจำลอง (mockup) — เมื่อใช้งานจริงต้องเก็บค่าจากมิเตอร์ลงฐานข้อมูลก่อน</div>}
        </>
      )}
    </div>
  );
}
