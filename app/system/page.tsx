'use client';
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { DEVICES } from '@/config/devices';

/* ---------- ตัวเลขจากการตั้งค่าจริงของระบบ ---------- */
const cnt = (p: string) => DEVICES.filter((d) => d.id.startsWith(p)).length;
const N = { em: cnt('EM-'), pv: cnt('PV-'), wm: cnt('WM-'), wl: cnt('WL-'), sm: cnt('SM-'), bw: cnt('BW-'), fo: cnt('FO-'), ce: cnt('CE-'), am: cnt('AM-') };
const TOTAL_FIELDS = DEVICES.reduce((a, d) => a + d.fields.length, 0);

/* ---------- งบประมาณ (การประมาณ) ---------- */
interface Item { phase: 'base' | 'p1' | 'p2' | 'p3' | 'ai'; name: string; qty: number; lo: number; hi: number; note?: string }
const ITEMS: Item[] = [
  { phase: 'base', name: 'Local server (Industrial PC/Mini server, RAM 16GB, SSD 512GB+)', qty: 1, lo: 30_000, hi: 80_000, note: 'รัน Modbus poller + เว็บ + ฐานข้อมูล' },
  { phase: 'base', name: 'UPS 1 kVA สำหรับ Server/Switch/Gateway', qty: 1, lo: 8_000, hi: 25_000 },
  { phase: 'base', name: 'Industrial Ethernet Switch (Managed 8 ports)', qty: 3, lo: 5_000, hi: 18_000, note: 'แยก VLAN จากเครือข่ายสำนักงาน' },
  { phase: 'base', name: 'ตู้ Panel + Power Supply 24VDC + เบรกเกอร์ + Terminal + สาย RS-485 shield/สาย LAN (เหมา)', qty: 1, lo: 60_000, hi: 180_000 },
  { phase: 'p1', name: 'Multifunction Power Meter (RS-485 Modbus RTU)', qty: N.em, lo: 6_000, hi: 25_000, note: 'EM-01..EM-08' },
  { phase: 'p1', name: 'CT แบบ split-core (ชุด 3 ตัว/มิเตอร์)', qty: N.em, lo: 3_000, hi: 12_000, note: 'เลือกพิกัดตามกระแสโหลดจริง' },
  { phase: 'p1', name: 'Moxa MGate (Modbus RTU→TCP Gateway) หรือเทียบเท่า', qty: 2, lo: 12_000, hi: 35_000, note: '1 ตัวต่อ 1 สาย RS-485' },
  { phase: 'p1', name: 'อุปกรณ์สื่อสาร Inverter Solar (ใช้ Modbus ในตัว/Datalogger/RS-485 adapter)', qty: N.pv, lo: 0, hi: 10_000, note: 'ตรวจสอบรุ่น Inverter ก่อน' },
  { phase: 'p2', name: 'Flow meter น้ำ (Electromagnetic/Ultrasonic, Modbus หรือ Pulse)', qty: N.wm, lo: 20_000, hi: 90_000, note: 'WM-01..WM-06' },
  { phase: 'p2', name: 'Level transmitter ถังน้ำ (4–20 mA)', qty: N.wl, lo: 8_000, hi: 25_000 },
  { phase: 'p2', name: 'Moxa ioLogik E1240 (Analog Input 4–20 mA → Modbus TCP)', qty: 1, lo: 15_000, hi: 35_000 },
  { phase: 'p3', name: 'Steam flow meter (Vortex + ชดเชยความดัน/อุณหภูมิ, Modbus)', qty: N.sm, lo: 60_000, hi: 220_000, note: 'SM-01..SM-06 · ติดตั้งต้องหยุดจ่ายไอน้ำ' },
  { phase: 'p3', name: 'Flow meter น้ำป้อน Boiler', qty: N.bw, lo: 30_000, hi: 100_000 },
  { phase: 'p3', name: 'Flow meter น้ำมันเตา (PD/Oval gear/Coriolis, Pulse หรือ Modbus)', qty: N.fo, lo: 40_000, hi: 150_000 },
  { phase: 'p3', name: 'PT100 + Transmitter (อุณหภูมิน้ำป้อน, อุณหภูมิน้ำมันเตา)', qty: 2, lo: 3_000, hi: 12_000 },
  { phase: 'p3', name: 'Moxa ioLogik E1240 (อุณหภูมิ/ความดัน/ระดับ)', qty: 2, lo: 15_000, hi: 35_000 },
  { phase: 'p3', name: 'อินเทอร์เฟซอ่านค่า CEMS เดิม (Modbus/Analog gateway) — ไม่รวมตัวเครื่องวิเคราะห์ CEMS', qty: N.ce, lo: 15_000, hi: 45_000, note: 'ใช้ CEMS ที่มีอยู่/ที่ต้องมีตามใบอนุญาต' },
  { phase: 'p3', name: 'Thermal mass flow meter ลมอัด (Modbus)', qty: N.am, lo: 40_000, hi: 130_000, note: 'AM-01..AM-06' },
  { phase: 'p3', name: 'Pressure transmitter 4–20 mA (ลมอัด/ไอน้ำ)', qty: 2, lo: 5_000, hi: 15_000 },
  { phase: 'ai', name: 'AI server (Workstation + GPU VRAM 16–24 GB) — ทางเลือก ถ้าต้องการ Local LLM', qty: 1, lo: 120_000, hi: 450_000, note: 'ไม่ต้องมีถ้าใช้สรุปจากกฎ/ใช้ Claude API' },
];
const PHASES: { id: Item['phase']; name: string; def: boolean }[] = [
  { id: 'base', name: 'พื้นฐาน: Server, เครือข่าย, ตู้', def: true },
  { id: 'p1', name: 'เฟส 1: ไฟฟ้า + Solar', def: true },
  { id: 'p2', name: 'เฟส 2: น้ำ', def: true },
  { id: 'p3', name: 'เฟส 3: ไอน้ำ/Boiler/CEMS + ลมอัด', def: true },
  { id: 'ai', name: 'ทางเลือก: AI server (Local LLM)', def: false },
];
const baht = (v: number) => Math.round(v).toLocaleString('th-TH');
const mb = (v: number) => `${(v / 1e6).toFixed(2)} ล้าน`;

