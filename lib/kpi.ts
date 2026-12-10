import type { Alert, Kpi, MeterReading } from '@/lib/types';
import { CEMS_LIMITS } from '@/lib/limits';
import { MANIFOLDS } from '@/lib/manifold';

// ค่าสมมติสำหรับคำนวณประสิทธิภาพ Boiler (ประมาณการ — ปรับได้ผ่าน env)
//  Δh = h(ไอน้ำอิ่มตัว ~10 bar abs ≈ 2778 kJ/kg) − h(น้ำป้อน ~80°C ≈ 335 kJ/kg) ≈ 2443 kJ/kg
const DELTA_H_KJ_PER_KG = Number(process.env.STEAM_DELTA_H_KJ_KG ?? 2443);
//  น้ำมันเตา ≈ 40.5 MJ/kg × 0.95 kg/L ≈ 38,500 kJ/L (ใช้ 38,000 เป็นค่าตั้งต้น)
const FUEL_KJ_PER_L = Number(process.env.FUEL_KJ_PER_L ?? 38000);

const get = (m: MeterReading[], id: string, key: string) => m.find((x) => x.id === id)?.v[key] ?? 0;

export function computeKpi(m: MeterReading[]): Kpi {
  const gridKw = get(m, 'EM-01', 'kw');
  const solarKw = get(m, 'PV-01', 'kw') + get(m, 'PV-02', 'kw');
  // สมมติ: Solar ต่อฝั่งโหลด (behind-the-meter) → โหลดรวม = ไฟจากการไฟฟ้า + Solar
  const loadKw = gridKw + solarKw;
  const steamTph = get(m, 'SM-01', 'flow');
  const fuelLh = get(m, 'FO-01', 'flow');
  const steamKgH = steamTph * 1000;
  const boilerEffPct = fuelLh > 0 ? ((steamKgH * DELTA_H_KJ_PER_KG) / (fuelLh * FUEL_KJ_PER_L)) * 100 : 0;
  const airFlow = get(m, 'AM-01', 'flow');
  return {
    gridKw,
    solarKw,
    loadKw,
    solarSharePct: loadKw > 0 ? (solarKw / loadKw) * 100 : 0,
    steamTph,
    boilerEffPct,
    steamPerFuel: fuelLh > 0 ? steamKgH / fuelLh : 0,
    waterM3h: get(m, 'WM-01', 'flow'),
    airFlow,
    airSpecific: airFlow > 0 ? get(m, 'AC-01', 'kw') / airFlow : 0,
  };
}

