// Emission factor สำหรับคำนวณ Carbon Footprint
// ⚠ ค่าด้านล่างเป็น "ค่าตัวอย่าง (placeholder)" ไม่ได้อ้างอิงเอกสารทางการ — ต้องแทนด้วยค่าจากแหล่งที่เชื่อถือได้
//   (เช่น ค่า EF ไฟฟ้าของไทยจาก อบก./TGO และ EF เชื้อเพลิงจาก IPCC/TGO) แล้วตั้งผ่าน env บน Railway
const num = (k: string, d: number) => { const v = Number(process.env[k]); return Number.isFinite(v) && v > 0 ? v : d; };

export const EF = {
  /** Scope 2: ไฟฟ้าจากการไฟฟ้า (kgCO2e/kWh) */
  grid: num('EF_GRID', 0.5),
  /** Scope 1: น้ำมันเตาเผาไหม้ที่ Boiler (kgCO2e/L) */
  fuel: num('EF_FUEL', 2.9),
};
export const EF_IS_SAMPLE = !(process.env.EF_GRID && process.env.EF_FUEL);
