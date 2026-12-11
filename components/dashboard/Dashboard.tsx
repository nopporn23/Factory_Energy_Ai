'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { UtilityId } from '@/lib/types';
import { UTILITIES, utilityInfo } from '@/lib/utilities';
import { fmt } from '@/lib/format';
import { useData } from '@/components/DataProvider';
import { useSceneData } from '@/components/useSceneData';
import KpiStrip from '@/components/KpiStrip';
import Sparkline from '@/components/Sparkline';
import AiSummaryCard from '@/components/AiSummaryCard';
import Icon from '@/components/shell/Icon';
import KpiRow from './KpiRow';
import { computeEquipment, STATUS_COLOR, STATUS_TH, type Layer } from '@/components/scene/equipment';
import { PRESETS, type Preset } from '@/components/Scene';
import './dashboard.css';

const Scene = dynamic(() => import('@/components/Scene'), { ssr: false, loading: () => <div className="loading">กำลังโหลดแบบจำลอง 3D…</div> });
const LAYERS: { id: Layer; label: string; color: string }[] = [
  { id: 'electric', label: 'ไฟฟ้า', color: 'var(--u-elec)' }, { id: 'steam', label: 'ไอน้ำ', color: 'var(--u-steam)' }, { id: 'water', label: 'น้ำ', color: 'var(--u-water)' },
  { id: 'air', label: 'ลมอัด', color: 'var(--u-air)' }, { id: 'fuel', label: 'เชื้อเพลิง', color: 'var(--u-fuel)' }, { id: 'solar', label: 'Solar', color: 'var(--u-solar)' },
];
const EQ_PRESET: Record<string, Preset> = { furnace: 'furnace', boiler: 'boiler', fuel: 'boiler', compressor: 'compressor', solar: 'solar', tank: 'water', cooling: 'water', substation: 'overview' };

function Gauge({ v, lo, label, sub }: { v: number; lo: number; label: string; sub: string }) {
  const p = Math.max(0, Math.min(100, v)) / 100, R = 52, C = Math.PI * R; // ครึ่งวงกลม
  return (
    <div className="gauge">
      <svg viewBox="0 0 140 84" role="img" aria-label={`${label} ${v.toFixed(1)}%`}>
        <path d="M18 74a52 52 0 0 1 104 0" fill="none" stroke="rgba(120,150,200,.2)" strokeWidth="11" strokeLinecap="round" />
        <path d="M18 74a52 52 0 0 1 104 0" fill="none" stroke={v < lo ? 'var(--amber)' : 'var(--emerald)'} strokeWidth="11" strokeLinecap="round" strokeDasharray={`${C * p} ${C}`} style={{ transition: 'stroke-dasharray .8s' }} />
        <text x="70" y="66" textAnchor="middle" className="gv">{v.toFixed(1)}<tspan className="gu">%</tspan></text>
      </svg>
      <div className="gl"><b>{label}</b><span>{sub}</span></div>
    </div>
  );
}

