'use client';
import { useState } from 'react';
import { CATS, estThb, FX, ITEMS, UPLIFT_HI, type Cat } from '@/lib/equipCatalog';
import '@/components/devices/devices.css';

const b = (n: number) => n.toLocaleString('th-TH');
export default function EquipCatalog() {
  const [c, setC] = useState<Cat>('power');
  const cat = CATS.find((x) => x.id === c)!;
  const items = ITEMS.filter((i) => i.cat === c);
  return (
    <div>
      <div className="note" style={{ borderColor: 'var(--amber)' }}>
        <b>อ่านก่อน:</b> ราคาที่แสดงเป็น <b>ราคาอ้างอิงจากผู้ขายต่างประเทศ</b> (ค้นเมื่อ 24 ธ.ค. 2026) ไม่ใช่ราคาในไทย และ <b>ยังไม่รวม</b> ภาษีนำเข้า/ค่าขนส่ง/กำไรตัวแทน · ช่วงบาทเป็น <b>การประมาณ</b> = ราคาอ้างอิง × อัตราสมมติ ({Object.entries(FX).map(([k, v]) => `${k} ${v}`).join(' · ')} บาท) และขยายขอบบน ×{UPLIFT_HI} · ต้องขอใบเสนอราคาจากตัวแทนในไทยก่อนจัดซื้อ · การเลือกรุ่นต้องตรวจ datasheet, ความเข้ากันได้กับของไหล (โซเดียม/โพแทสเซียมซิลิเกตเป็นด่าง/ข้น) และระดับพื้นที่เสี่ยง · รายการนี้ไม่ใช่การรับรองความเหมาะสมของรุ่นใดรุ่นหนึ่ง
      </div>
      <div className="tabs" style={{ flexWrap: 'wrap', marginTop: 10 }}>
        {CATS.map((x) => <button key={x.id} className={c === x.id ? 'on' : ''} onClick={() => setC(x.id)}>{x.name} ({ITEMS.filter((i) => i.cat === x.id).length})</button>)}
      </div>
      <div className="lbl" style={{ margin: '8px 0' }}>{cat.hint}</div>
      <div className="dm-list">
        <table style={{ minWidth: 980 }}>
          <thead><tr><th>ยี่ห้อ · รุ่น</th><th>ใช้กับจุดไหน</th><th>Modbus</th><th>ราคาอ้างอิง (ต่างประเทศ)</th><th>ประมาณการ (฿/ชิ้น)</th><th>ข้อควรระวัง</th></tr></thead>
          <tbody>
            {items.map((it) => { const e = estThb(it); return (
              <tr key={it.brand + it.model}>
                <td><b>{it.brand}</b><div>{it.model}</div>{it.spec && <div className="lbl">{it.spec}</div>}</td>
                <td>{it.use}</td>
                <td><span className={`dm-tag ${it.level === 'web' ? 'new' : 'ed'}`}>{it.level === 'web' ? 'พบในเอกสาร/หน้าสินค้า' : 'ต้องยืนยันกับผู้ผลิต'}</span><div className="lbl" style={{ marginTop: 4 }}>{it.modbus}</div></td>
                <td>{it.refs.length ? it.refs.map((r) => <div key={r.url}><a href={r.url} target="_blank" rel="noopener noreferrer" style={{ color: '#7be8ff' }}>{r.cur} {r.amt.toLocaleString('en-US')}</a> <span className="lbl">{r.where}{r.note ? ` · ${r.note}` : ''}</span></div>) : <span className="lbl">ไม่พบราคาสาธารณะ — ขอใบเสนอราคา</span>}</td>
                <td>{e ? <b>{b(e[0])} – {b(e[1])}</b> : <span className="lbl">—</span>}</td>
                <td className="lbl">{it.caution}</td>
              </tr>); })}
          </tbody>
        </table>
      </div>
      <div className="lbl" style={{ marginTop: 8 }}>การตรวจ Modbus: “พบในเอกสาร/หน้าสินค้า” หมายถึงผลค้นหาพบข้อความยืนยันของรุ่น/ตระกูลนั้น แต่ <b>ตัวเลือกสื่อสารขึ้นกับรหัสสั่งซื้อ (order code)</b> ต้องยืนยันก่อนซื้อ · งานติดตั้งมิเตอร์ไฟฟ้า/CT, ท่อไอน้ำ/ลมอัด/น้ำมันเตา ต้องทำโดยช่างมีคุณวุฒิภายใต้ LOTO + Permit to Work</div>
    </div>
  );
}
