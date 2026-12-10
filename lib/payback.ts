// โมเดลจุดคุ้มทุน (Payback) ของโครงการติดตั้งมิเตอร์/ระบบ Energy Monitoring — ฟังก์ชันล้วน (ใช้ได้ทั้ง client/server)
// ⚠ ราคา/จำนวน/เปอร์เซ็นต์ประหยัดทั้งหมดเป็น "การประมาณ" (placeholder) ต้องแทนด้วยใบเสนอราคาและข้อมูลจริงก่อนนำเสนอ

export type Group = 'equip' | 'net' | 'cable' | 'labor' | 'soft';
export interface BomItem { id: string; group: Group; name: string; unit: string; qty: number; price: number; note?: string }

export const GROUPS: Record<Group, { label: string; color: string }> = {
  equip: { label: 'มิเตอร์/เซนเซอร์', color: '#38bdf8' },
  net: { label: 'เครือข่าย/Server/ตู้', color: '#a78bfa' },
  cable: { label: 'สายไฟ/สายสัญญาณ/ท่อร้อยสาย', color: '#fbbf24' },
  labor: { label: 'ค่าติดตั้ง/ทดสอบ', color: '#f97316' },
  soft: { label: 'ซอฟต์แวร์/อบรม', color: '#34d399' },
};

/** จุดวัดตามที่กำหนด: ไฟฟ้า 30, น้ำ 30, Air+อื่นๆ(รวม) 10, Steam 5 = 75 จุด */
export const DEFAULT_BOM: BomItem[] = [
  { id: 'm-el', group: 'equip', name: 'มิเตอร์ไฟฟ้า Multifunction RS485 Modbus', unit: 'ตัว', qty: 30, price: 7500 },
  { id: 'm-ct', group: 'equip', name: 'CT แบบ Split-core (ชุด 3 ตัว/จุด)', unit: 'ชุด', qty: 30, price: 3600 },
  { id: 'm-wa', group: 'equip', name: 'มิเตอร์น้ำ Flow meter (Mag/Ultrasonic, Pulse/Modbus) เฉลี่ยคละขนาด', unit: 'ตัว', qty: 30, price: 14000 },
  { id: 'm-air', group: 'equip', name: 'มิเตอร์ลมอัด Thermal Mass Flow', unit: 'ตัว', qty: 6, price: 48000 },
  { id: 'm-oth', group: 'equip', name: 'มิเตอร์รวม/อื่นๆ (เช่น น้ำมันเตา, Main)', unit: 'ตัว', qty: 4, price: 35000 },
  { id: 'm-st', group: 'equip', name: 'มิเตอร์ไอน้ำ Vortex + ชดเชย P/T', unit: 'ตัว', qty: 5, price: 90000 },
  { id: 'n-gw', group: 'net', name: 'Gateway RS485→Ethernet (Modbus TCP)', unit: 'ตัว', qty: 10, price: 12000 },
  { id: 'n-sw', group: 'net', name: 'Industrial Ethernet Switch', unit: 'ตัว', qty: 3, price: 9000 },
  { id: 'n-pc', group: 'net', name: 'Local/Edge Server (Industrial PC)', unit: 'เครื่อง', qty: 1, price: 55000 },
  { id: 'n-ups', group: 'net', name: 'UPS', unit: 'ตัว', qty: 2, price: 9000 },
  { id: 'n-pn', group: 'net', name: 'ตู้ควบคุม/เครือข่าย (ตู้ + รางปีกนก + เบรกเกอร์ + PSU)', unit: 'ตู้', qty: 8, price: 12000 },
  { id: 'c-485', group: 'cable', name: 'สาย RS485 Shielded Twisted Pair (75 จุด × ~60 ม.)', unit: 'ม.', qty: 4500, price: 28 },
  { id: 'c-sig', group: 'cable', name: 'สายสัญญาณ/จ่ายไฟ 24VDC ให้ Transmitter (21 จุด × ~50 ม.)', unit: 'ม.', qty: 1050, price: 35 },
  { id: 'c-lan', group: 'cable', name: 'สาย LAN Cat6 กลางแจ้ง / Backbone', unit: 'ม.', qty: 600, price: 30 },
  { id: 'c-cnd', group: 'cable', name: 'ท่อร้อยสาย/รางเคเบิล/อุปกรณ์ยึด', unit: 'ม.', qty: 3000, price: 90 },
  { id: 'c-acc', group: 'cable', name: 'เทอร์มินัล/แกลนด์/ป้ายชื่อสาย/อุปกรณ์สิ้นเปลือง', unit: 'ล็อต', qty: 1, price: 45000 },
  { id: 'l-el', group: 'labor', name: 'ติดตั้งมิเตอร์ไฟฟ้า + CT (ต้องหยุดจ่ายไฟ/LOTO)', unit: 'จุด', qty: 30, price: 3500 },
  { id: 'l-wa', group: 'labor', name: 'ติดตั้งมิเตอร์น้ำ (ตัดท่อ/หน้าแปลน/หยุดน้ำ)', unit: 'จุด', qty: 30, price: 9000 },
  { id: 'l-air', group: 'labor', name: 'ติดตั้งมิเตอร์ลมอัด/อื่นๆ', unit: 'จุด', qty: 10, price: 8000 },
  { id: 'l-st', group: 'labor', name: 'ติดตั้งมิเตอร์ไอน้ำ (เชื่อม/ฉนวน/Permit to Work)', unit: 'จุด', qty: 5, price: 25000 },
  { id: 'l-cab', group: 'labor', name: 'งานเดินสาย/ร้อยท่อ', unit: 'ม.', qty: 8000, price: 18 },
  { id: 'l-com', group: 'labor', name: 'ทดสอบ/Commissioning ทุกจุด', unit: 'จุด', qty: 75, price: 1200 },
  { id: 's-app', group: 'soft', name: 'ตั้งค่า/ปรับแต่งซอฟต์แวร์ + เชื่อมต่อ Modbus', unit: 'ล็อต', qty: 1, price: 150000 },
  { id: 's-trn', group: 'soft', name: 'อบรมผู้ใช้งาน/ทีมซ่อมบำรุง', unit: 'ล็อต', qty: 1, price: 30000 },
];

