'use client';
import type { UtilityId } from '@/lib/types';
import { fmt } from '@/lib/format';
import { useData } from './DataProvider';

type Item = { label: string; value: string; unit: string; note?: string };

export default function KpiStrip({ utility }: { utility: UtilityId }) {
  const { snap, meter } = useData();
  if (!snap) return <div className="grid kpis"><div className="card skeleton" /></div>;
  const k = snap.kpi;
  const v = (id: string, key: string) => meter(id)?.v[key] ?? 0;
  const items: Record<UtilityId, Item[]> = {
    electric: [
      { label: 'โหลดรวมโรงงาน', value: fmt(k.loadKw, 0), unit: 'kW', note: 'Grid + Solar' },
      { label: 'ซื้อจากการไฟฟ้า', value: fmt(k.gridKw, 0), unit: 'kW' },
      { label: 'Power Factor (Main)', value: fmt(v('EM-01', 'pf'), 2), unit: '' },
      { label: 'พลังงานสะสม Main', value: fmt(v('EM-01', 'kwh'), 0), unit: 'kWh' },
    ],
    solar: [
      { label: 'กำลังผลิตรวม', value: fmt(k.solarKw, 0), unit: 'kW', note: 'พิกัด 400 kWp' },
      { label: 'สัดส่วนต่อโหลด', value: fmt(k.solarSharePct, 1), unit: '%' },
      { label: 'ผลิตวันนี้', value: fmt(v('PV-01', 'kwhToday') + v('PV-02', 'kwhToday'), 0), unit: 'kWh' },
      { label: 'ผลิตสะสม', value: fmt(v('PV-01', 'kwh') + v('PV-02', 'kwh'), 0), unit: 'kWh' },
    ],
    water: [
      { label: 'น้ำเข้า (การประปา)', value: fmt(k.waterM3h, 1), unit: 'm³/h' },
      { label: 'น้ำกระบวนการผลิต', value: fmt(v('WM-02', 'flow'), 1), unit: 'm³/h' },
      { label: 'ระดับถังเก็บน้ำ', value: fmt(v('WL-01', 'level'), 0), unit: '%' },
      { label: 'น้ำเข้าสะสม', value: fmt(v('WM-01', 'total'), 0), unit: 'm³' },
    ],
    steam: [
      { label: 'อัตราไอน้ำ', value: fmt(k.steamTph, 2), unit: 't/h' },
      { label: 'ประสิทธิภาพ Boiler', value: fmt(k.boilerEffPct, 1), unit: '%', note: 'ประมาณการ' },
      { label: 'ไอน้ำ / น้ำมัน', value: fmt(k.steamPerFuel, 1), unit: 'kg/L' },
      { label: 'อุณหภูมิน้ำเข้า Boiler', value: fmt(v('BW-01', 'temp'), 1), unit: '°C' },
      { label: 'อุณหภูมิน้ำมันเตา', value: fmt(v('FO-01', 'temp'), 1), unit: '°C' },
      { label: 'อุณหภูมิก๊าซปล่อง', value: fmt(v('CE-01', 'temp'), 0), unit: '°C' },
    ],
    air: [
      { label: 'อัตราการไหลลม', value: fmt(k.airFlow, 1), unit: 'Nm³/min' },
      { label: 'ความดัน Header', value: fmt(v('AM-01', 'pressure'), 2), unit: 'bar' },
      { label: 'Specific Power', value: fmt(k.airSpecific, 2), unit: 'kW/(Nm³/min)' },
      { label: 'กำลังไฟคอมเพรสเซอร์', value: fmt(v('AC-01', 'kw'), 0), unit: 'kW' },
    ],
  };
  return (
    <div className="grid kpis">
      {items[utility].map((i) => (
        <div key={i.label} className="card">
          <div className="lbl">{i.label}{i.note && <em>{i.note}</em>}</div>
          <div className="big">{i.value} <small>{i.unit}</small></div>
        </div>
      ))}
    </div>
  );
}
