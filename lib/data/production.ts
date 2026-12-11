// ยอดผลิตรายวัน (ตัน) — ใช้ค่าที่อัปโหลด ถ้าไม่มีใช้ข้อมูลจำลอง
import { rng, seedOf, dateOf } from '@/lib/history';
import { uploadedProduction, getStore } from '@/lib/data/store';

const DAY = 86_400_000;
const REF_DAY = Math.floor(Date.UTC(2026, 11, 1) / DAY);
/** ข้อมูลจำลอง: ~118 ตัน/วัน โตปีละ ~5% (เร็วกว่าการใช้พลังงานเล็กน้อย) */
export function mockTons(di: number): number {
  const r = rng(seedOf('prod', di)); const sun = dateOf(di).getUTCDay() === 0;
  return 118 * Math.pow(1.05, (di - REF_DAY) / 365) * (sun ? 0.9 : 1) * (1 + (r() - 0.5) * 0.1);
}
export const dayTons = (di: number) => uploadedProduction(di) ?? mockTons(di);
export function tonsBetween(from: number, to: number): number { let t = 0; for (let d = from; d < to; d++) t += dayTons(d); return t; }
export const productionIsUploaded = () => Object.keys(getStore().production).length > 0;