export interface Pct3 { cons: number; base: number; opt: number }
export interface Inputs {
  bom: BomItem[];
  contingencyPct: number; vatPct: number; vatRecoverable: boolean; grantPct: number;
  opexPctOfCapex: number; opexFixedYear: number;        // ค่าบำรุงรักษา/สอบเทียบ + ค่าใช้จ่ายคงที่ต่อปี (Cloud, SIM ฯลฯ)
  save: { electric: Pct3; water: Pct3; fuel: Pct3 };      // % ประหยัดของค่าใช้จ่ายฐาน แยกสถานการณ์
  otherBenefitYear: number;                               // ประโยชน์อื่นที่คิดเป็นเงินได้ (฿/ปี) เช่น ลดของเสีย/ลดเวลาเดินตรวจ
  rampMonths: number; discountPct: number; horizonYears: number;
}
export interface Baseline { electric: number; water: number; fuel: number } // ค่าใช้จ่ายต่อปี (฿/ปี)

export const DEFAULT_INPUTS: Inputs = {
  bom: DEFAULT_BOM, contingencyPct: 10, vatPct: 7, vatRecoverable: true, grantPct: 0,
  opexPctOfCapex: 5, opexFixedYear: 36000,
  save: { electric: { cons: 2, base: 4, opt: 7 }, water: { cons: 5, base: 10, opt: 15 }, fuel: { cons: 2, base: 4, opt: 6 } },
  otherBenefitYear: 0, rampMonths: 3, discountPct: 8, horizonYears: 5,
};

export type Scen = 'cons' | 'base' | 'opt';
export const SCEN_NAME: Record<Scen, string> = { cons: 'ระมัดระวัง', base: 'คาดการณ์', opt: 'ดีที่สุด' };

