'use client';
import dynamic from 'next/dynamic';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useData } from '@/components/DataProvider';
import Sparkline from '@/components/Sparkline';
import { fmt } from '@/lib/format';
import { CEMS_LIMITS } from '@/lib/limits';
import type { CarbonReport } from '@/lib/carbon';
import type { CostReport } from '@/lib/cost';

const Dashboard = dynamic(() => import('@/components/Dashboard'), { ssr: false });
const TITLES = ['ภาพรวม 3D', 'พลังงานไฟฟ้า & Solar', 'ไอน้ำ & Boiler', 'น้ำ & ลมอัด', 'ค่าใช้จ่าย & คาร์บอน', 'การแจ้งเตือน & อุปกรณ์'];

const Tile = ({ label, value, unit, color, sub, bad }: { label: string; value: string; unit?: string; color?: string; sub?: string; bad?: boolean }) => (
  <div className="tvtile" style={{ ['--c' as string]: bad ? 'var(--crit)' : color ?? 'var(--tx)' }}>
    <div className="tvl">{label}</div>
    <div className="tvv">{value}<small>{unit}</small></div>
    {sub && <div className="tvs">{sub}</div>}
  </div>
);

function TvInner() {
  const sp = useSearchParams();
  const interval = Math.min(120, Math.max(5, Number(sp.get('interval')) || 15));
  const { snap, meter, hist, connected } = useData();
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tick, setTick] = useState(0);
  const [now, setNow] = useState(new Date());
  const [cost, setCost] = useState<CostReport | null>(null);
  const [carbon, setCarbon] = useState<CarbonReport | null>(null);
  const [devs, setDevs] = useState<{ devices: { id: string; name: string; online: boolean }[] } | null>(null);
  const N = TITLES.length;
  const go = useCallback((d: number) => { setSlide((s) => (s + d + N) % N); setTick(0); }, [N]);

  useEffect(() => { const t = setInterval(() => { setNow(new Date()); if (!paused) setTick((x) => x + 1); }, 1000); return () => clearInterval(t); }, [paused]);
  useEffect(() => { if (tick >= interval) go(1); }, [tick, interval, go]);
  useEffect(() => {
    const load = () => {
      void fetch('/api/cost').then((r) => r.json()).then(setCost).catch(() => undefined);
      void fetch('/api/carbon').then((r) => r.json()).then(setCarbon).catch(() => undefined);
      void fetch('/api/devices').then((r) => r.json()).then(setDevs).catch(() => undefined);
    };
    load(); const t = setInterval(load, 60_000); return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === ' ') { e.preventDefault(); setPaused((p) => !p); }
      else if (e.key.toLowerCase() === 'f') { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.(); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [go]);

  const k = snap?.kpi; const v = (id: string, f: string) => meter(id)?.v[f] ?? 0;
  const alerts = snap?.alerts ?? [];
  const off = devs?.devices.filter((d) => !d.online) ?? [];
  const t = cost?.cats.find((c) => c.key === 'total');

  return (
    <div className="tv">
      <header className="tvbar">
        <b>Factory Energy</b><span className="tvt">{TITLES[slide]}</span>
        <span className={`tvdot ${connected ? 'ok' : 'bad'}`} />{snap?.source === 'mock' ? 'ข้อมูลจำลอง' : connected ? 'LIVE · Modbus' : 'ขาดการเชื่อมต่อ'}
        {alerts.length > 0 && <span className="tvalert">⚠ {alerts.length} แจ้งเตือน</span>}
        <span className="tvclock">{now.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })} {now.toLocaleTimeString('th-TH')}</span>
      </header>
      <div className="tvbody">
        {slide === 0 && <Dashboard />}
        {slide === 1 && (
          <div className="tvgrid">
            <Tile label="โหลดรวมโรงงาน" value={fmt(k?.loadKw, 0)} unit=" kW" color="#fbbf24" />
            <Tile label="ซื้อจากการไฟฟ้า (Grid)" value={fmt(k?.gridKw, 0)} unit=" kW" color="#fbbf24" />
            <Tile label="Solar" value={fmt(k?.solarKw, 0)} unit=" kW" color="#fb923c" sub={`สัดส่วน ${fmt(k?.solarSharePct, 1)}%`} />
            <Tile label="Power Factor (Main)" value={fmt(v('EM-01', 'pf'), 2)} color="#34d399" bad={v('EM-01', 'pf') > 0 && v('EM-01', 'pf') < 0.85} />
            <div className="tvspark"><div className="tvl">โหลดรวม (ย้อนหลังล่าสุด)</div><Sparkline data={hist['kpi.loadKw'] ?? []} color="#fbbf24" height={140} /></div>
          </div>
        )}
        {slide === 2 && (
          <div className="tvgrid">
            <Tile label="ไอน้ำ" value={fmt(k?.steamTph, 2)} unit=" t/h" color="#e2e8f0" sub={`ความดัน ${fmt(v('SM-01', 'pressure'), 1)} bar`} />
            <Tile label="Boiler Efficiency (ประมาณ)" value={fmt(k?.boilerEffPct, 1)} unit=" %" color="#34d399" />
            <Tile label="อุณหภูมิน้ำป้อน" value={fmt(v('BW-01', 'temp'), 1)} unit=" °C" color="#38bdf8" />
            <Tile label="อุณหภูมิน้ำมันเตา" value={fmt(v('FO-01', 'temp'), 1)} unit=" °C" color="#fb923c" />
            <Tile label="CEMS NOx" value={fmt(v('CE-01', 'nox'), 0)} unit=" ppm" color="#a78bfa" bad={v('CE-01', 'nox') > CEMS_LIMITS.nox} sub={`เกณฑ์ตัวอย่าง ${CEMS_LIMITS.nox}`} />
            <Tile label="CEMS SO₂" value={fmt(v('CE-01', 'so2'), 0)} unit=" ppm" color="#a78bfa" bad={v('CE-01', 'so2') > CEMS_LIMITS.so2} sub={`เกณฑ์ตัวอย่าง ${CEMS_LIMITS.so2}`} />
            <Tile label="CEMS ฝุ่น" value={fmt(v('CE-01', 'dust'), 0)} unit=" mg/Nm³" color="#a78bfa" bad={v('CE-01', 'dust') > CEMS_LIMITS.dust} sub={`เกณฑ์ตัวอย่าง ${CEMS_LIMITS.dust}`} />
            <Tile label="O₂ ปล่อง" value={fmt(v('CE-01', 'o2'), 1)} unit=" %" color="#a78bfa" />
          </div>
        )}
        {slide === 3 && (
          <div className="tvgrid">
            <Tile label="น้ำเข้าโรงงาน" value={fmt(k?.waterM3h, 1)} unit=" m³/h" color="#38bdf8" />
            <Tile label="ระดับถังน้ำ" value={fmt(v('WL-01', 'level'), 0)} unit=" %" color="#38bdf8" bad={v('WL-01', 'level') > 0 && v('WL-01', 'level') < 20} />
            <Tile label="ลมอัด" value={fmt(k?.airFlow, 1)} unit=" Nm³/min" color="#34d399" sub={`ความดัน ${fmt(v('AM-01', 'pressure'), 1)} bar`} />
            <Tile label="Specific Energy ลมอัด" value={fmt(k?.airSpecific, 2)} unit=" kW/(Nm³/min)" color="#34d399" />
          </div>
        )}
        {slide === 4 && (
          <div className="tvgrid">
            <Tile label="ค่าใช้จ่ายเดือนที่แล้ว (ประมาณ)" value={t ? `฿${(t.last / 1e6).toFixed(2)}` : '—'} unit=" ล้าน" color="#34d399" sub={t?.momPct != null ? `${t.momPct >= 0 ? '▲ +' : '▼ '}${t.momPct.toFixed(1)}% เทียบเดือนก่อน` : ''} />
            <Tile label="เดือนนี้คาดการณ์สิ้นเดือน" value={cost ? `฿${(cost.current.forecast / 1e6).toFixed(2)}` : '—'} unit=" ล้าน" color="#34d399" sub={cost ? `ถึงเมื่อวาน ฿${(cost.current.total / 1e6).toFixed(2)} ล้าน` : ''} />
            <Tile label="Carbon เดือนที่แล้ว (ประมาณ)" value={carbon ? carbon.last.total.toFixed(1) : '—'} unit="tCO₂e" color="#f97316" sub={carbon ? `Scope 1 ${carbon.last.scope1.toFixed(1)} · Scope 2 ${carbon.last.scope2.toFixed(1)}` : ''} />
            <Tile label="Carbon คาดการณ์สิ้นเดือน" value={carbon ? carbon.current.forecast.toFixed(1) : '—'} unit="tCO₂e" color="#f97316" />
            <div className="tvfoot">ข้อมูลย้อนหลังเป็นข้อมูลจำลอง · อัตราค่าพลังงานและ Emission Factor อาจเป็นค่าตัวอย่าง (การประมาณ)</div>
          </div>
        )}
        {slide === 5 && (
          <div className="tvgrid two">
            <div className="tvlist"><div className="tvl">การแจ้งเตือน ({alerts.length})</div>
              {alerts.length === 0 ? <div className="tvok">✔ ทุกระบบปกติ</div> : alerts.map((a) => <div key={a.id} className={`alert ${a.level} tvrow`}>{a.text}</div>)}</div>
            <div className="tvlist"><div className="tvl">อุปกรณ์ Modbus</div>
              <div className="tvv" style={{ color: off.length ? 'var(--crit)' : 'var(--ok)' }}>{devs ? `${devs.devices.length - off.length}/${devs.devices.length}` : '—'}<small> ออนไลน์</small></div>
              {off.map((d) => <div key={d.id} className="alert warn tvrow">{d.id} {d.name} — Offline</div>)}</div>
          </div>
        )}
      </div>
      <div className="tvprog"><i style={{ width: `${paused ? 100 : (tick / interval) * 100}%`, opacity: paused ? 0.3 : 1 }} /></div>
      <div className="tvhint">← → เปลี่ยนหน้า · Space {paused ? 'เล่นต่อ' : 'หยุด'} · F เต็มจอ · หน้าละ {interval} วินาที (เปลี่ยนด้วย ?interval=20) · <a href="/" style={{ color: 'inherit' }}>ออกจากโหมด TV</a></div>
    </div>
  );
}
export default function Page() { return <Suspense><TvInner /></Suspense>; }
