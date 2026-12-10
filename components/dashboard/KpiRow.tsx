'use client';
import { memo, useEffect, useMemo, useState } from 'react';
import { useData } from '@/components/DataProvider';
import Sparkline from '@/components/Sparkline';
import Icon from '@/components/shell/Icon';
import type { OverviewReport } from '@/lib/overview';

interface Card { key: string; label: string; icon: string; color: string; value: number | null; dec: number; unit: string; base: number | null; spark: number[]; note?: string; est?: boolean }
const fmt = (v: number | null, d: number) => (v == null || !Number.isFinite(v) ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));

const Trend = memo(function Trend({ v, b, unit, dec }: { v: number | null; b: number | null; unit: string; dec: number }) {
  if (v == null || b == null || !b) return <span className="kpi-t na">ยังไม่มีฐานเปรียบเทียบ</span>;
  const p = ((v - b) / b) * 100; const flat = Math.abs(p) < 2;
  return (
    <span className={`kpi-t ${flat ? 'flat' : p > 0 ? 'up' : 'down'}`} title={`เทียบค่าเฉลี่ย 7 วัน = ${fmt(b, dec)} ${unit}`}>
      <b>{flat ? '≈' : p > 0 ? '▲' : '▼'} {p >= 0 ? '+' : ''}{p.toFixed(1)}%</b><i>ฐาน {fmt(b, dec)}</i>
    </span>
  );
});

export default function KpiRow() {
  const { snap, hist, connected } = useData();
  const [ov, setOv] = useState<OverviewReport | null>(null);
  useEffect(() => {
    let alive = true; const load = () => { void fetch('/api/overview', { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (alive) setOv(j); }).catch(() => undefined); };
    load(); const t = setInterval(load, 300_000); return () => { alive = false; clearInterval(t); };
  }, []);
  const k = snap?.kpi; const live = !!snap && connected;
  const fuel = snap?.meters.find((m) => m.id === 'FO-01')?.v.flow ?? null;
  const rate = ov?.tariff, ef = ov?.ef;
  const cards = useMemo<Card[]>(() => {
    const grid = hist['kpi.gridKw'] ?? [], fl = hist['FO-01.flow'] ?? [], wt = hist['kpi.waterM3h'] ?? [];
    const n = Math.min(grid.length, fl.length, wt.length);
    const costSeries = rate ? Array.from({ length: n }, (_, i) => grid[grid.length - n + i] * rate.elec + fl[fl.length - n + i] * rate.fuel + wt[wt.length - n + i] * rate.water) : [];
    const co2Series = ef ? Array.from({ length: n }, (_, i) => grid[grid.length - n + i] * ef.grid + fl[fl.length - n + i] * ef.fuel) : [];
    const cost = live && rate && k ? k.gridKw * rate.elec + (fuel ?? 0) * rate.fuel + k.waterM3h * rate.water : null;
    const co2 = live && ef && k ? k.gridKw * ef.grid + (fuel ?? 0) * ef.fuel : null;
    const b = ov?.base;
    return [
      { key: 'demand', label: 'Electrical demand', icon: 'zap', color: '#facc15', value: live ? k!.loadKw : null, dec: 0, unit: 'kW', base: b?.loadKw ?? null, spark: hist['kpi.loadKw'] ?? [] },
      { key: 'kwh', label: 'Electricity (เมื่อวาน)', icon: 'chart', color: '#facc15', value: ov?.yesterday.kwh ?? null, dec: 0, unit: 'kWh', base: b?.kwhDay ?? null, spark: ov?.daily14.kwh ?? [] },
      { key: 'steam', label: 'Steam production', icon: 'flame', color: '#a78bfa', value: live ? k!.steamTph : null, dec: 2, unit: 't/h', base: b?.steamTph ?? null, spark: hist['kpi.steamTph'] ?? [] },
      { key: 'fuel', label: 'Fuel consumption', icon: 'drop', color: '#ff8a3d', value: live ? fuel : null, dec: 0, unit: 'L/h', base: b?.fuelLh ?? null, spark: fl },
      { key: 'air', label: 'Compressed air', icon: 'wind', color: '#00e5a0', value: live ? k!.airFlow : null, dec: 1, unit: 'Nm³/min', base: b?.airNm3min ?? null, spark: hist['kpi.airFlow'] ?? [] },
      { key: 'water', label: 'Water consumption', icon: 'drop', color: '#00d9ff', value: live ? k!.waterM3h : null, dec: 1, unit: 'm³/h', base: b?.waterM3h ?? null, spark: wt },
      { key: 'cost', label: 'Energy cost', icon: 'coin', color: '#ffb020', value: cost, dec: 0, unit: '฿/h', base: b?.costPerH ?? null, spark: costSeries, est: true, note: 'ประมาณ' },
      { key: 'co2', label: 'Carbon emissions', icon: 'leaf', color: '#00e5a0', value: co2, dec: 0, unit: 'kgCO₂e/h', base: b?.co2PerH ?? null, spark: co2Series, est: true, note: 'ประมาณ' },
      { key: 'sec', label: 'Energy intensity (เมื่อวาน)', icon: 'gauge', color: '#00d9ff', value: ov?.yesterday.intensity ?? null, dec: 0, unit: 'kWh/ตัน', base: b?.intensity ?? null, spark: ov?.daily14.intensity ?? [] },
    ];
  }, [hist, k, fuel, live, ov, rate, ef]);
  return (
    <section className="kpis9" aria-label="ตัวชี้วัดหลัก">
      {cards.map((c) => (
        <article key={c.key} className="kpi" style={{ ['--c' as string]: c.color }}>
          <div className="kpi-h"><span className="kpi-ic"><Icon n={c.icon} size={16} /></span><span className="kpi-l">{c.label}</span>{c.note && <em>{c.note}</em>}</div>
          <div className="kpi-v">{fmt(c.value, c.dec)}<small>{c.unit}</small></div>
          <Trend v={c.value} b={c.base} unit={c.unit} dec={c.dec} />
          <div className="kpi-sp">{c.spark.length > 1 ? <Sparkline data={c.spark.slice(-90)} color={c.color} height={34} /> : <div className="kpi-nosp">ไม่มีข้อมูลย้อนหลัง</div>}</div>
        </article>
      ))}
      {ov && !ov.flags.dailyUploaded && <div className="kpi-note">ฐานเปรียบเทียบ = ค่าเฉลี่ย 7 วันจาก<b>ข้อมูลจำลอง</b> · ค่าเงิน/คาร์บอนเป็นการประมาณจากอัตราตัวอย่าง{ov.flags.tariffIsSample ? '' : ''} (ตั้งค่าจริงได้ที่หน้าข้อมูล/ตัวแปร env)</div>}
    </section>
  );
}
