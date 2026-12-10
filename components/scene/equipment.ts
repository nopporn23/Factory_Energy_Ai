// อุปกรณ์หลักในแบบจำลอง 3D: ตำแหน่งสัญลักษณ์สถานะ + การคำนวณสถานะ (ทำงาน/หยุด/เตือน/Alarm) จากข้อมูลสดและ Alert
import type { Alert, UtilityId } from '@/lib/types';
import type { SceneData } from '../Scene';
import type { V3 } from './parts';

export type Layer = 'electric' | 'solar' | 'water' | 'steam' | 'air' | 'fuel';
export type Status = 'running' | 'stopped' | 'warning' | 'alarm';
export interface EquipDef { id: string; name: string; utility: UtilityId; layer: Layer; pos: V3; page: string }
export interface EquipState extends EquipDef { status: Status; values: [string, string][] }

export const STATUS_COLOR: Record<Status, string> = { running: '#00E5A0', stopped: '#64748b', warning: '#FFB020', alarm: '#FF4757' };
export const STATUS_TH: Record<Status, string> = { running: 'ทำงานปกติ', stopped: 'หยุด/ไม่มีโหลด', warning: 'เตือน', alarm: 'Alarm' };

export const EQUIP: EquipDef[] = [
  { id: 'substation', name: 'Substation / Main Grid', utility: 'electric', layer: 'electric', pos: [-5, 4.4, 4.6], page: '/u/electric' },
  { id: 'furnace', name: 'เตาหลอม (Furnace)', utility: 'electric', layer: 'electric', pos: [-9.25, 6.2, 2.7], page: '/u/electric' },
  { id: 'solar', name: 'Solar Cell (หลังคา + ลานโซลาร์)', utility: 'solar', layer: 'solar', pos: [0, 6.3, 1], page: '/u/solar' },
  { id: 'boiler', name: 'Boiler + ปล่อง CEMS', utility: 'steam', layer: 'steam', pos: [11, 6.2, -4], page: '/u/steam' },
  { id: 'fuel', name: 'ถังน้ำมันเตา', utility: 'steam', layer: 'fuel', pos: [11, 3.4, 4], page: '/u/steam' },
  { id: 'compressor', name: 'Air Compressor', utility: 'air', layer: 'air', pos: [-9.5, 3.8, 9], page: '/u/air' },
  { id: 'tank', name: 'ถังเก็บน้ำ (Water Tower)', utility: 'water', layer: 'water', pos: [16, 10, -12], page: '/u/water' },
  { id: 'cooling', name: 'Cooling Tower', utility: 'water', layer: 'water', pos: [3, 5.2, -6.4], page: '/u/water' },
];

const worst = (alerts: Alert[], u: UtilityId): Status | null => {
  const a = alerts.filter((x) => x.utility === u);
  return a.some((x) => x.level === 'crit') ? 'alarm' : a.length ? 'warning' : null;
};
const f = (v: number, d = 0) => v.toFixed(d);

export function computeEquipment(d: SceneData, alerts: Alert[], live: boolean): EquipState[] {
  const run = (on: boolean, u: UtilityId): Status => (live ? (worst(alerts, u) ?? (on ? 'running' : 'stopped')) : 'stopped');
  return EQUIP.map((e) => {
    switch (e.id) {
      case 'substation': return { ...e, status: run(d.gridKw > 1, 'electric'), values: [['จากการไฟฟ้า', `${f(d.gridKw)} kW`], ['โหลดรวม', `${f(d.loadKw)} kW`]] };
      case 'furnace': return { ...e, status: run(d.furnaceKw > 5, 'electric'), values: [['กำลังไฟ', `${f(d.furnaceKw)} kW`]] };
      case 'solar': return { ...e, status: live ? (worst(alerts, 'solar') ?? (d.solarKw > 5 ? 'running' : 'stopped')) : 'stopped', values: [['รวม', `${f(d.solarKw)} kW`], ['หลังคา / ลาน', `${f(d.pv1Kw)} / ${f(d.pv2Kw)} kW`]] };
      case 'boiler': return { ...e, status: run(d.steamTph > 0.3, 'steam'), values: [['ไอน้ำ', `${f(d.steamTph, 2)} t/h @ ${f(d.pressure, 1)} bar`], ['O₂ / NOx', `${f(d.o2, 1)}% / ${f(d.nox)} ppm`], ['อุณหภูมิปล่อง', `${f(d.stackTemp)} °C`]] };
      case 'fuel': return { ...e, status: live ? (d.fuel > 0 ? 'running' : 'stopped') : 'stopped', values: [['อัตราจ่าย', `${f(d.fuel)} L/h`], ['อุณหภูมิ', `${f(d.fuelTemp, 1)} °C`]] };
      case 'compressor': return { ...e, status: run(d.airFlow > 1, 'air'), values: [['ลมอัด', `${f(d.airFlow, 1)} Nm³/min`], ['ความดัน', `${f(d.airP, 1)} bar`]] };
      case 'tank': return { ...e, status: run(true, 'water'), values: [['ระดับ', `${f(d.level)} %`], ['น้ำเข้า', `${f(d.waterFlow, 1)} m³/h`]] };
      default: return { ...e, status: live ? (d.coolFlow > 0.5 ? 'running' : 'stopped') : 'stopped', values: [['น้ำหล่อเย็น', `${f(d.coolFlow, 1)} m³/h`]] };
    }
  });
}
