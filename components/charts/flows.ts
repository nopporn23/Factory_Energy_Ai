// ตัวช่วยสร้างข้อมูล Sankey / สัดส่วนการใช้ไฟจากค่ามิเตอร์สด (ฟังก์ชันล้วน — ใช้ได้ทั้ง client และ server)
import type { MeterReading } from '@/lib/types';

export interface FlowNode { id: string; label: string; value: number; color: string; note?: string }
export interface FlowLink { source: string; target: string; value: number }

const nn = (v: unknown) => { const x = Number(v); return Number.isFinite(x) && x > 0 ? x : 0; }; // กันค่าติดลบ/NaN

export const CONSUMER_COLOR: Record<string, string> = {
  'EM-02': '#ff8a3d', 'EM-03': '#a78bfa', 'EM-04': '#38bdf8', 'EM-05': '#00e5a0', 'EM-06': '#00d9ff', 'EM-07': '#f472b6', 'EM-08': '#cbd5e1',
};
const EXTRA = ['#fde68a', '#86efac', '#fca5a5', '#c4b5fd'];
export const OTHER_COLOR = '#6b7f9c';
export const SHORT: Record<string, string> = {
  'EM-02': 'เตาหลอม', 'EM-03': 'Boiler House', 'EM-04': 'Packing/คลัง', 'EM-05': 'Air Compressor', 'EM-06': 'ปั๊ม/Cooling', 'EM-07': 'Dissolver', 'EM-08': 'สำนักงาน/แสงสว่าง',
  'SM-02': 'Dissolver', 'SM-03': 'ถังเก็บ Silicate', 'SM-04': 'อุ่นน้ำมัน/Tracing', 'SM-05': 'Packing/ล้าง', 'SM-06': 'Deaerator',
};

export interface Flows {
  nodes: FlowNode[]; links: FlowLink[];
  /** ผลรวมแหล่งจ่าย (Grid+Solar) */ sourceTotal: number;
  consumerSum: number; otherKw: number; imbalanceKw: number;
  /** ผลรวมที่ไหลผ่านโหนดกลาง = consumerSum + otherKw = sourceTotal + imbalanceKw */ total: number;
  offline: string[]; unit: string;
}

/** ไฟฟ้า: Grid(EM-01) + Solar(PV-01/02) → แผงจ่ายหลัก → ผู้ใช้ย่อย EM-02..EM-08 + "อื่นๆ/ไม่ได้วัด" (= ส่วนที่เหลือ ไม่ติดลบ)
 *  Solar ต่อฝั่งโหลด → โหลดรวม = Grid + Solar (เหมือน lib/kpi.ts) · ถ้าผลรวมมิเตอร์ย่อยเกินแหล่งจ่าย จะเพิ่มแหล่ง "ส่วนต่างมิเตอร์" เพื่อให้ Flow สมดุลเสมอ */
