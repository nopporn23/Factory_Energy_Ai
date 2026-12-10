'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { useData } from '@/components/DataProvider';
import Sparkline from '@/components/Sparkline';
import { useSceneData } from '@/components/useSceneData';
import { useInsights, StatusChip } from '@/components/AiSummaryCard';
import { utilityInfo } from '@/lib/utilities';
import { fmt } from '@/lib/format';
import { computeEquipment } from '@/components/scene/equipment';
import { CEMS_LIMITS } from '@/lib/limits';
import type { CarbonReport } from '@/lib/carbon';
import type { CostReport } from '@/lib/cost';

const Scene = dynamic(() => import('@/components/Scene'), { ssr: false, loading: () => <div className="loading">กำลังโหลดแบบจำลอง 3D…</div> });

const T = ({ l, v, u, c, bad, sub }: { l: string; v: string; u?: string; c?: string; bad?: boolean; sub?: string }) => (
  <div className="tvk" style={{ ['--c' as string]: bad ? 'var(--crit)' : c ?? 'var(--tx)' }}>
    <div className="tvl">{l}</div>
    <div className="tvv">{v}<small>{u}</small></div>
    {sub && <div className="tvs">{sub}</div>}
  </div>
);

export default function Page() {
  const { snap, meter, hist, connected } = useData();
  const data = useSceneData();
  const insights = useInsights(30_000);
  const [now, setNow] = useState<Date | null>(null);
  const [cost, setCost] = useState<CostReport | null>(null);
  const [carbon, setCarbon] = useState<CarbonReport | null>(null);
  const [devs, setDevs] = useState<{ devices: { id: string; name: string; online: boolean }[] } | null>(null);
  const [rot, setRot] = useState(0);

  useEffect(() => { setNow(new Date()); const t = setInterval(() => { setNow(new Date()); setRot((x) => x + 1); }, 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    const load = () => {
      void fetch('/api/cost').then((r) => r.json()).then(setCost).catch(() => undefined);
      void fetch('/api/carbon').then((r) => r.json()).then(setCarbon).catch(() => undefined);
      void fetch('/api/devices').then((r) => r.json()).then(setDevs).catch(() => undefined);
    };
    load(); const t = setInterval(load, 60_000); return () => clearInterval(t);
  }, []);
  // เข้าโหมด TV แล้วเต็มจอทันที (ถ้าเบราว์เซอร์ไม่อนุญาต จะเข้าเต็มจอเมื่อแตะหน้าจอครั้งแรก)
  useEffect(() => {
    const el = document.documentElement;
    if (!document.fullscreenElement) void el.requestFullscreen?.().catch(() => undefined);
    const once = () => { if (!document.fullscreenElement) void el.requestFullscreen?.().catch(() => undefined); };
    window.addEventListener('pointerdown', once, { once: true });
    return () => { window.removeEventListener('pointerdown', once); if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); };
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'f') { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.(); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);

  const k = snap?.kpi; const v = (id: string, f: string) => meter(id)?.v[f] ?? 0;
  const alerts = snap?.alerts ?? [];
  const off = devs?.devices.filter((d) => !d.online) ?? [];
  const tot = cost?.cats.find((c) => c.key === 'total');
  const worst = insights?.some((i) => i.status === 'alert') ? 'alert' : insights?.some((i) => i.status === 'watch') ? 'watch' : 'ok';
  // เวียนแสดงข้อเสนอแนะจาก AI ทีละหมวด (ทุก 10 วินาที)
  const withSug = (insights ?? []).filter((i) => i.suggestions.length > 0);
  const cur = withSug.length ? withSug[Math.floor(rot / 10) % withSug.length] : null;
  const curUi = cur ? utilityInfo(cur.utility) : null;

  return (
    <div className="tv">
      <header className="tvbar">
        <b>Factory Energy</b>
        <span className="tvdot" style={{ background: connected ? 'var(--ok)' : 'var(--crit)' }} />
        <span>{snap?.source === 'mock' ? 'ข้อมูลจำลอง' : connected ? 'LIVE · Modbus' : 'ขาดการเชื่อมต่อ'}</span>
        {alerts.length > 0 && <span className="tvalert">⚠ {alerts.length} แจ้งเตือน</span>}
        <span className="tvclock">{now ? `${now.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })} ${now.toLocaleTimeString('th-TH')}` : ''}</span>
        <button className="tvbtn" onClick={() => (document.fullscreenElement ? void document.exitFullscreen() : void document.documentElement.requestFullscreen?.())}>⛶ เต็มจอ</button>
        <a className="tvbtn" href="/">ออก</a>
      </header>

      <div className="tvmain">
        <aside className="tvcol">
          <T l="โหลดรวมโรงงาน" v={fmt(k?.loadKw, 0)} u=" kW" c="#fbbf24" sub={`Grid ${fmt(k?.gridKw, 0)} · Solar ${fmt(k?.solarKw, 0)} kW (${fmt(k?.solarSharePct, 1)}%)`} />
          <div className="tvk" style={{ padding: '6px 10px' }}><Sparkline data={hist['kpi.loadKw'] ?? []} color="#fbbf24" height={46} /></div>
          <div className="tvk2">
            <T l="Power Factor" v={fmt(v('EM-01', 'pf'), 2)} c="#34d399" bad={v('EM-01', 'pf') > 0 && v('EM-01', 'pf') < 0.85} />
            <T l="ไอน้ำ" v={fmt(k?.steamTph, 2)} u=" t/h" c="#e2e8f0" sub={`${fmt(v('SM-01', 'pressure'), 1)} bar`} />
            <T l="Boiler Eff. (ประมาณ)" v={fmt(k?.boilerEffPct, 1)} u=" %" c="#34d399" />
            <T l="น้ำเข้าโรงงาน" v={fmt(k?.waterM3h, 1)} u=" m³/h" c="#38bdf8" sub={`ถัง ${fmt(v('WL-01', 'level'), 0)}%`} />
            <T l="ลมอัด" v={fmt(k?.airFlow, 1)} u=" Nm³/m" c="#34d399" sub={`${fmt(v('AM-01', 'pressure'), 1)} bar`} />
            <T l="น้ำมันเตา" v={fmt(v('FO-01', 'flow'), 0)} u=" L/h" c="#fb923c" sub={`${fmt(v('FO-01', 'temp'), 0)} °C`} />
          </div>
        </aside>

        <section className="tvscene"><Scene data={data} selected={null} onSelect={() => undefined} cam={[[44, 20, 46], [2, 4, -3]]} tour autoRotate={false} equip={computeEquipment(data, snap?.alerts ?? [], !!snap && connected)} /></section>

        <aside className="tvcol">
          <div className="tvk tvai">
            <div className="tvl">สรุปจาก AI <StatusChip s={worst as 'ok' | 'watch' | 'alert'} /></div>
            {!insights && <div className="skeleton" style={{ height: 120 }} />}
            {insights?.map((i) => {
              const ui = utilityInfo(i.utility);
              return <div key={i.utility} className="tvairow"><i style={{ background: ui?.color }} /><div><b>{ui?.short ?? i.name}</b> <StatusChip s={i.status} /><div className="h">{i.headline.replace(/^(ปกติ|เฝ้าระวัง|ผิดปกติ) — /, '')}</div></div></div>;
            })}
            {cur && curUi && (
              <div className="tvsug" key={cur.utility}>
                <div className="tvl">ข้อเสนอแนะ · {curUi.short}</div>
                {cur.suggestions.slice(0, 2).map((s, n) => <div key={n}>• {s}</div>)}
              </div>
            )}
          </div>
          <div className="tvk">
            <div className="tvl">การแจ้งเตือน ({alerts.length})</div>
            {alerts.length === 0 ? <div className="tvok">✔ ทุกระบบปกติ</div> : alerts.slice(0, 4).map((a) => <div key={a.id} className={`alert ${a.level}`} style={{ marginTop: 6 }}>{a.text}</div>)}
            {off.length > 0 && <div className="alert warn" style={{ marginTop: 6 }}>อุปกรณ์ Offline: {off.map((d) => d.id).join(', ')}</div>}
          </div>
        </aside>
      </div>

      <footer className="tvfoot">
        <T l="CEMS NOx" v={fmt(v('CE-01', 'nox'), 0)} u=" ppm" c="#a78bfa" bad={v('CE-01', 'nox') > CEMS_LIMITS.nox} />
        <T l="CEMS SO₂" v={fmt(v('CE-01', 'so2'), 0)} u=" ppm" c="#a78bfa" bad={v('CE-01', 'so2') > CEMS_LIMITS.so2} />
        <T l="ฝุ่น" v={fmt(v('CE-01', 'dust'), 0)} u=" mg/Nm³" c="#a78bfa" bad={v('CE-01', 'dust') > CEMS_LIMITS.dust} />
        <T l="O₂ ปล่อง" v={fmt(v('CE-01', 'o2'), 1)} u=" %" c="#a78bfa" />
        <T l="ค่าใช้จ่ายเดือนที่แล้ว" v={tot ? `฿${(tot.last / 1e6).toFixed(2)}` : '—'} u=" ล้าน" c="#34d399" sub={tot?.momPct != null ? `${tot.momPct >= 0 ? '▲ +' : '▼ '}${tot.momPct.toFixed(1)}% MoM` : undefined} />
        <T l="คาดการณ์เดือนนี้" v={cost ? `฿${(cost.current.forecast / 1e6).toFixed(2)}` : '—'} u=" ล้าน" c="#34d399" />
        <T l="Carbon เดือนที่แล้ว" v={carbon ? carbon.last.total.toFixed(0) : '—'} u=" tCO₂e" c="#f97316" />
        <T l="อุปกรณ์ Modbus" v={devs ? `${devs.devices.length - off.length}/${devs.devices.length}` : '—'} u=" ออนไลน์" c="#38bdf8" bad={off.length > 0} />
      </footer>
      <div className="tvhint">ข้อมูลย้อนหลัง/ค่าใช้จ่าย/คาร์บอนเป็นข้อมูลจำลองและอัตราตัวอย่าง (การประมาณ) · กด F เต็มจอ</div>
    </div>
  );
}
