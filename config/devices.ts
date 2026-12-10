// ============================================================
// รายการมิเตอร์ + Modbus register map
// ค่า host / unit / address ด้านล่างเป็น "ตัวอย่าง (placeholder)"
// ต้องแก้ให้ตรงกับ datasheet ของมิเตอร์แต่ละรุ่นที่ติดตั้งจริง
// ใช้เมื่อ DATA_SOURCE=modbus เท่านั้น (โหมด mock ไม่ใช้ host/address)
// ============================================================
import type { DeviceDef, FieldDef, RegDef, UtilityId } from '@/lib/types';

const f = (key: string, label: string, unit: string, dec: number, addr: number, extra: Partial<RegDef> = {}): FieldDef => ({
  key, label, unit, dec, reg: { addr, fc: 3, type: 'f32', ...extra },
});
const dev = (id: string, utility: UtilityId, name: string, host: string, unit: number, fields: FieldDef[], port = 502): DeviceDef =>
  ({ id, utility, name, host, port, unit, fields });

const em = (id: string, name: string, host: string) =>
  dev(id, 'electric', name, host, 1, [
    f('kw', 'กำลังไฟฟ้า', 'kW', 1, 0),
    f('kwh', 'พลังงานสะสม', 'kWh', 0, 2),
    f('v', 'แรงดัน', 'V', 1, 4),
    f('a', 'กระแส', 'A', 1, 6),
    f('pf', 'Power Factor', '', 2, 8),
    f('hz', 'ความถี่', 'Hz', 2, 10),
  ]);

const pv = (id: string, name: string, host: string) =>
  dev(id, 'solar', name, host, 1, [
    f('kw', 'กำลังผลิต', 'kW', 1, 0),
    f('kwhToday', 'ผลิตวันนี้', 'kWh', 0, 2),
    f('kwh', 'ผลิตสะสม', 'kWh', 0, 4),
    f('v', 'แรงดัน DC', 'V', 0, 6),
    f('a', 'กระแส DC', 'A', 1, 8),
  ]);

const wm = (id: string, name: string, host: string) =>
  dev(id, 'water', name, host, 1, [
    f('flow', 'อัตราการไหล', 'm³/h', 1, 0),
    f('total', 'ปริมาณสะสม', 'm³', 0, 2),
  ]);

const sm = (id: string, name: string, host: string) =>
  dev(id, 'steam', name, host, 1, [f('flow', 'อัตราไอน้ำ', 't/h', 2, 0), f('total', 'ไอน้ำสะสม', 't', 1, 2)]);
const am = (id: string, name: string, host: string) =>
  dev(id, 'air', name, host, 1, [f('flow', 'อัตราการไหล', 'Nm³/min', 2, 0), f('total', 'ปริมาณสะสม', 'Nm³', 0, 2)]);