export function computeAlerts(m: MeterReading[], kpi: Kpi): Alert[] {
  const a: Alert[] = [];
  const eq = (id: string) => { const x = m.find((y) => y.id === id); return x ? `${id} ${x.name}` : id; };
  const add = (id: string, level: Alert['level'], utility: Alert['utility'], text: string, extra: Pick<Alert, 'equipment' | 'value' | 'unit' | 'threshold'> = {}) => a.push({ id, level, utility, text, ...extra });

  for (const x of m) if (!x.online) add(`off-${x.id}`, 'warn', x.utility, `${x.id} ${x.name} ไม่ตอบสนอง (offline)`, { equipment: eq(x.id), value: null, unit: '', threshold: null });

  const sp = get(m, 'SM-01', 'pressure');
  if (m.find((x) => x.id === 'SM-01')?.online) {
    if (sp < 6.5) add('steam-p', 'crit', 'steam', `ความดันไอน้ำต่ำมาก ${sp.toFixed(2)} bar`, { equipment: eq('SM-01'), value: sp, unit: 'bar', threshold: 6.5 });
    else if (sp < 7.5) add('steam-p', 'warn', 'steam', `ความดันไอน้ำต่ำ ${sp.toFixed(2)} bar`, { equipment: eq('SM-01'), value: sp, unit: 'bar', threshold: 7.5 });
  }
  if (kpi.steamTph > 0 && kpi.boilerEffPct < 75) add('boiler-eff', 'warn', 'steam', `ประสิทธิภาพ Boiler (ประมาณ) ต่ำ ${kpi.boilerEffPct.toFixed(0)}%`, { equipment: 'Boiler (คำนวณจาก SM-01 / FO-01)', value: kpi.boilerEffPct, unit: '%', threshold: 75 });

  if (m.find((x) => x.id === 'CE-01')?.online) {
    (['nox', 'so2', 'dust'] as const).forEach((k) => {
      const v = get(m, 'CE-01', k), lim = CEMS_LIMITS[k];
      const nm = { nox: 'NOx', so2: 'SO₂', dust: 'ฝุ่น' }[k];
      const unit = { nox: 'ppm', so2: 'ppm', dust: 'mg/Nm³' }[k];
      if (v > lim) add(`cems-${k}`, 'crit', 'steam', `ปล่อง ${nm} ${v.toFixed(0)} เกินเกณฑ์ ${lim} (เกณฑ์ตัวอย่าง)`, { equipment: eq('CE-01'), value: v, unit, threshold: lim });
      else if (v > lim * 0.9) add(`cems-${k}`, 'warn', 'steam', `ปล่อง ${nm} ${v.toFixed(0)} ใกล้เกณฑ์ ${lim} (เกณฑ์ตัวอย่าง)`, { equipment: eq('CE-01'), value: v, unit, threshold: lim });
    });
  }

  const ap = get(m, 'AM-01', 'pressure');
  if (m.find((x) => x.id === 'AM-01')?.online) {
    if (ap < 5.5) add('air-p', 'crit', 'air', `ความดันลมต่ำมาก ${ap.toFixed(2)} bar`, { equipment: eq('AM-01'), value: ap, unit: 'bar', threshold: 5.5 });
    else if (ap < 6.0) add('air-p', 'warn', 'air', `ความดันลมต่ำ ${ap.toFixed(2)} bar`, { equipment: eq('AM-01'), value: ap, unit: 'bar', threshold: 6.0 });
  }

  const lv = get(m, 'WL-01', 'level');
  if (m.find((x) => x.id === 'WL-01')?.online) {
    if (lv < 20) add('tank', 'crit', 'water', `ระดับน้ำในถังต่ำมาก ${lv.toFixed(0)}%`, { equipment: eq('WL-01'), value: lv, unit: '%', threshold: 20 });
    else if (lv < 30) add('tank', 'warn', 'water', `ระดับน้ำในถังต่ำ ${lv.toFixed(0)}%`, { equipment: eq('WL-01'), value: lv, unit: '%', threshold: 30 });
  }

  for (const c of Object.values(MANIFOLDS)) {
    if (!c || !m.find((x) => x.id === c.main)?.online) continue;
    const main = get(m, c.main, 'flow');
    const subs = c.subs.reduce((a2, id) => a2 + get(m, id, 'flow'), 0);
    if (main > 0.05 && (main - subs) / main > c.threshold) {
      add(`bal-${c.utility}`, 'warn', c.utility, `${c.label}: มิเตอร์หลักสูงกว่าผลรวมมิเตอร์ย่อย ${(((main - subs) / main) * 100).toFixed(0)}% — ตรวจ${c.lossLabel} (เกณฑ์ตัวอย่าง ${(c.threshold * 100).toFixed(0)}%)`, { equipment: eq(c.main), value: ((main - subs) / main) * 100, unit: '%', threshold: c.threshold * 100 });
    }
  }

  const pf = get(m, 'EM-01', 'pf');
  if (m.find((x) => x.id === 'EM-01')?.online && pf > 0 && pf < 0.85) add('pf', 'warn', 'electric', `Power Factor ต่ำ ${pf.toFixed(2)} (< 0.85)`, { equipment: eq('EM-01'), value: pf, unit: '', threshold: 0.85 });
  return a;
}
