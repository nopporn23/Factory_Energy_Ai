'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/useAuth';
import { UTILITIES } from '@/lib/utilities';
import DeviceManager from '@/components/devices/DeviceManager';
import '@/components/devices/devices.css';

interface F { key: string; label: string; unit: string; addr: number; fc: 3 | 4; type: string; scale: number; wordSwap: boolean }
interface D { id: string; utility: string; name: string; unit: number; custom: boolean; host: string | null; port: number | null; fields: F[] }

const HOW: Record<string, { path: string; note: string }> = {
  electric: { path: 'Power meter + CT → RS-485 → Moxa MGate → Switch → Server (Modbus TCP)', note: 'ติด CT ใน MDB โดยช่างไฟ ภายใต้ LOTO + Permit to Work · ห้ามเปิดวงจร CT ขณะมีกระแส · ตรวจทิศ CT และลำดับเฟส' },
  solar: { path: 'Inverter (Modbus RTU/TCP ในตัว) → MGate หรือ LAN ตรง → Switch → Server', note: 'Register map ขึ้นกับยี่ห้อ/รุ่น (บางรุ่น SunSpec) — ตรวจ datasheet ก่อนใช้ address ด้านล่าง' },
  water: { path: 'Flow meter / Level transmitter → RS-485 / Pulse / 4–20 mA → MGate หรือ ioLogik → Switch → Server', note: 'ท่อต้องเต็มและมีช่วงท่อตรง · ถ้าใช้ pulse ต้องรู้ปริมาณต่อ 1 pulse' },
  steam: { path: 'Vortex flow (ชดเชย P/T) / PT100 / CEMS → RS-485 · 4–20 mA → MGate/ioLogik → Switch → Server', note: 'งานท่อไอน้ำ/น้ำมันเตา ต้องปลดความดัน-ระบาย + LOTO · พื้นที่เสี่ยงติดไฟใช้อุปกรณ์ตามระดับพื้นที่ · CEMS ห้ามแก้การตั้งค่าที่ใช้รายงานกฎหมาย' },
  air: { path: 'Thermal mass flow / Pressure transmitter → RS-485 · 4–20 mA → MGate/ioLogik → Switch → Server', note: 'ติดหลังถังพัก/ไดร์เออร์ตามคู่มือ · ปลดความดันก่อนติดตั้ง' },
};
const reg = (f: F) => { const base = f.fc === 4 ? 30001 : 40001; return `${base + f.addr}`; };

export default function ConnectionMap() {
  const auth = useAuth();
  const [d, setD] = useState<D[]>([]); const [showIp, setShowIp] = useState(false); const [u, setU] = useState('electric'); const [tick, setTick] = useState(0);
  useEffect(() => {
    void fetch('/api/devices/map', { headers: auth.headers(), cache: 'no-store' }).then((r) => r.json()).then((j) => { setD(j.devices ?? []); setShowIp(!!j.showIp); }).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.token, auth.me?.role, tick]);
  const list = d.filter((x) => x.utility === u);
  const ut = UTILITIES.find((x) => x.id === u);
  const how = HOW[u];

  return (
    <div>
      <div className="tabs" style={{ flexWrap: 'wrap' }}>
        {UTILITIES.map((x) => <button key={x.id} className={u === x.id ? 'on' : ''} onClick={() => setU(x.id)} style={u === x.id ? { borderColor: x.color } : undefined}>{x.short} ({d.filter((y) => y.utility === x.id).length})</button>)}
      </div>
      {how && (
        <div className="note" style={{ marginTop: 10, borderColor: ut?.color }}>
          <b>เส้นทางการต่อ ({ut?.name}):</b> {how.path}<br /><span className="lbl">{how.note}</span>
        </div>
      )}
      {!showIp && <div className="note" style={{ marginTop: 8 }}>IP ซ่อนอยู่ — เข้าสู่ระบบ/ใส่รหัสผู้ดูแล (ในส่วน “เพิ่มการต่ออุปกรณ์” ด้านล่าง) เพื่อดู IP:พอร์ต</div>}
      <div className="dm-list" style={{ marginTop: 10 }}>
        <table style={{ minWidth: 880 }}>
          <thead><tr><th>อุปกรณ์</th><th>IP : พอร์ต</th><th>Unit ID</th><th>ค่าที่อ่าน</th><th>FC</th><th>Address (0-based)</th><th>Register (เลขแบบ 4xxxx)</th><th>ชนิด</th><th>scale</th></tr></thead>
          <tbody>
            {list.flatMap((dev) => dev.fields.map((f, i) => (
              <tr key={dev.id + f.key} style={i === 0 ? { borderTop: `2px solid ${ut?.color ?? '#00d9ff'}55` } : undefined}>
                {i === 0 && <td rowSpan={dev.fields.length}><b>{dev.id}</b>{dev.custom && <span className="dm-tag new">เพิ่มเอง</span>}<div className="lbl">{dev.name}</div></td>}
                {i === 0 && <td rowSpan={dev.fields.length}><code>{dev.host ? `${dev.host}:${dev.port}` : '••• (ซ่อน)'}</code></td>}
                {i === 0 && <td rowSpan={dev.fields.length}>{dev.unit}</td>}
                <td>{f.label} <span className="lbl">({f.key}{f.unit ? ` · ${f.unit}` : ''})</span></td>
                <td>{String(f.fc).padStart(2, '0')}</td>
                <td><code>{f.addr}</code></td>
                <td><code>{reg(f)}</code></td>
                <td>{f.type}{f.wordSwap ? ' (wordSwap)' : ''}</td>
                <td>{f.scale}</td>
              </tr>
            )))}
            {list.length === 0 && <tr><td colSpan={9} className="lbl" style={{ padding: 14 }}>ยังไม่มีอุปกรณ์ในระบบนี้ — กด “เพิ่มการเชื่อมต่ออุปกรณ์” ด้านล่าง</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="lbl" style={{ marginTop: 8 }}>Address เป็นแบบ 0-based ตามที่ส่งบนสาย (Holding 40001 = addr 0, Input 30001 = addr 0) · f32 / u32 ใช้ 2 register ต่อเนื่อง · ค่า IP/Address/ชนิดเป็น <b>ตัวอย่าง (placeholder)</b> ต้องแก้ให้ตรง datasheet และการสำรวจหน้างานจริงก่อนใช้งาน (ห้ามเดา)</div>
      <h4 className="sub" style={{ marginTop: 18 }}>เพิ่ม / แก้การต่ออุปกรณ์</h4>
      <DeviceManager onChanged={() => setTick((t) => t + 1)} />
    </div>
  );
}