export function electricFlows(meters: MeterReading[]): Flows {
  const by = (id: string) => meters.find((m) => m.id === id);
  const grid = nn(by('EM-01')?.v.kw), solar = nn(by('PV-01')?.v.kw) + nn(by('PV-02')?.v.kw);
  const cons = meters.filter((m) => /^EM-\d+$/.test(m.id) && m.id !== 'EM-01').map((m) => ({ id: m.id, name: m.name, kw: nn(m.v.kw), online: m.online }));
  const consumerSum = cons.reduce((a, c) => a + c.kw, 0);
  const sourceTotal = grid + solar;
  const otherKw = Math.max(0, sourceTotal - consumerSum), imbalanceKw = Math.max(0, consumerSum - sourceTotal);
  const nodes: FlowNode[] = [{ id: 'grid', label: 'Grid', note: 'การไฟฟ้า (EM-01)', value: grid, color: '#00d9ff' }, { id: 'solar', label: 'Solar', value: solar, color: '#ffb020' }];
  const links: FlowLink[] = [{ source: 'grid', target: 'mdb', value: grid }, { source: 'solar', target: 'mdb', value: solar }];
  if (imbalanceKw > 0) { nodes.push({ id: 'imb', label: 'ส่วนต่างมิเตอร์', value: imbalanceKw, color: '#ff4757', note: 'ผลรวมมิเตอร์ย่อยสูงกว่า Grid+Solar — ตรวจสอบมิเตอร์/CT' }); links.push({ source: 'imb', target: 'mdb', value: imbalanceKw }); }
  const total = sourceTotal + imbalanceKw;
  nodes.push({ id: 'mdb', label: 'แผงจ่ายไฟหลัก', value: total, color: '#facc15' });
  cons.forEach((c, i) => { nodes.push({ id: c.id, label: SHORT[c.id] ?? c.name, value: c.kw, color: CONSUMER_COLOR[c.id] ?? EXTRA[i % EXTRA.length], note: c.name }); links.push({ source: 'mdb', target: c.id, value: c.kw }); });
  nodes.push({ id: 'other', label: 'อื่นๆ/ไม่ได้วัด', value: otherKw, color: OTHER_COLOR, note: 'ส่วนที่เหลือ = โหลดรวม − ผลรวมมิเตอร์ย่อย (รวมสูญเสียในสาย)' });
  links.push({ source: 'mdb', target: 'other', value: otherKw });
  return { nodes, links, sourceTotal, consumerSum, otherKw, imbalanceKw, total, offline: cons.filter((c) => !c.online).map((c) => c.id), unit: 'kW' };
}

/** ไอน้ำ: Header (SM-01, t/h) → มิเตอร์ย่อย SM-02..06 + "ส่วนต่าง/สูญเสีย/ไม่ได้วัด" · ถ้าย่อยเกิน Header เพิ่มแหล่ง "ส่วนต่างมิเตอร์" */
export function steamFlows(meters: MeterReading[]): Flows | null {
  const head = meters.find((m) => m.id === 'SM-01'); if (!head) return null;
  const hv = nn(head.v.flow);
  const cons = meters.filter((m) => /^SM-0[2-9]$/.test(m.id)).map((m) => ({ id: m.id, name: m.name, v: nn(m.v.flow), online: m.online }));
  if (!cons.length) return null;
  const consumerSum = cons.reduce((a, c) => a + c.v, 0);
  const otherKw = Math.max(0, hv - consumerSum), imbalanceKw = Math.max(0, consumerSum - hv);
  const total = hv + imbalanceKw;
  const nodes: FlowNode[] = [{ id: 'head', label: 'Header', note: 'มิเตอร์ไอน้ำ Header (SM-01)', value: hv, color: '#a78bfa' }];
  const links: FlowLink[] = [];
  if (imbalanceKw > 0) { nodes.push({ id: 'imb', label: 'ส่วนต่างมิเตอร์', value: imbalanceKw, color: '#ff4757', note: 'ผลรวมมิเตอร์ย่อยสูงกว่ามิเตอร์ Header' }); links.push({ source: 'imb', target: 'dist', value: imbalanceKw }); }
  nodes.push({ id: 'dist', label: 'ท่อกระจายไอน้ำ', value: total, color: '#c4b5fd' });
  links.push({ source: 'head', target: 'dist', value: hv });
  const pal = ['#ff8a3d', '#38bdf8', '#00e5a0', '#f472b6', '#facc15', '#00d9ff'];
  cons.forEach((c, i) => { nodes.push({ id: c.id, label: SHORT[c.id] ?? c.name, value: c.v, color: pal[i % pal.length], note: c.name }); links.push({ source: 'dist', target: c.id, value: c.v }); });
  nodes.push({ id: 'other', label: 'สูญเสีย/ไม่ได้วัด', value: otherKw, color: OTHER_COLOR, note: 'ส่วนต่าง Header − ผลรวมมิเตอร์ย่อย (ท่อ/Trap รั่ว/จุดที่ไม่มีมิเตอร์)' });
  links.push({ source: 'dist', target: 'other', value: otherKw });
  return { nodes, links, sourceTotal: hv, consumerSum, otherKw, imbalanceKw, total, offline: cons.filter((c) => !c.online).map((c) => c.id), unit: 't/h' };
}
