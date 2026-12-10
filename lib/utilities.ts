import type { UtilityId } from '@/lib/types';

export interface UtilityInfo {
  id: UtilityId;
  name: string;
  short: string;
  color: string;
  /** กราฟแนวโน้มที่แสดงในหน้ารายละเอียด: [meterId, fieldKey] */
  trends: [string, string][];
}

export const UTILITIES: UtilityInfo[] = [
  { id: 'electric', name: 'พลังงานไฟฟ้า', short: 'ไฟฟ้า', color: '#fbbf24', trends: [['EM-01', 'kw'], ['EM-02', 'kw'], ['EM-03', 'kw'], ['EM-04', 'kw']] },
  { id: 'solar', name: 'Solar Cell', short: 'โซลาร์', color: '#f97316', trends: [['PV-01', 'kw'], ['PV-02', 'kw']] },
  { id: 'water', name: 'พลังงานน้ำ', short: 'น้ำ', color: '#38bdf8', trends: [['WM-01', 'flow'], ['WM-02', 'flow'], ['WM-03', 'flow'], ['WL-01', 'level']] },
  { id: 'steam', name: 'ไอน้ำ / Boiler', short: 'ไอน้ำ', color: '#e2e8f0', trends: [['SM-01', 'flow'], ['SM-01', 'pressure'], ['BW-01', 'flow'], ['FO-01', 'flow'], ['BW-01', 'temp'], ['FO-01', 'temp'], ['CE-01', 'o2'], ['CE-01', 'nox'], ['CE-01', 'so2'], ['CE-01', 'dust']] },
  { id: 'air', name: 'พลังงานลม', short: 'ลม', color: '#34d399', trends: [['AM-01', 'flow'], ['AM-01', 'pressure'], ['AC-01', 'kw']] },
];

export const utilityInfo = (id: string) => UTILITIES.find((u) => u.id === id);
