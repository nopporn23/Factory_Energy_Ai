// ตัวจำลองข้อมูล (mockup) — สร้างค่าที่สมเหตุสมผลและสอดคล้องกันระหว่างมิเตอร์
import type { MeterReading } from '@/lib/types';
import { DEVICES } from '@/config/devices';

const TH_OFFSET_H = 7;
const noise = (a: number) => (Math.random() - 0.5) * 2 * a;

interface MockState { last: number; tot: Record<string, number>; }
const g = globalThis as unknown as { __mock?: MockState };
const st: MockState = (g.__mock ??= {
  last: Date.now(),
  // ค่าสะสมเริ่มต้น (สมมติ)
  tot: {
    'EM-01.kwh': 1_284_500, 'EM-02.kwh': 2_104_300, 'EM-03.kwh': 412_800, 'EM-04.kwh': 298_400,
    'EM-05.kwh': 735_200, 'EM-06.kwh': 388_900, 'EM-07.kwh': 842_600, 'EM-08.kwh': 156_300,
    'PV-01.kwh': 184_200, 'PV-02.kwh': 96_700,
    'WM-01.total': 48_210, 'WM-02.total': 27_950, 'WM-03.total': 8_430, 'WM-04.total': 3_120, 'WM-05.total': 2_940, 'WM-06.total': 1_780,
    'SM-01.total': 15_320, 'BW-01.total': 16_040, 'FO-01.total': 1_152_000,
    'AM-01.total': 21_800_000, 'AM-02.total': 6_100_000, 'AM-03.total': 5_300_000, 'AM-04.total': 3_300_000, 'AM-05.total': 4_200_000, 'AM-06.total': 1_000_000,
    'SM-02.total': 8_400, 'SM-03.total': 2_300, 'SM-04.total': 1_250, 'SM-05.total': 1_500, 'SM-06.total': 1_200,
  },
});

const integ = (id: string, key: string, ratePerHour: number, dt: number) => {
  const k = `${id}.${key}`;
  st.tot[k] = (st.tot[k] ?? 0) + (ratePerHour * dt) / 3600;
  return st.tot[k];
};

// ตัวแปรสะสม "วันนี้" ของ Solar: reset ตอนเที่ยงคืนเวลาไทย
const dayKey = () => Math.floor((Date.now() + TH_OFFSET_H * 3600_000) / 86_400_000);
let solarDay = dayKey();

