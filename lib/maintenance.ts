// บำรุงรักษาเชิงรุก: ชั่วโมงเดินเครื่อง → รอบ PM ถัดไป (ข้อมูลอุปกรณ์จากที่อัปโหลด; ถ้าไม่มีใช้รายการตัวอย่าง)
// ⚠ ชั่วโมงเดินเครื่องคำนวณจาก "ชั่วโมงที่บันทึกไว้ ณ วันที่ as_of + ชั่วโมงเฉลี่ยต่อวัน" ไม่ได้อ่านจากเครื่องจริง — ควรอัปเดตค่าจริงเป็นระยะ
//   รอบ PM ต้องยึดตามคู่มือผู้ผลิตและแผนบำรุงรักษาของโรงงาน; ค่าในตัวอย่างเป็นเพียงข้อมูลสาธิต
import { commit, getStore, type Equip } from '@/lib/data/store';
import { ratioAnomalies } from '@/lib/ml';

const DAY = 86_400_000;
const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
export const SAMPLE_EQUIP = (): Equip[] => { const d = today(); return [
  { id: 'AC-01', name: 'คอมเพรสเซอร์ลม #1', type: 'คอมเพรสเซอร์', location: 'ห้อง Utility', run_hours: 18250, as_of: d, pm_every_hours: 2000, last_pm_hours: 16900, duty_hours_per_day: 20 },
  { id: 'AC-02', name: 'คอมเพรสเซอร์ลม #2', type: 'คอมเพรสเซอร์', location: 'ห้อง Utility', run_hours: 12400, as_of: d, pm_every_hours: 2000, last_pm_hours: 10450, duty_hours_per_day: 14 },
  { id: 'BL-01', name: 'Boiler #1', type: 'Boiler', location: 'โรงไอน้ำ', run_hours: 41200, as_of: d, pm_every_hours: 4000, last_pm_hours: 38300, duty_hours_per_day: 22 },
  { id: 'BP-01', name: 'ปั๊มน้ำป้อน Boiler', type: 'ปั๊ม', location: 'โรงไอน้ำ', run_hours: 30800, as_of: d, pm_every_hours: 3000, last_pm_hours: 27400, duty_hours_per_day: 22 },
  { id: 'FP-01', name: 'ปั๊มน้ำมันเตา', type: 'ปั๊ม', location: 'โรงไอน้ำ', run_hours: 29100, as_of: d, pm_every_hours: 3000, last_pm_hours: 26200, duty_hours_per_day: 22 },
  { id: 'FN-01', name: 'พัดลมเตาหลอม (Blower)', type: 'พัดลม', location: 'เตาหลอม', run_hours: 52000, as_of: d, pm_every_hours: 5000, last_pm_hours: 47100, duty_hours_per_day: 23 },
  { id: 'CP-01', name: 'ปั๊มน้ำหล่อเย็น', type: 'ปั๊ม', location: 'Cooling', run_hours: 22400, as_of: d, pm_every_hours: 3000, last_pm_hours: 21000, duty_hours_per_day: 20 },
  { id: 'TR-01', name: 'หม้อแปลงหลัก', type: 'หม้อแปลง', location: 'สถานีไฟฟ้า', run_hours: 70100, as_of: d, pm_every_hours: 8760, last_pm_hours: 62000, duty_hours_per_day: 24, note: 'ตรวจน้ำมัน/ตรวจ Thermography รายปี' },
]; };

export interface EquipStatus extends Equip { hoursNow: number; sincePm: number; remaining: number; pctUsed: number; dueDate: string | null; status: 'ok' | 'soon' | 'overdue'; sample: boolean; hint?: string }
export function equipmentStatus(): { items: EquipStatus[]; sample: boolean } {
  const st = getStore(); const sample = st.equipment.length === 0; const list = sample ? SAMPLE_EQUIP() : st.equipment;
  const tNow = Date.parse(today() + 'T00:00:00Z');
  const ra = ratioAnomalies(); const boilerBad = ra.find((r) => r.key === 'boiler')!.points.length, airBad = ra.find((r) => r.key === 'airspec')!.points.length;
  const items = list.map((e): EquipStatus => {
    const days = Math.max(0, (tNow - Date.parse(e.as_of + 'T00:00:00Z')) / DAY);
    const hoursNow = e.run_hours + days * e.duty_hours_per_day;
    const sincePm = hoursNow - e.last_pm_hours, remaining = e.pm_every_hours - sincePm;
    const daysLeft = e.duty_hours_per_day > 0 ? remaining / e.duty_hours_per_day : Infinity;
    const status = remaining < 0 ? 'overdue' : daysLeft <= 14 || remaining < e.pm_every_hours * 0.1 ? 'soon' : 'ok';
    let hint: string | undefined;
    if (e.type === 'Boiler' && boilerBad > 0) hint = `ประสิทธิภาพ Boiler ต่ำผิดปกติ ${boilerBad} วันใน 30 วัน — ควรตรวจการเผาไหม้/ผิวแลกเปลี่ยนความร้อนก่อนรอบ PM`;
    if (e.type === 'คอมเพรสเซอร์' && airBad > 0) hint = `Specific Energy ลมอัดสูงผิดปกติ ${airBad} วันใน 30 วัน — ตรวจการรั่ว/ไส้กรอง/วาล์ว`;
    return { ...e, hoursNow, sincePm, remaining, pctUsed: (sincePm / e.pm_every_hours) * 100, dueDate: Number.isFinite(daysLeft) ? new Date(tNow + Math.max(0, daysLeft) * DAY).toISOString().slice(0, 10) : null, status, sample, hint };
  });
  return { items: items.sort((a, b) => a.remaining / (a.duty_hours_per_day || 1) - b.remaining / (b.duty_hours_per_day || 1)), sample };
}
/** บันทึกว่าทำ PM แล้ว (รีเซ็ตชั่วโมงนับจาก PM ล่าสุด) */
export function markPmDone(id: string, by: string): string | null {
  const st = getStore(); if (st.equipment.length === 0) st.equipment = SAMPLE_EQUIP(); // เริ่มเก็บข้อมูลจริงจากรายการตัวอย่าง
  const e = st.equipment.find((x) => x.id === id); if (!e) return 'ไม่พบอุปกรณ์';
  const days = Math.max(0, (Date.parse(today() + 'T00:00:00Z') - Date.parse(e.as_of + 'T00:00:00Z')) / DAY);
  const hours = e.run_hours + days * e.duty_hours_per_day;
  e.run_hours = hours; e.as_of = today(); e.last_pm_hours = hours;
  (st.pmLog ??= []).push({ id, at: Date.now(), by, hours }); st.pmLog = st.pmLog.slice(-300);
  commit(st); return null;
}
export const pmLog = () => (getStore().pmLog ?? []).slice(-20).reverse();
