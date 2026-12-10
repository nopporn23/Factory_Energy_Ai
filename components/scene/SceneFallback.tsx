import type { SceneData } from '../Scene';
// แสดงเมื่อเบราว์เซอร์/อุปกรณ์ไม่รองรับ WebGL หรือการเรนเดอร์ 3D ล้มเหลว — แสดงค่าสำคัญแบบตาราง (ไม่ใช่ข้อมูลปลอม: ใช้ค่าจาก snapshot เดียวกัน)
export default function SceneFallback({ d, reason }: { d: SceneData; reason: string }) {
  const rows: [string, string, string][] = [
    ['โหลดรวม', d.loadKw.toFixed(0), 'kW'], ['จากการไฟฟ้า', d.gridKw.toFixed(0), 'kW'], ['Solar', d.solarKw.toFixed(0), 'kW'],
    ['ไอน้ำ', d.steamTph.toFixed(2), 't/h'], ['น้ำเข้า', d.waterFlow.toFixed(1), 'm³/h'], ['ลมอัด', d.airFlow.toFixed(1), 'Nm³/min'],
  ];
  return (
    <div className="scene-fb" role="status">
      <div className="scene-fb-h"><b>ไม่สามารถแสดงแบบจำลอง 3D ได้</b><span>{reason}</span></div>
      <div className="scene-fb-g">{rows.map(([k, v, u]) => <div key={k}><small>{k}</small><b>{v}</b><i>{u}</i></div>)}</div>
      <div className="scene-fb-n">ระบบยังเก็บและแสดงข้อมูลตามปกติในหน้าอื่น — ลองเปิดด้วย Chrome/Edge/Safari รุ่นล่าสุด หรือเปิดการเร่งด้วยฮาร์ดแวร์ (Hardware acceleration)</div>
    </div>
  );
}