export function mockReadings(): MeterReading[] {
  const now = Date.now();
  const dt = Math.min((now - st.last) / 1000, 10);
  st.last = now;
  const t = now / 1000;
  const d = new Date(now + TH_OFFSET_H * 3600_000);
  const hour = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  if (dayKey() !== solarDay) { solarDay = dayKey(); delete st.tot['PV-01.today']; delete st.tot['PV-02.today']; }

  // ---------- Solar ----------
  const sun = hour > 6 && hour < 18 ? Math.pow(Math.sin((Math.PI * (hour - 6)) / 12), 1.2) : 0;
  const cloud = 0.88 + 0.1 * Math.sin(t / 41) + noise(0.02);
  const pv1 = Math.max(0, 250 * 0.86 * sun * cloud);
  const pv2 = Math.max(0, 150 * 0.86 * sun * (cloud + noise(0.02)));

  // ---------- ไฟฟ้า ----------
  const dayBump = hour > 8 && hour < 17 ? 1 : 0;
  const furnace = 430 + 45 * Math.sin(t / 620) + noise(6);
  const packing = 60 + 35 * dayBump + 8 * Math.sin(t / 200) + noise(3);
  const dissolver = 120 + 15 * Math.sin(t / 410 + 2) + noise(3);
  const office = 22 + 22 * dayBump + noise(1.5);
  // ค่าที่ขึ้นกับระบบอื่น คำนวณเมื่อรู้ steam/น้ำ/ลมแล้ว (ด้านล่าง)

  const elec = (id: string, kw: number, pf: number): MeterReading => {
    const v = 400 + noise(2.5);
    return {
      id, utility: 'electric', name: DEVICES.find((x) => x.id === id)!.name, online: true,
      v: { kw, kwh: integ(id, 'kwh', kw, dt), v, a: (kw * 1000) / (Math.sqrt(3) * v * pf), pf, hz: 50 + noise(0.04) },
    };
  };

  // ---------- น้ำ ----------
  const wProc = 22 + 3 * Math.sin(t / 400) + noise(0.6);
  const wCool = 9 + 1.2 * Math.sin(t / 700 + 2) + noise(0.3);
  const wBoiler = 1.6 + 0.5 * Math.sin(t / 500) + noise(0.1); // make-up Boiler
  const wOffice = 1.5 + 2 * dayBump + noise(0.15);
  const wClean = 1.2 + 2.5 * dayBump + noise(0.2);
  const wIn = (wProc + wCool + wBoiler + wOffice + wClean) * 1.04 + noise(0.25); // ส่วนต่าง ~4% (รั่ว/ไม่มีมิเตอร์)
  const level = 62 + 24 * Math.sin(t / 900) + noise(0.3);

  // ---------- ไอน้ำ ----------
  const steam = Math.max(0.5, 5.2 + 1.3 * Math.sin(t / 500) + noise(0.12)); // t/h
  const press = 9 + 0.6 * Math.sin(t / 130) + noise(0.08); // bar
  const temp = 179.9 + (press - 9) * 4 + noise(0.3);
  const feed = steam * 1.05 + noise(0.05); // m³/h (รวม blowdown ~5%)
  const ratio = 13.4 + noise(0.35); // kg ไอน้ำ / L น้ำมัน
  const fuel = (steam * 1000) / ratio; // L/h

  const feedT = 80 + 2 * Math.sin(t / 240) + noise(0.4); // °C
  const fuelT = 110 + 1.5 * Math.sin(t / 300) + noise(0.3); // °C
  const o2 = Math.max(1.5, 3.8 + 0.6 * Math.sin(t / 70) + noise(0.12));
  const cems = {
    o2, co: Math.max(5, 42 + 20 * Math.sin(t / 55) + noise(4)),
    nox: 150 + 25 * Math.sin(t / 90) + noise(4), so2: 520 + 60 * Math.sin(t / 130) + noise(8),
    dust: 38 + 8 * Math.sin(t / 77) + noise(1.5), temp: 200 + (steam / 6) * 15 + noise(1),
  };

  // ---------- ลม ----------
  const airFlow = 18 + 3.5 * Math.sin(t / 260) + noise(0.5);
  const airP = 7.0 + 0.25 * Math.sin(t / 95) + noise(0.03);
  const compKw = airFlow * 6.6 + noise(1.5);

  const boilerHouse = 55 + steam * 6 + noise(2); // พัดลมอากาศเผาไหม้/ปั๊มน้ำป้อน
  const pumps = 38 + wIn * 0.8 + noise(2);
  const feeders = furnace + boilerHouse + packing + compKw + pumps + dissolver + office;
  const loadKw = feeders * 1.03; // 3% = โหลดอื่นที่ไม่มีมิเตอร์/สูญเสียในสาย
  const grid = Math.max(0, loadKw - pv1 - pv2);

  // มิเตอร์ย่อยไอน้ำ/ลมอัด: สัดส่วนของมิเตอร์หลัก (ผลรวม < 100% → ส่วนต่างคือรั่ว/สูญเสีย/ไม่มีมิเตอร์)
  const steamShares: [string, string, number][] = [['SM-02', 'Dissolver / Autoclave (ต้มละลาย)', 0.55], ['SM-03', 'ให้ความร้อนถังเก็บ Silicate', 0.15], ['SM-04', 'อุ่นน้ำมันเตา & Steam Tracing', 0.08], ['SM-05', 'Packing & ล้างทำความสะอาด', 0.1], ['SM-06', 'Deaerator (ใช้เอง)', 0.08]];
  const airShares: [string, string, number][] = [['AM-02', 'Dissolver / กระบวนการผลิต', 0.3], ['AM-03', 'Packing Line (นิวเมติก)', 0.25], ['AM-04', 'Boiler House (Instrument/Atomizing)', 0.15], ['AM-05', 'เตาหลอม & Silicate Tank', 0.2], ['AM-06', 'ซ่อมบำรุง & อื่นๆ', 0.05]];
  const subMeters: MeterReading[] = [
    ...steamShares.map(([id, name, sh]): MeterReading => { const fl = Math.max(0, steam * sh * (1 + noise(0.03))); return { id, utility: 'steam', name, online: true, v: { flow: fl, total: integ(id, 'total', fl, dt) } }; }),
    ...airShares.map(([id, name, sh]): MeterReading => { const fl = Math.max(0, airFlow * sh * (1 + noise(0.03))); return { id, utility: 'air', name, online: true, v: { flow: fl, total: integ(id, 'total', fl * 60, dt) } }; }),
  ];

  const out: MeterReading[] = [
    { ...elec('EM-01', grid, 0.93 + noise(0.01)) },
    elec('EM-02', furnace, 0.9 + noise(0.01)),
    elec('EM-03', boilerHouse, 0.86 + noise(0.01)),
    elec('EM-04', packing, 0.95 + noise(0.01)),
    elec('EM-05', compKw, 0.89 + noise(0.01)),
    elec('EM-06', pumps, 0.85 + noise(0.01)),
    elec('EM-07', dissolver, 0.91 + noise(0.01)),
    elec('EM-08', office, 0.96 + noise(0.01)),
    ...([['PV-01', pv1], ['PV-02', pv2]] as const).map(([id, kw]): MeterReading => ({
      id, utility: 'solar', name: DEVICES.find((x) => x.id === id)!.name, online: true,
      v: { kw, kwhToday: integ(id, 'today', kw, dt), kwh: integ(id, 'kwh', kw, dt), v: kw > 1 ? 620 + noise(8) : 0, a: kw > 1 ? (kw * 1000) / 620 : 0 },
    })),
    ...([['WM-01', wIn], ['WM-02', wProc], ['WM-03', wCool], ['WM-04', wBoiler], ['WM-05', wOffice], ['WM-06', wClean]] as const).map(([id, fl]): MeterReading => ({
      id, utility: 'water', name: DEVICES.find((x) => x.id === id)!.name, online: true,
      v: { flow: fl, total: integ(id, 'total', fl, dt) },
    })),
    { id: 'WL-01', utility: 'water', name: 'ถังเก็บน้ำ', online: true, v: { level } },
    { id: 'SM-01', utility: 'steam', name: 'มิเตอร์ไอน้ำ Header', online: true, v: { flow: steam, total: integ('SM-01', 'total', steam, dt), pressure: press, temp } },
    { id: 'BW-01', utility: 'steam', name: 'น้ำป้อน Boiler', online: true, v: { flow: feed, total: integ('BW-01', 'total', feed, dt), temp: feedT } },
    { id: 'FO-01', utility: 'steam', name: 'น้ำมัน Boiler', online: true, v: { flow: fuel, total: integ('FO-01', 'total', fuel, dt), temp: fuelT } },
    { id: 'CE-01', utility: 'steam', name: 'CEMS ปล่อง Boiler', online: true, v: cems },
    { id: 'AM-01', utility: 'air', name: 'มิเตอร์ลม Main Header', online: true, v: { flow: airFlow, total: integ('AM-01', 'total', airFlow * 60, dt), pressure: airP } },
    { id: 'AC-01', utility: 'air', name: 'Air Compressor (กำลังไฟ)', online: true, v: { kw: compKw } },
    ...subMeters,
  ];
  return out;
}
