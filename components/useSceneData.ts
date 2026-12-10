'use client';
import { useData } from './DataProvider';

/** แปลง snapshot เป็นข้อมูลสำหรับแบบจำลอง 3D (ใช้ร่วมกันระหว่าง Dashboard และโหมด TV) */
export function useSceneData() {
  const { snap, meter } = useData();
  const v = (id: string, k: string) => meter(id)?.v[k] ?? 0;
  const k = snap?.kpi;
  return {
    gridKw: k?.gridKw ?? 0, solarKw: k?.solarKw ?? 0, loadKw: k?.loadKw ?? 0,
    pv1Kw: v('PV-01', 'kw'), pv2Kw: v('PV-02', 'kw'), furnaceKw: v('EM-02', 'kw'),
    waterFlow: v('WM-01', 'flow'), coolFlow: v('WM-03', 'flow'), feedFlow: v('BW-01', 'flow'), level: v('WL-01', 'level') || 60,
    steamTph: k?.steamTph ?? 0, pressure: v('SM-01', 'pressure'), fuel: v('FO-01', 'flow'),
    feedTemp: v('BW-01', 'temp'), fuelTemp: v('FO-01', 'temp'), stackTemp: v('CE-01', 'temp'),
    o2: v('CE-01', 'o2'), co: v('CE-01', 'co'), nox: v('CE-01', 'nox'), so2: v('CE-01', 'so2'), dust: v('CE-01', 'dust'),
    airFlow: k?.airFlow ?? 0, airP: v('AM-01', 'pressure'),
  };
}
