// อัตราค่าพลังงาน — ⚠ เป็นค่า "ตัวอย่าง (placeholder)" ไม่ใช่อัตราจริงของโรงงาน
// ต้องแก้ให้ตรงกับใบแจ้งหนี้จริง (การไฟฟ้า / การประปา / ผู้ขายน้ำมัน) หรือกำหนดผ่าน env บน Railway
const num = (k: string, d: number) => { const v = Number(process.env[k]); return Number.isFinite(v) && v > 0 ? v : d; };

export const TARIFF = {
  /** ค่าพลังงานไฟฟ้า เฉลี่ย (฿/kWh) — ยังไม่แยก TOU On/Off-peak */
  elec: num('RATE_ELEC', 4.2),
  /** ค่าความต้องการพลังไฟฟ้า (฿/kW ต่อเดือน) คิดจาก Peak Demand สูงสุดของเดือน */
  demand: num('RATE_DEMAND', 150),
  /** ค่าน้ำประปา (฿/m³) */
  water: num('RATE_WATER', 18),
  /** ราคาน้ำมันเตา (฿/L) */
  fuel: num('RATE_FUEL', 22),
};
export const TARIFF_IS_SAMPLE = !['RATE_ELEC', 'RATE_DEMAND', 'RATE_WATER', 'RATE_FUEL'].every((k) => process.env[k]);