export function capex(inp: Inputs) {
  const byGroup = { equip: 0, net: 0, cable: 0, labor: 0, soft: 0 } as Record<Group, number>;
  for (const it of inp.bom) byGroup[it.group] += Math.max(0, it.qty) * Math.max(0, it.price);
  const subtotal = Object.values(byGroup).reduce((a, b) => a + b, 0);
  const contingency = subtotal * inp.contingencyPct / 100;
  const beforeVat = subtotal + contingency;
  const vat = inp.vatRecoverable ? 0 : beforeVat * inp.vatPct / 100; // ถ้าขอคืน VAT ได้ ไม่นับเป็นต้นทุน
  const gross = beforeVat + vat;
  const grant = gross * inp.grantPct / 100;
  return { byGroup, subtotal, contingency, beforeVat, vat, gross, grant, net: gross - grant };
}

export function annualSaving(inp: Inputs, base: Baseline, s: Scen) {
  const e = base.electric * inp.save.electric[s] / 100, w = base.water * inp.save.water[s] / 100, f = base.fuel * inp.save.fuel[s] / 100;
  return { electric: e, water: w, fuel: f, energy: e + w + f, total: e + w + f + inp.otherBenefitYear };
}

export function irrAnnual(cf: number[]): number | null {
  // IRR รายเดือน (bisection) แล้วแปลงเป็นรายปี (1+i)^12−1
  const npv = (r: number) => cf.reduce((a, c, t) => a + c / (1 + r) ** t, 0);
  let lo = -0.5, hi = 5; // รายเดือน −50% … +500%
  if (npv(lo) * npv(hi) > 0) return null;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (npv(lo) * npv(mid) <= 0) hi = mid; else lo = mid; }
  const m = (lo + hi) / 2; return (1 + m) ** 12 - 1;
}

export function runScenario(inp: Inputs, base: Baseline, s: Scen, maxMonths = 120) {
  const c = capex(inp), sv = annualSaving(inp, base, s);
  const opexYear = c.net * inp.opexPctOfCapex / 100 + inp.opexFixedYear;
  const netYear = sv.total - opexYear;
  const cum: number[] = [-c.net], cf: number[] = [-c.net];
  let payback: number | null = null;
  for (let m = 1; m <= maxMonths; m++) {
    const ramp = inp.rampMonths > 0 ? Math.min(1, m / inp.rampMonths) : 1;
    const flow = sv.total / 12 * ramp - opexYear / 12;
    cf.push(flow); cum.push(cum[m - 1] + flow);
    if (payback == null && cum[m] >= 0) payback = m - 1 + (-cum[m - 1]) / flow; // ประมาณเชิงเส้นภายในเดือน
  }
  const H = Math.round(inp.horizonYears * 12);
  const rm = (1 + inp.discountPct / 100) ** (1 / 12) - 1;
  const npv = cf.slice(0, H + 1).reduce((a, x, t) => a + x / (1 + rm) ** t, 0);
  const irr = irrAnnual(cf.slice(0, H + 1));
  const gainH = cum[H] ; // กำไรสะสมสิ้นสุดช่วงวิเคราะห์ (ไม่คิดมูลค่าเวลา)
  return { scen: s, capex: c, saving: sv, opexYear, netYear, cum, payback, npv, irr, gainH, roiH: c.net > 0 ? gainH / c.net : 0 };
}

/** ตารางความไว: ระยะคืนทุน (เดือน) เมื่อประโยชน์ × kS และ CAPEX × kC (ใช้สถานการณ์ "คาดการณ์") */
export function sensitivity(inp: Inputs, base: Baseline, ks = [0.5, 0.75, 1, 1.25, 1.5], kc = [0.8, 0.9, 1, 1.1, 1.2]) {
  return kc.map((c) => ks.map((s) => {
    const sc: Inputs = { ...inp, bom: inp.bom.map((b) => ({ ...b, price: b.price * c })), save: { electric: scale(inp.save.electric, s), water: scale(inp.save.water, s), fuel: scale(inp.save.fuel, s) }, otherBenefitYear: inp.otherBenefitYear * s };
    return runScenario(sc, base, 'base').payback;
  }));
}
const scale = (p: Pct3, k: number): Pct3 => ({ cons: p.cons * k, base: p.base * k, opt: p.opt * k });