export const DEVICES: DeviceDef[] = [
  // ---- ไฟฟ้า (ชื่อพื้นที่/เครื่องจักรเป็นตัวอย่าง ปรับให้ตรงกับมิเตอร์ย่อยจริงของโรงงาน) ----
  em('EM-01', 'Main Incomer (การไฟฟ้า)', '192.168.10.11'),
  em('EM-02', 'เตาหลอม Furnace', '192.168.10.12'),
  em('EM-03', 'Boiler House (พัดลม/ปั๊ม)', '192.168.10.13'),
  em('EM-04', 'Packing & คลังสินค้า', '192.168.10.14'),
  em('EM-05', 'Air Compressor', '192.168.10.15'),
  em('EM-06', 'ปั๊มน้ำ & Cooling Tower', '192.168.10.16'),
  em('EM-07', 'Dissolver & ระบบกรอง', '192.168.10.17'),
  em('EM-08', 'สำนักงาน & แสงสว่าง', '192.168.10.18'),
  // ---- Solar ----
  pv('PV-01', 'Inverter หลังคา A (250 kWp)', '192.168.10.21'),
  pv('PV-02', 'Inverter หลังคา B (150 kWp)', '192.168.10.22'),
  // ---- น้ำ (WM-01 = มิเตอร์หลักการประปา, WM-02..06 = มิเตอร์ย่อยแต่ละแผนก/พื้นที่ — ชื่อเป็นตัวอย่าง ปรับให้ตรงของจริง) ----
  wm('WM-01', 'มิเตอร์หลัก การประปา (Main)', '192.168.10.31'),
  wm('WM-02', 'น้ำกระบวนการผลิต (Dissolver)', '192.168.10.32'),
  wm('WM-03', 'Cooling Tower (Make-up)', '192.168.10.33'),
  wm('WM-04', 'Boiler (Make-up / Softener)', '192.168.10.35'),
  wm('WM-05', 'สำนักงาน & อุปโภค', '192.168.10.36'),
  wm('WM-06', 'ล้างทำความสะอาด & Packing', '192.168.10.37'),
  dev('WL-01', 'water', 'ถังเก็บน้ำ', '192.168.10.34', 1, [f('level', 'ระดับน้ำ', '%', 1, 0)]),
  // ---- ไอน้ำ ----
  dev('SM-01', 'steam', 'มิเตอร์ไอน้ำ Header', '192.168.10.41', 1, [
    f('flow', 'อัตราไอน้ำ', 't/h', 2, 0),
    f('total', 'ไอน้ำสะสม', 't', 0, 2),
    f('pressure', 'ความดัน', 'bar', 2, 4),
    f('temp', 'อุณหภูมิ', '°C', 1, 6),
  ]),
  // มิเตอร์ย่อยไอน้ำแต่ละจุดใช้ (ชื่อเป็นตัวอย่าง ปรับให้ตรงของจริง)
  sm('SM-02', 'Dissolver / Autoclave (ต้มละลาย)', '192.168.10.45'),
  sm('SM-03', 'ให้ความร้อนถังเก็บ Silicate', '192.168.10.46'),
  sm('SM-04', 'อุ่นน้ำมันเตา & Steam Tracing', '192.168.10.47'),
  sm('SM-05', 'Packing & ล้างทำความสะอาด', '192.168.10.48'),
  sm('SM-06', 'Deaerator (ใช้เอง)', '192.168.10.49'),
  dev('BW-01', 'steam', 'น้ำป้อน Boiler', '192.168.10.42', 1, [
    f('flow', 'อัตราน้ำป้อน', 'm³/h', 2, 0),
    f('total', 'น้ำสะสม', 'm³', 0, 2),
    f('temp', 'อุณหภูมิน้ำเข้า Boiler', '°C', 1, 4),
  ]),
  dev('FO-01', 'steam', 'น้ำมัน Boiler', '192.168.10.43', 1, [
    f('flow', 'อัตราน้ำมัน', 'L/h', 1, 0),
    f('total', 'น้ำมันสะสม', 'L', 0, 2),
    f('temp', 'อุณหภูมิน้ำมันเตา', '°C', 1, 4),
  ]),
  dev('CE-01', 'steam', 'CEMS ปล่อง Boiler', '192.168.10.44', 1, [
    f('o2', 'O₂ ในก๊าซปล่อง', '%', 2, 0),
    f('co', 'CO', 'ppm', 0, 2),
    f('nox', 'NOx', 'ppm', 0, 4),
    f('so2', 'SO₂', 'ppm', 0, 6),
    f('dust', 'ฝุ่น (Dust)', 'mg/Nm³', 1, 8),
    f('temp', 'อุณหภูมิก๊าซปล่อง', '°C', 0, 10),
  ]),
  // ---- ลม ----
  dev('AM-01', 'air', 'มิเตอร์ลม Main Header', '192.168.10.51', 1, [
    f('flow', 'อัตราการไหล', 'Nm³/min', 1, 0),
    f('total', 'ปริมาณสะสม', 'Nm³', 0, 2),
    f('pressure', 'ความดัน', 'bar', 2, 4),
  ]),
  // มิเตอร์ย่อยลมอัดแต่ละพื้นที่ (ชื่อเป็นตัวอย่าง ปรับให้ตรงของจริง)
  am('AM-02', 'Dissolver / กระบวนการผลิต', '192.168.10.53'),
  am('AM-03', 'Packing Line (นิวเมติก)', '192.168.10.54'),
  am('AM-04', 'Boiler House (Instrument/Atomizing)', '192.168.10.55'),
  am('AM-05', 'เตาหลอม & Silicate Tank', '192.168.10.56'),
  am('AM-06', 'ซ่อมบำรุง & อื่นๆ', '192.168.10.57'),
  dev('AC-01', 'air', 'Air Compressor (กำลังไฟ)', '192.168.10.52', 1, [f('kw', 'กำลังไฟฟ้า', 'kW', 1, 0)]),
];

export const fieldMeta = (deviceId: string, key: string) =>
  DEVICES.find((d) => d.id === deviceId)?.fields.find((x) => x.key === key);