const Sec = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section id={id} style={{ scrollMarginTop: 80 }}><h3 className="sec">{title}</h3>{children}</section>
);
const Tbl = ({ head, rows }: { head: string[]; rows: ReactNode[][] }) => (
  <div className="card tbl devtbl" style={{ maxHeight: 'none' }}>
    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} style={{ whiteSpace: 'normal', verticalAlign: 'top', minWidth: j === 0 ? 120 : 160 }}>{c}</td>)}</tr>)}</tbody>
    </table>
  </div>
);
const Steps = ({ items }: { items: ReactNode[] }) => <ol className="steps">{items.map((s, i) => <li key={i}>{s}</li>)}</ol>;
const Warn = ({ children }: { children: ReactNode }) => <div className="note warnbox">⚠ <b>ความปลอดภัย:</b> {children}</div>;

export default function Page() {
  const [on, setOn] = useState<Record<string, boolean>>(Object.fromEntries(PHASES.map((p) => [p.id, p.def])));
  const [labor, setLabor] = useState(20);   // % ค่าติดตั้ง/เดินสาย/Commissioning (สมมติฐาน)
  const [cont, setCont] = useState(10);     // % สำรองความเสี่ยง

  const calc = useMemo(() => {
    const per = PHASES.map((p) => {
      const rows = ITEMS.filter((i) => i.phase === p.id);
      return { ...p, lo: rows.reduce((a, i) => a + i.qty * i.lo, 0), hi: rows.reduce((a, i) => a + i.qty * i.hi, 0) };
    });
    const sel = per.filter((p) => on[p.id]);
    const eqLo = sel.reduce((a, p) => a + p.lo, 0), eqHi = sel.reduce((a, p) => a + p.hi, 0);
    const lLo = (eqLo * labor) / 100, lHi = (eqHi * labor) / 100;
    const cLo = ((eqLo + lLo) * cont) / 100, cHi = ((eqHi + lHi) * cont) / 100;
    return { per, eqLo, eqHi, lLo, lHi, cLo, cHi, totLo: eqLo + lLo + cLo, totHi: eqHi + lHi + cHi };
  }, [on, labor, cont]);
  const EL = 4.2; // ค่าไฟตัวอย่าง ฿/kWh (เท่ากับ config/tariffs.ts)
  const srvYr = 0.15 * 8760 * EL, aiYr = 0.4 * 8760 * EL;

  return (
    <div className="page">
      <h1>สรุประบบ: อุปกรณ์ · การต่อสาย · Modbus/Moxa · Server · AI · งบประมาณ</h1>
      <div className="note" style={{ marginBottom: 12 }}>
        ⚠ <b>ข้อมูลในหน้านี้เป็นแนวทาง/ข้อเสนอแนะ</b> — รุ่นอุปกรณ์ที่ยกตัวอย่างต้องตรวจสอบ datasheet/คู่มือล่าสุดของผู้ผลิต, ราคาเป็น "การประมาณ" ช่วงกว้างจากประสบการณ์ทั่วไป ไม่ใช่ใบเสนอราคา ต้องขอราคาจริงจากผู้จำหน่าย, ชื่อพื้นที่/จำนวนจุดวัดอ้างอิงจาก config ตัวอย่างของระบบ ต้องปรับให้ตรงโรงงานจริง
      </div>
      <nav className="anchors">
        {[['arch', 'ภาพรวม'], ['hw', 'อุปกรณ์ & Sensor'], ['wire', 'การต่อสาย'], ['moxa', 'Moxa & Modbus'], ['server', 'Local Server'], ['ai', 'Local AI'], ['cost', 'งบประมาณ'], ['plan', 'ลำดับงาน']].map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}
      </nav>

      <Warn>งานไฟฟ้า (ติด CT/มิเตอร์ใน MDB), งานท่อไอน้ำ/ลมอัด/น้ำมันเตา (ติดตั้ง flow meter ต้องปลดความดัน/ระบายและทำ LOTO), และงานในพื้นที่เสี่ยงติดไฟ (น้ำมันเตา/ถังเก็บ) ต้องทำโดยช่างที่มีคุณวุฒิภายใต้ Permit to Work · <b>ห้ามเปิดวงจรทุติยภูมิของ CT ขณะมีกระแสไหล</b> (เกิดแรงดันสูงอันตราย ต้องลัดวงจรขั้ว CT ก่อนถอดสาย) · ระบบนี้ <b>อ่านค่าอย่างเดียว ไม่ควบคุม/สั่งงานอุปกรณ์</b> และไม่แทนระบบ Alarm/Interlock ความปลอดภัยของ Boiler/ถังความดัน</Warn>

      <Sec id="arch" title="1) ภาพรวมการทำงาน (Data flow)">
        <div className="flow">
          <div className="fbox"><b>① หน้างาน</b><span>Power meter, Flow meter (น้ำ/ไอน้ำ/น้ำมัน/ลม), PT100, Pressure/Level transmitter, Inverter Solar, CEMS</span></div>
          <div className="farrow">RS-485 / 4–20 mA / Pulse / Modbus TCP</div>
          <div className="fbox"><b>② Moxa</b><span>MGate: RS-485 → Modbus TCP<br />ioLogik E1200: 4–20 mA, PT100, Pulse → Modbus TCP</span></div>
          <div className="farrow">Ethernet (Switch, แยก VLAN)</div>
          <div className="fbox"><b>③ Local server</b><span>Next.js (Modbus poller + เว็บ) + ฐานข้อมูล + Local AI</span></div>
          <div className="farrow">เบราว์เซอร์ใน LAN</div>
          <div className="fbox"><b>④ ผู้ใช้</b><span>PC / มือถือ (Wi-Fi โรงงาน) / จอ TV โหมด /tv</span></div>
        </div>
        <div className="lbl" style={{ marginTop: 8 }}>ไม่บังคับ: ส่งข้อมูลสรุปออกไป Cloud (เช่น Railway) แบบ outbound เท่านั้น โดย<b>ไม่เปิดพอร์ตเข้าโรงงาน</b> (ปัจจุบันโค้ดรองรับแบบ Local server เต็มรูปแบบ; โหมด Edge→Cloud ยังไม่ได้พัฒนา)</div>
        <Tbl head={['รายการ', 'จำนวนในระบบตัวอย่าง']} rows={[
          ['มิเตอร์ไฟฟ้า / Inverter Solar', `${N.em} / ${N.pv} ตัว`], ['มิเตอร์น้ำ + ระดับถัง', `${N.wm} + ${N.wl} จุด`],
          ['มิเตอร์ไอน้ำ + น้ำป้อน + น้ำมัน + CEMS', `${N.sm} + ${N.bw} + ${N.fo} + ${N.ce} จุด`], ['มิเตอร์ลมอัด', `${N.am} จุด`],
          ['รวมอุปกรณ์ที่ poll / ค่าที่อ่านต่อรอบ', `${DEVICES.length} อุปกรณ์ / ${TOTAL_FIELDS} ค่า`],
        ]} />
      </Sec>

      <Sec id="hw" title="2) อุปกรณ์และ Sensor ที่ใช้ (แยกตามหมวด)">
        <Tbl head={['หมวด / จุดวัด', 'อุปกรณ์ / Sensor (ตัวอย่างชนิด)', 'สัญญาณออก', 'ต่อเข้า', 'หมายเหตุการติดตั้ง']} rows={[
          ['ไฟฟ้า (Main + ฟีดเดอร์ย่อย)', 'Multifunction power meter + CT split-core (วัด kW, kWh, V, A, PF, Hz)', 'Modbus RTU (RS-485)', 'MGate → LAN', 'ติดใน MDB, ใช้ CT พิกัดตามโหลด, ตรวจทิศ CT และลำดับเฟส'],
          ['Solar', 'อ่านจาก Inverter โดยตรง (Modbus RTU/TCP ในตัว) หรือมิเตอร์ที่จุดต่อ', 'Modbus RTU/TCP', 'MGate หรือ LAN ตรง', 'Register map ขึ้นกับยี่ห้อ/รุ่น (บางรุ่นเป็นแบบ SunSpec — ตรวจ datasheet)'],
          ['น้ำ (มิเตอร์หลักประปา + ย่อย)', 'Electromagnetic หรือ Ultrasonic flow meter; Level transmitter ถัง', 'Modbus RTU / Pulse / 4–20 mA', 'MGate หรือ ioLogik', 'ท่อต้องเต็มและมีช่วงท่อตรงตามคู่มือ; ถ้าใช้ pulse ต้องรู้ค่า L/pulse'],
          ['ไอน้ำ (Header + ย่อย)', 'Vortex flow meter ที่มีการชดเชยความดัน/อุณหภูมิ (ได้ t/h และ totalizer)', 'Modbus RTU / 4–20 mA / Pulse', 'MGate หรือ ioLogik', 'ติดตั้งต้อง LOTO + ระบายความดัน; ไอน้ำร้อน/ความดันสูง'],
          ['น้ำป้อน Boiler', 'Flow meter + PT100 (อุณหภูมิน้ำเข้า)', 'Modbus/Pulse + 4–20 mA/RTD', 'ioLogik', 'ติด PT100 ใน thermowell'],
          ['น้ำมันเตา Boiler', 'Flow meter ชนิด PD/Oval gear หรือ Coriolis + PT100 (อุณหภูมิน้ำมัน)', 'Pulse/Modbus + RTD', 'ioLogik/MGate', 'น้ำมันเตาหนืด/ร้อน — เลือกชนิดมิเตอร์ให้เหมาะ; พื้นที่เสี่ยงไฟไหม้ ต้องใช้อุปกรณ์ตามระดับพื้นที่'],
          ['CEMS ปล่อง', 'ใช้เครื่องวิเคราะห์ CEMS ที่มีอยู่ ดึงค่าผ่าน Modbus หรือ 4–20 mA (O₂, CO, NOx, SO₂, Dust, Temp)', 'Modbus / 4–20 mA', 'MGate/ioLogik', 'ห้ามแก้การตั้งค่า CEMS ที่ใช้รายงานกฎหมาย; ระบบนี้แสดงเพื่ออ้างอิงภายในเท่านั้น'],
          ['ลมอัด (Header + ย่อย)', 'Thermal mass flow meter (Nm³/min) + Pressure transmitter', 'Modbus RTU / 4–20 mA', 'MGate/ioLogik', 'ติดตั้งหลังถังพัก/ไดร์เออร์ ตามคู่มือ; ปลดความดันก่อนติด'],
          ['กำลังไฟคอมเพรสเซอร์', 'ใช้มิเตอร์ไฟฟ้าของคอมเพรสเซอร์ (EM-05) คำนวณ kWh/1000 Nm³', 'Modbus RTU', 'MGate', 'ไม่ต้องซื้อเพิ่ม'],
        ]} />
      </Sec>

      <Sec id="wire" title="3) การต่อสายและสัญญาณ">
        <div className="grid kpis" style={{ alignItems: 'start' }}>
          <div className="card"><div className="lbl"><b>RS-485 (Modbus RTU)</b></div>
            <ul className="aibul"><li>สายคู่บิดเกลียวมีชีลด์ ต่อ A/B (และ GND/COM ถ้าคู่มือกำหนด)</li><li>ต่อแบบ <b>Daisy-chain</b> (ไม่ต่อแบบดาว/แตกกิ่งยาว)</li><li>ใส่ตัวต้านทานปลายสาย <b>120 Ω</b> ที่ปลายทั้ง 2 ด้านของสาย</li><li>ตั้ง Baud/Parity/Stop bit <b>เหมือนกันทั้งสาย</b>; Unit (Slave) ID ไม่ซ้ำ (1–247)</li><li>ต่อชีลด์ลงกราวด์ที่ปลายด้านเดียว, เดินแยกจากสายกำลัง/อินเวอร์เตอร์</li><li>จำนวนอุปกรณ์ต่อสายและระยะสูงสุด ดูตามคู่มือ transceiver ของรุ่นที่ใช้ (โดยทั่วไปออกแบบที่ 32 unit loads, ~1,200 ม. ที่ความเร็วต่ำ)</li></ul></div>
          <div className="card"><div className="lbl"><b>4–20 mA / PT100 / Pulse</b></div>
            <ul className="aibul"><li>4–20 mA: ใช้ไฟ 24 VDC ตามแบบ loop-powered/active ของรุ่น, สายมีชีลด์</li><li>PT100: ต่อ 3 สาย/4 สาย เข้าโมดูล RTD หรือใช้ transmitter แปลงเป็น 4–20 mA</li><li>Pulse: ต่อเข้า Digital Input (counter) ของ ioLogik — ต้องรู้ <b>ปริมาณต่อ 1 pulse</b></li><li>ไม่ลืมต่อกราวด์/ป้องกันฟ้าผ่าและ surge ในตู้</li></ul></div>
        </div>
        <Tbl head={['สูตร/ตัวอย่างการแปลงค่า', 'วิธีคำนวณ', 'ตัวอย่าง (ตรวจแล้ว)']} rows={[
          ['4–20 mA → หน่วยวิศวกรรม', 'ค่า = (I − 4) ÷ 16 × (Max − Min) + Min', 'ความดัน 0–16 bar, I = 12 mA → (12−4)÷16×16 = 8 bar'],
          ['Pulse → อัตราการไหล', 'อัตรา = (ผลต่าง pulse × ปริมาณ/pulse) ÷ เวลา', '250 pulse ใน 60 s, 10 L/pulse → 2,500 L/min = 150 m³/h'],
          ['Register ทศนิยม (scale)', 'ค่าจริง = ค่า raw × scale', 'raw 2305, scale 0.1 → 230.5 V'],
          ['Float32 (2 register)', 'รวม 2 word เป็น IEEE-754; ถ้าลำดับ word กลับ ให้เปิด wordSwap', 'ค่า 100.0 = 0x42C80000 → [0x42C8, 0x0000] ปกติ / [0x0000, 0x42C8] ต้อง wordSwap'],
        ]} />
      </Sec>

      <Sec id="moxa" title="4) Moxa และการอ่านค่า Modbus">
        <div className="lbl" style={{ marginBottom: 8 }}>บทบาทของ Moxa (ตัวอย่างตระกูลอุปกรณ์ — เลือกรุ่นและตรวจจำนวนพอร์ต/การเชื่อมต่อสูงสุดจากคู่มือรุ่นนั้น):</div>
        <Tbl head={['อุปกรณ์', 'ใช้ทำอะไร', 'เหมาะกับ']} rows={[
          ['MGate (Modbus Gateway เช่น ซีรีส์ MB3000)', 'แปลง Modbus RTU (RS-485) ↔ Modbus TCP, map Unit ID ไปยังพอร์ต serial', 'มิเตอร์ไฟฟ้า/flow meter ที่เป็น RS-485'],
          ['ioLogik E1200 (Remote I/O)', 'อ่าน 4–20 mA / RTD / Digital Input (pulse) แล้วให้บริการเป็น Modbus TCP', 'Sensor แบบอนาล็อก/พัลส์ที่ไม่มี Modbus'],
          ['NPort (Serial Device Server)', 'ส่งต่อพอร์ต serial ผ่านเครือข่าย (โหมด TCP/Real COM)', 'กรณีต้องการ serial tunnel; ถ้าจะใช้ Modbus TCP ตรง ๆ MGate สะดวกกว่า'],
          ['Industrial Ethernet Switch (เช่น ซีรีส์ EDS)', 'เครือข่ายในตู้/โรงงาน ทนสภาพแวดล้อม', 'เชื่อม gateway/ioLogik เข้า server'],
        ]} />
        <h4 className="sub">ขั้นตอนตั้งค่าและอ่านค่า</h4>
        <Steps items={[
          <>ตั้ง IP ให้ MGate/ioLogik (subnet เดียวกับ server) ผ่านหน้าเว็บของอุปกรณ์หรือยูทิลิตี้ของ Moxa (เช่น Device Search Utility/MXconfig — ตรวจตามรุ่น) และตั้งรหัสผ่านใหม่ ห้ามใช้ค่า default</>,
          <>ที่ MGate: ตั้งพารามิเตอร์ serial ให้ตรงกับมิเตอร์ (baud/parity/stop), เปิด Modbus TCP (พอร์ต 502), ตั้งการ route ตาม Unit ID และ response timeout</>,
          <>ที่ ioLogik: ตั้งช่วงสัญญาณ (เช่น 4–20 mA), เปิดนับ pulse ถ้าต้องใช้ แล้วดูตาราง Modbus address ของรุ่นนั้นในคู่มือ (ห้ามเดาเลข address)</>,
          <>ทดสอบด้วยโปรแกรม Modbus master (เช่น Modbus Poll, QModMaster, mbpoll) อ่านที่ IP ของ gateway + Unit ID + address ให้ได้ค่าที่ตรงกับหน้าจอมิเตอร์ก่อน</>,
          <>ใส่ค่าที่ทดสอบได้ลง <code>config/devices.ts</code> ต่ออุปกรณ์: <code>host</code> = IP ของ gateway, <code>unit</code> = Slave ID, และแต่ละค่า: <code>addr</code>, <code>fc</code> (3 = Holding, 4 = Input), <code>type</code> (f32/u16/i16/u32), <code>scale</code>, <code>wordSwap</code></>,
          <>ตั้ง <code>DATA_SOURCE=modbus</code> แล้ว restart → ดูหน้า "อุปกรณ์" ว่า Online, latency, % สำเร็จ ปกติ และเทียบค่ากับหน้าจอมิเตอร์จริง</>,
        ]} />
        <Tbl head={['ประเด็นที่มักผิด', 'วิธีตรวจ']} rows={[
          ['Address เลื่อน 1 (40001 กับ 0)', 'ระบบนี้ใช้ address แบบ 0-based ตามที่ส่งบนสาย: Holding 40001 = addr 0, 40101 = addr 100 — เทียบกับ Modbus Poll'],
          ['ค่าเพี้ยนเป็นเลขแปลก ๆ (Float32)', 'ลอง wordSwap = true/false และตรวจว่าใช้ FC03 หรือ FC04'],
          ['ค่าผิดเป็นสิบเท่า/ร้อยเท่า', 'ตรวจ scale ในคู่มือ (เช่น หน่วย 0.1 V หรือ Wh แทน kWh)'],
          ['Offline เป็นบางตัว', 'Unit ID ซ้ำ, baud/parity ไม่ตรง, สายสลับ A/B, ไม่มีตัวต้านทานปลายสาย, หรือเกินจำนวนการเชื่อมต่อของ gateway'],
          ['Offline ทุกตัวจาก Railway', 'Railway เข้า IP ภายในโรงงานไม่ได้ — ต้องรันบน Local server หรือใช้ VPN/Edge push'],
        ]} />
        <div className="lbl" style={{ marginTop: 8 }}>หมายเหตุ: ระบบปัจจุบันอ่านด้วย Modbus TCP แบบเชื่อมต่อต่อรอบต่ออุปกรณ์ (ทดสอบกับ mock server ใน <code>scripts/mock-modbus-server.mjs</code> แล้ว แต่ <b>ยังไม่ได้ทดสอบกับมิเตอร์จริง</b>) · ถ้าหลายตัวใช้ gateway เดียวกัน ให้ใส่ IP เดียวกันแต่ Unit ID ต่างกัน และตรวจจำนวน TCP connection สูงสุดของ gateway</div>
      </Sec>

      <Sec id="server" title="5) การดึงข้อมูลเข้า Local web server โรงงาน">
        <Tbl head={['ทางเลือก', 'ทำงานอย่างไร', 'ข้อดี / ข้อเสีย']} rows={[
          [<b key="a">A. Local server (แนะนำ)</b>, 'รันแอปนี้ทั้งชุดบนเครื่องในโรงงาน (DATA_SOURCE=modbus) ผู้ใช้เข้าผ่าน http://IP-server:3000', 'ข้อมูลอยู่ในโรงงาน, ไม่เปิดพอร์ตออกนอก, latency ต่ำ / ต้องดูแลเครื่อง สำรองข้อมูล และ UPS'],
          ['B. Edge → Cloud', 'เครื่องในโรงงานอ่าน Modbus แล้วส่งสรุปออกไป Railway ผ่าน HTTPS (outbound)', 'ดูจากภายนอกได้ / ยังไม่ได้พัฒนาในโค้ด, ข้อมูลออกนอกโรงงาน'],
          ['C. VPN เข้า LAN', 'ให้ Railway/เซิร์ฟเวอร์ภายนอกเชื่อม VPN (เช่น WireGuard/Tailscale) เข้าถึง Modbus', 'ใช้โค้ดเดิมได้ / เสี่ยงถ้าตั้งค่าผิด, ต้องควบคุมสิทธิ์เข้มงวด'],
        ]} />
        <h4 className="sub">ขั้นตอนติดตั้งบน Local server (แบบ A)</h4>
        <Steps items={[
          'ติดตั้ง Node.js (เวอร์ชัน LTS) บน Windows Server/Linux แล้วนำโค้ดจาก GitHub ลงเครื่อง',
          <>รัน <code>npm ci</code> → สร้างไฟล์ <code>.env</code> (ดู <code>.env.example</code>): <code>DATA_SOURCE=modbus</code>, <code>ADMIN_TOKEN</code>, อัตราค่าไฟ/EF ฯลฯ → <code>npm run build</code> → <code>npm start</code> (พอร์ต 3000)</>,
          'ตั้งให้รันเป็น service อัตโนมัติ (Linux: systemd / Windows: NSSM หรือ PM2) และตั้ง Windows/Linux firewall ให้เปิดพอร์ต 3000 เฉพาะ LAN โรงงาน',
          'ถ้าต้องการ HTTPS ภายใน ให้ใช้ reverse proxy (เช่น Caddy/nginx) — ADMIN_TOKEN ที่ส่งผ่าน HTTP ธรรมดาอาจถูกดักได้ในเครือข่าย',
          <>จอ TV: เปิดเบราว์เซอร์โหมด kiosk ที่ <code>http://IP-server:3000/tv</code></>,
          'วาง server และ gateway ไว้ใน VLAN ควบคุม แยกจากเครือข่ายสำนักงาน/Wi-Fi แขก; ห้ามเปิดพอร์ต 502 หรือ 3000 ออกอินเทอร์เน็ต',
        ]} />
        <div className="note" style={{ marginTop: 8 }}>
          <b>ข้อมูลย้อนหลังจริง:</b> ตอนนี้หน้ารายวัน/เดือน/ปี, ค่าใช้จ่าย, คาร์บอน เป็นข้อมูลจำลอง — ต้องเพิ่มฐานข้อมูล (เช่น PostgreSQL/TimescaleDB หรือ SQLite) ที่ Local server · การประมาณปริมาณข้อมูล: {TOTAL_FIELDS} ค่า × 1,440 นาที = <b>{baht(TOTAL_FIELDS * 1440)}</b> แถว/วัน ถ้าเก็บทุก 1 นาที (≈ {baht(TOTAL_FIELDS * 1440 * 365 / 1e6)} ล้านแถว/ปี) หรือ {baht(TOTAL_FIELDS * 96)} แถว/วัน ถ้าเก็บทุก 15 นาที — แนะนำเก็บละเอียด 1 นาทีช่วงสั้น แล้วสรุปเป็น 15 นาที/รายชั่วโมงเก็บระยะยาว (ข้อเสนอแนะ)
        </div>
      </Sec>

      <Sec id="ai" title="6) Local AI อ่านค่าและวิเคราะห์">
        <Tbl head={['ระดับ', 'ทำอะไร', 'ต้องมี GPU?', 'ข้อมูลออกนอกโรงงาน?']} rows={[
          [<b key="1">L1: กฎ/สถิติ (มีแล้ว)</b>, 'เทียบค่าเฉลี่ย 7 วัน, z-score, MTD/YTD, ประสิทธิภาพ Boiler, PF, ส่วนต่างมิเตอร์หลัก-ย่อย → สถานะ + ข้อเสนอแนะ', 'ไม่ต้อง', 'ไม่'],
          [<b key="2">L2: Local LLM (เพิ่มแล้ว)</b>, 'เรียบเรียงสรุปภาษาไทย + ตอบคำถามในหน้า "ถาม AI" จากตัวเลขของระบบ ผ่านโมเดลที่รันในโรงงาน (Ollama/llama.cpp/vLLM/LM Studio แบบ OpenAI-compatible)', 'แนะนำ (หรือ CPU ช้า)', 'ไม่'],
          ['L3: ML พยากรณ์/จับความผิดปกติ (อนาคต)', 'พยากรณ์โหลด, จับ anomaly จากข้อมูลย้อนหลังจริง', 'ไม่จำเป็น', 'ไม่'],
        ]} />
        <h4 className="sub">ตั้งค่า Local LLM</h4>
        <Steps items={[
          'เครื่อง AI server: ติดตั้ง Ollama (หรือ runtime อื่นที่มี OpenAI-compatible API)',
          <>ดึงโมเดลที่ต้องการ เช่น <code>ollama pull &lt;ชื่อโมเดล&gt;</code> — เลือกโมเดลที่<b>ตอบภาษาไทยได้ดี</b> (ตระกูลตัวอย่าง: Qwen, Llama, Gemma, Typhoon) แล้วทดสอบด้วยคำถามจริงก่อนใช้งาน</>,
          <>ตรวจ API: <code>curl http://AI-SERVER:11434/v1/models</code></>,
          <>ที่ Web server ตั้ง env: <code>LLM_BASE_URL=http://AI-SERVER:11434/v1</code> และ <code>LLM_MODEL=&lt;ชื่อโมเดล&gt;</code> (ถ้าต้องมี key: <code>LLM_API_KEY</code>) → restart</>,
          'เปิดหน้า "ถาม AI" ใส่ ADMIN_TOKEN แล้วลองถาม เช่น "สรุปสถานะโรงงานตอนนี้" และเทียบตัวเลขที่ตอบกับหน้าจอจริงทุกครั้งช่วงแรก',
        ]} />
        <Tbl head={['ขนาดโมเดล (ควอนไทซ์ 4-bit)', 'VRAM โดยประมาณ', 'หมายเหตุ']} rows={[
          ['~7–8B พารามิเตอร์', '≈ 5–6 GB', 'เร็ว เหมาะสรุปสั้น แต่ภาษาไทย/การให้เหตุผลอาจพลาดบ่อย'],
          ['~14B', '≈ 9–11 GB', 'สมดุล'],
          ['~32B', '≈ 20–24 GB', 'คุณภาพดีกว่า ต้อง GPU ใหญ่'],
        ]} />
        <div className="lbl" style={{ marginTop: 6 }}>ตัวเลข VRAM เป็นการประมาณคร่าว ๆ (ขึ้นกับ runtime/ความยาวบริบท) · โมเดลเล็กอาจ "แต่งตัวเลข" ได้ — ระบบจึงส่งเฉพาะข้อมูลสรุปให้โมเดล สั่งให้ใช้เฉพาะตัวเลขที่ให้ และตั้ง temperature ต่ำ แต่ยังต้องตรวจทานเสมอ</div>
        <Warn>Ollama ค่าเริ่มต้นฟังเฉพาะ localhost และ <b>ไม่มีระบบยืนยันตัวตน</b> — ถ้าเปิดให้เครื่องอื่นเรียก (เช่น OLLAMA_HOST=0.0.0.0) ต้องจำกัดด้วย firewall ให้เฉพาะ Web server เท่านั้น · คำแนะนำจาก AI เป็นข้อเสนอแนะ ห้ามใช้ตัดสินใจปิด/ข้าม Alarm หรือ Interlock</Warn>
      </Sec>

      <Sec id="cost" title="7) ประเมินค่าใช้จ่ายทั้งหมด (การประมาณ)">
        <div className="note" style={{ marginBottom: 10 }}>ราคาต่อหน่วยเป็นช่วงประมาณการตลาดโดยคร่าว ๆ (ไม่ใช่ใบเสนอราคา) แปรผันตามขนาดท่อ/ยี่ห้อ/รุ่น/พื้นที่เสี่ยง — ติ๊กเลือกเฟสที่ต้องการ และปรับ % ค่าติดตั้ง/สำรองได้</div>
        <div className="card" style={{ marginBottom: 10 }}>
          {PHASES.map((p) => <label key={p.id} className="row"><input type="checkbox" checked={on[p.id]} onChange={(e) => setOn({ ...on, [p.id]: e.target.checked })} /> {p.name}</label>)}
          <label className="row">ค่าติดตั้ง/เดินสาย/Commissioning (% ของอุปกรณ์, สมมติฐาน):
            <input className="inp" type="number" min={0} max={100} value={labor} onChange={(e) => setLabor(Math.max(0, Number(e.target.value)))} style={{ width: 90 }} /></label>
          <label className="row">สำรองความเสี่ยง (%):
            <input className="inp" type="number" min={0} max={100} value={cont} onChange={(e) => setCont(Math.max(0, Number(e.target.value)))} style={{ width: 90 }} /></label>
        </div>
        <div className="card tbl devtbl" style={{ maxHeight: 'none' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th>รายการ</th><th className="num">จำนวน</th><th className="num">ราคา/หน่วย ต่ำ–สูง (฿)</th><th className="num">รวมต่ำ (฿)</th><th className="num">รวมสูง (฿)</th></tr></thead>
            <tbody>
              {PHASES.filter((p) => on[p.id]).map((p) => (
                <Fragment key={p.id}>
                  <tr style={{ background: 'rgba(167,139,250,.08)' }}><td colSpan={5} style={{ fontWeight: 700 }}>{p.name}</td></tr>
                  {ITEMS.filter((i) => i.phase === p.id).map((i, k) => (
                    <tr key={p.id + k}><td style={{ whiteSpace: 'normal', minWidth: 260 }}>{i.name}{i.note && <div className="lbl">{i.note}</div>}</td><td className="num">{i.qty}</td><td className="num">{baht(i.lo)} – {baht(i.hi)}</td><td className="num">{baht(i.qty * i.lo)}</td><td className="num">{baht(i.qty * i.hi)}</td></tr>
                  ))}
                </Fragment>
              ))}
              <tr><td>รวมอุปกรณ์</td><td /><td /><td className="num"><b>{baht(calc.eqLo)}</b></td><td className="num"><b>{baht(calc.eqHi)}</b></td></tr>
              <tr><td>ค่าติดตั้ง/Commissioning ({labor}%)</td><td /><td /><td className="num">{baht(calc.lLo)}</td><td className="num">{baht(calc.lHi)}</td></tr>
              <tr><td>สำรองความเสี่ยง ({cont}%)</td><td /><td /><td className="num">{baht(calc.cLo)}</td><td className="num">{baht(calc.cHi)}</td></tr>
              <tr style={{ fontWeight: 700, fontSize: 15 }}><td>รวมงบลงทุนโดยประมาณ</td><td /><td /><td className="num" style={{ color: 'var(--ok)' }}>฿{baht(calc.totLo)}</td><td className="num" style={{ color: 'var(--warn)' }}>฿{baht(calc.totHi)}</td></tr>
            </tbody>
          </table>
        </div>
        <div className="grid kpis" style={{ marginTop: 12 }}>
          <div className="card"><div className="lbl">งบลงทุนรวม (ช่วงประมาณ)</div><div className="big">{mb(calc.totLo)} – {mb(calc.totHi)}</div><div className="lbl">ตามเฟสที่เลือก</div></div>
          <div className="card"><div className="lbl">ค่าใช้จ่ายต่อปี (ประมาณ)</div>
            <div className="lbl" style={{ lineHeight: 1.7 }}>ไฟฟ้า Server 24/7 (สมมติ 0.15 kW): 0.15×8,760×{EL} = <b>฿{baht(srvYr)}</b><br />ไฟฟ้า AI server (สมมติ 0.4 kW เฉลี่ย): 0.4×8,760×{EL} = <b>฿{baht(aiYr)}</b><br />สอบเทียบ/บำรุงรักษา Flow meter: สมมติ 3–5% ของค่าเครื่องวัด/ปี<br />ค่า Cloud (Railway) ถ้าใช้: ตามราคาปัจจุบันของผู้ให้บริการ</div></div>
        </div>
        <div className="lbl" style={{ marginTop: 6 }}>สมมติฐานค่าไฟ ฿{EL}/kWh เป็นค่าตัวอย่างเดียวกับ config/tariffs.ts · ไม่รวม: ตัวเครื่องวิเคราะห์ CEMS, ค่าพัฒนา/ปรับแต่งซอฟต์แวร์, ค่าอบรม, VAT, งานโยธา/ปรับปรุงท่อ, อุปกรณ์ป้องกันพื้นที่เสี่ยงระเบิดพิเศษ (Ex)</div>
      </Sec>

      <Sec id="plan" title="8) ลำดับการนำไปใช้ที่แนะนำ">
        <Steps items={[
          <><b>เฟสพื้นฐาน + 1 (ไฟฟ้า/Solar)</b> — คุ้มและเสี่ยงต่ำสุด (ไม่ต้องหยุดท่อ) ติดมิเตอร์ที่ MDB → ทดสอบ Modbus → ดู Local server ใช้งานจริง 2–4 สัปดาห์</>,
          <><b>เพิ่มฐานข้อมูลจริง + ระบบล็อกอิน</b> ก่อนขยาย เพื่อให้รายวัน/เดือน/ปี และค่าใช้จ่าย/คาร์บอนเป็นข้อมูลจริง</>,
          <><b>เฟส 2 (น้ำ)</b> → <b>เฟส 3 (ไอน้ำ/น้ำมัน/ลมอัด/CEMS)</b> วางแผนติดตั้งในช่วงหยุดเดินเครื่อง/Shutdown พร้อม LOTO</>,
          <>ตรวจเทียบค่าที่ระบบอ่านกับหน้าจอมิเตอร์/บิลจริง (เช่น kWh กับมิเตอร์การไฟฟ้า) แล้วจึงเชื่อถือตัวเลขค่าใช้จ่าย/คาร์บอน</>,
          <>เปิด Local AI (ถ้าต้องการ) หลังมีข้อมูลจริงสะสมพอ</>,
        ]} />
      </Sec>
    </div>
  );
}