export default function Dashboard() {
  const { snap, hist, connected, stale, lastUpdate } = useData();
  const data = useSceneData();
  const [sel, setSel] = useState<UtilityId | null>(null);
  const [selEquip, setSelEquip] = useState<string | null>(null);
  const [layers, setLayers] = useState<Record<Layer, boolean>>({ electric: true, solar: true, water: true, steam: true, air: true, fuel: true });
  const [night, setNight] = useState(true);
  const [preset, setPreset] = useState<Preset | null>(null);
  const [rot, setRot] = useState(true);
  useEffect(() => { try { setNight(localStorage.getItem('scene.night') !== '0'); } catch { /* ignore */ } }, []);
  const flipNight = () => setNight((n) => { try { localStorage.setItem('scene.night', n ? '0' : '1') } catch { /* ignore */ } return !n; });

  const live = !!snap && connected && !stale;
  const equip = useMemo(() => computeEquipment(data, snap?.alerts ?? [], live), [data, snap?.alerts, live]);
  const eq = equip.find((e) => e.id === selEquip) ?? null;
  const su = sel ? utilityInfo(sel) : null;
  const k = snap?.kpi;
  const online = UTILITIES.map((u) => { const m = (snap?.meters ?? []).filter((x) => x.utility === u.id); const on = m.filter((x) => x.online).length; const al = snap?.alerts.filter((a) => a.utility === u.id) ?? []; return { u, total: m.length, on, st: al.some((a) => a.level === 'crit') ? 'crit' : al.length || on < m.length ? 'warn' : 'ok' }; });
  const pick = (id: string) => { const e = equip.find((x) => x.id === id); setSelEquip((p) => (p === id ? null : id)); if (e) { setSel(e.utility); setPreset(EQ_PRESET[id] ?? 'overview'); } };

  return (
    <div className="cc">
      <div className="cc-main">
        <section className="cc-stage" aria-label="แบบจำลองโรงงาน 3D">
          <Scene data={data} selected={sel} onSelect={(u) => { setSel((p) => (p === u ? null : u)); setSelEquip(null); }} layers={layers} night={night} equip={equip} selEquip={selEquip} onEquip={pick} preset={preset} autoRotate={rot} />
          <div className="stage-top">
            <div className="stage-layers" role="group" aria-label="เปิด/ปิดระบบสาธารณูปโภค">
              {LAYERS.map((l) => <button key={l.id} className={layers[l.id] ? 'on' : ''} style={{ ['--c' as string]: l.color }} aria-pressed={layers[l.id]} onClick={() => setLayers((p) => ({ ...p, [l.id]: !p[l.id] }))}><i />{l.label}</button>)}
            </div>
            <div className="stage-ctl">
              <select value={preset ?? ''} onChange={(e) => setPreset((e.target.value || null) as Preset | null)} aria-label="มุมกล้อง"><option value="">มุมกล้อง…</option>{(Object.keys(PRESETS) as Preset[]).map((p) => <option key={p} value={p}>{PRESETS[p].label}</option>)}</select>
              <button className={rot ? 'on' : ''} onClick={() => setRot((r) => !r)} aria-pressed={rot} title="หมุนอัตโนมัติ">⟳</button>
              <button onClick={flipNight} aria-label="สลับกลางวัน/กลางคืน" title="กลางวัน/กลางคืน">{night ? '🌙' : '☀️'}</button>
            </div>
          </div>
          <div className="stage-bot">
            <div className="stage-leg">{(['running', 'warning', 'alarm', 'stopped'] as const).map((s) => <span key={s}><i style={{ background: STATUS_COLOR[s] }} />{STATUS_TH[s]}</span>)}</div>
            <div className="stage-src">
              {!snap || !connected ? <span className="ds-chip crit">ไม่มีข้อมูล</span> : snap.source === 'mock' ? <span className="ds-chip demo">DEMO DATA</span> : <span className="ds-chip ok">LIVE DATA</span>}
              {lastUpdate && <small>อัปเดต {new Date(lastUpdate).toLocaleTimeString('th-TH', { hour12: false })}</small>}
            </div>
          </div>
          {eq && (
            <div className="eq-panel" role="dialog" aria-label={eq.name}>
              <div className="eq-h"><b>{eq.name}</b><button onClick={() => setSelEquip(null)} aria-label="ปิด"><Icon n="x" size={16} /></button></div>
              <div className="eq-s"><span className="ds-dot" style={{ background: STATUS_COLOR[eq.status] }} />{STATUS_TH[eq.status]}</div>
              {eq.values.map(([a, b]) => <div key={a} className="eq-r"><span>{a}</span><b>{b}</b></div>)}
              <Link href={eq.page} className="eq-more">รายละเอียดมิเตอร์ →</Link>
            </div>
          )}
          <div className="stage-hint">คลิกจุดสถานะบนโมเดลเพื่อดูรายละเอียดอุปกรณ์ · ลากเพื่อหมุน · ล้อเมาส์/บีบนิ้วเพื่อซูม</div>
        </section>

        <aside className="cc-side">
          <div className="ds-card">
            <h3>โหลดไฟฟ้ารวม <span className="hint">3 นาทีล่าสุด · kW</span></h3>
            <div className="ld-v">{fmt(k?.loadKw, 0)}<small>kW</small></div>
            <Sparkline data={hist['kpi.loadKw'] ?? []} color="#facc15" height={74} />
            <div className="ld-s"><span><i style={{ background: 'var(--u-elec)' }} />Grid {fmt(k?.gridKw, 0)}</span><span><i style={{ background: 'var(--u-solar)' }} />Solar {fmt(k?.solarKw, 0)} ({fmt(k?.solarSharePct, 1)}%)</span></div>
            <Link href="/analytics" className="more-l">กราฟวิเคราะห์ทั้งหมด →</Link>
          </div>
          <div className="ds-card">
            <h3>Boiler Efficiency <em className="est">ประมาณ</em></h3>
            <Gauge v={k?.boilerEffPct ?? 0} lo={75} label="ประสิทธิภาพ Boiler" sub="เกณฑ์เตือนตัวอย่าง 75%" />
          </div>
          <div className="ds-card">
            <h3>สถานะระบบ <span className="hint">มิเตอร์ออนไลน์</span></h3>
            {online.map(({ u, total, on, st }) => <div key={u.id} className="sys-r"><span className={`ds-dot ${st}`} /><span className="sn">{u.short}</span><span className="sv">{on}/{total}</span></div>)}
          </div>
          {su && (
            <div className="ds-card sel" style={{ ['--c' as string]: su.color }}>
              <h3>{su.name}<button className="x" onClick={() => { setSel(null); setSelEquip(null); }} aria-label="ปิด">×</button></h3>
              <KpiStrip utility={su.id} />
              <Link href={`/u/${su.id}`} className="more-l">ดูรายละเอียดมิเตอร์ทั้งหมด →</Link>
            </div>
          )}
          <div className="ds-card">
            <h3>การแจ้งเตือน {snap && <span className={`ds-chip ${snap.alerts.some((a) => a.level === 'crit') ? 'crit' : snap.alerts.length ? 'warn' : 'ok'}`}>{snap.alerts.length}</span>}</h3>
            {snap && snap.alerts.length === 0 && <div className="okmsg">ทุกระบบปกติ</div>}
            {snap?.alerts.slice(0, 4).map((a) => <div key={a.id} className={`alert ${a.level}`}>{a.text}</div>)}
            <Link href="/alarms" className="more-l">ศูนย์แจ้งเตือน →</Link>
          </div>
          <AiSummaryCard />
        </aside>
      </div>
      <KpiRow />
      <nav className="cc-short" aria-label="ทางลัด">
        {[['/ai', 'cpu', 'AI วิเคราะห์พลังงาน'], ['/ml', 'trend', 'คาดการณ์การใช้พลังงาน'], ['/alarms', 'bell', 'แจ้งเตือนอัจฉริยะ'], ['/report', 'file', 'รายงาน KPI'], ['/carbon', 'leaf', 'คาร์บอน (CO₂)']].map(([h, i, t]) => <Link key={h} href={h}><Icon n={i} size={18} />{t}</Link>)}
      </nav>
    </div>
  );
}
