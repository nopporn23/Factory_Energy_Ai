// รายการอุปกรณ์ที่แนะนำ (รองรับ Modbus) — ข้อมูลรวบรวมจากเว็บผู้ผลิต/ผู้จำหน่ายเมื่อ 24 ธ.ค. 2026
// ⚠ ราคาเป็นราคา "อ้างอิงจากผู้ขายต่างประเทศ" ไม่ใช่ใบเสนอราคาในไทย — ใช้ประมาณงบเบื้องต้นเท่านั้น ต้องขอ quotation จริงก่อนจัดซื้อ
// ⚠ ระดับการยืนยัน Modbus: 'web' = พบในเอกสาร/หน้าสินค้า · 'ask' = ไม่พบหลักฐาน ต้องถามผู้ผลิต (ห้ามถือว่ามี)
export type Cat = 'power' | 'water' | 'steam' | 'air' | 'gw';
export interface Ref { amt: number; cur: 'USD' | 'EUR' | 'GBP' | 'SGD' | 'NZD' | 'AUD'; where: string; note?: string; url: string }
export interface Item {
  cat: Cat; brand: string; model: string; use: string; modbus: string; level: 'web' | 'ask';
  refs: Ref[]; caution?: string; spec?: string;
}
/** อัตราแลกเปลี่ยน "สมมติ" เพื่อประมาณเป็นบาท (ไม่ใช่อัตราจริง ณ วันซื้อ) — ปรับได้ */
export const FX: Record<Ref['cur'], number> = { USD: 35, EUR: 38, GBP: 44, SGD: 26, NZD: 21, AUD: 23 };
/** ตัวคูณสูงสุดสำหรับภาษีนำเข้า/ค่าขนส่ง/กำไรตัวแทน (สมมติ) — ช่วงต่ำใช้ ×1.0 */
export const UPLIFT_HI = 1.4;

export const CATS: { id: Cat; name: string; hint: string }[] = [
  { id: 'power', name: 'มิเตอร์ไฟฟ้าดิจิทัล', hint: 'วัด kW, kWh, V, A, PF, Hz — ต่อ RS-485 Modbus RTU เข้า Moxa MGate หรือ Modbus TCP ตรง' },
  { id: 'water', name: 'มิเตอร์น้ำ (Flow)', hint: 'Electromagnetic flow meter — ท่อต้องเต็มน้ำ, ของเหลวต้องนำไฟฟ้า' },
  { id: 'steam', name: 'Flow meter ไอน้ำ', hint: 'Vortex ที่ชดเชยอุณหภูมิ/ความดัน — ไม่พบ Modbus RS-485 ที่ยืนยันได้ในหลายรุ่น ให้พิจารณา 4–20 mA/Pulse + Moxa ioLogik' },
  { id: 'air', name: 'Flow meter ลมอัด', hint: 'Thermal mass flow (Nm³/min) แบบ insertion — ติดตั้งผ่าน ball valve ได้ขณะมีความดันตามผู้ผลิต' },
  { id: 'gw', name: 'Gateway / Remote I/O', hint: 'แปลง RS-485 → Modbus TCP และรับ 4–20 mA / RTD / Pulse เข้าระบบ' },
];

export const ITEMS: Item[] = [
  // ---------- ไฟฟ้า ----------
  { cat: 'power', brand: 'Eastron', model: 'SDM630 Modbus (V2/V3; รุ่น MCT สำหรับต่อ CT)', use: 'มิเตอร์ย่อยแต่ละฟีดเดอร์ (EM-02…EM-08) — คุ้มค่าเมื่อต้องติดหลายจุด',
    modbus: 'RS-485 Modbus RTU (หน้าสินค้า/ผู้ขายระบุ "Modbus")', level: 'web', spec: 'รุ่นต่อตรงสูงสุด ~100 A ตามผู้จำหน่าย; กระแสสูงกว่านั้นใช้รุ่น MCT + CT',
    refs: [{ amt: 138.34, cur: 'EUR', where: 'ยุโรป (7sun.eu) รวม VAT', url: 'https://7sun.eu/produkt/licznik-energii-eastron-sdm630-modbus-dedykowany-do-falownikow-solplanet/?delivery_market=CY' }, { amt: 133, cur: 'GBP', where: 'สหราชอาณาจักร (Loxone) ไม่รวม VAT', note: 'รุ่น V3', url: 'https://shop.loxone.com/enuk/product/200426-modbus-energy-meter-eastron-sdm630-v3' }],
    caution: 'ตรวจรุ่นย่อย (V2/V3/MID/MCT) ให้ตรงกับที่สั่ง · ติดตั้งโดยช่างไฟมีคุณวุฒิ ภายใต้ LOTO' },
  { cat: 'power', brand: 'Carlo Gavazzi', model: 'EM340 (เช่น EM340DINAV23XS1PFB)', use: 'มิเตอร์ย่อย 3 เฟสแบบ DIN-rail — ตู้ MDB/Panel',
    modbus: 'RS-485 Modbus (ตามหน้า RS Components)', level: 'web',
    refs: [{ amt: 194.88, cur: 'GBP', where: 'สหราชอาณาจักร (RS) ไม่รวม VAT', url: 'https://uk.rs-online.com/web/p/energy-meters/2238057' }, { amt: 344.87, cur: 'SGD', where: 'สิงคโปร์ (RS) ไม่รวม GST', url: 'https://sg.rs-online.com/web/p/energy-meters/2238057' }],
    caution: 'บางรายการใช้ชื่อ EM340 แต่เป็นรุ่น 1 เฟส — ตรวจรหัสรุ่นก่อนสั่ง' },
  { cat: 'power', brand: 'Schneider Electric', model: 'PowerLogic PM5560 (METSEPM5560)', use: 'Main Incomer (EM-01) — ต้องการความแม่นยำสูง/คุณภาพไฟฟ้า',
    modbus: 'Modbus RTU/ASCII (RS-485) + Modbus TCP (Ethernet); มี BACnet/IP, DNP3', level: 'web', spec: 'Class 0.2S (IEC 62053-22), วัด harmonic ถึงลำดับที่ 63',
    refs: [{ amt: 3108.13, cur: 'USD', where: 'สหรัฐฯ (Standard Electric Supply)', url: 'https://www.standardelectricsupply.com/Square-D-METSEPM5560-Powerlogic-Power-Meter' }, { amt: 3574.35, cur: 'USD', where: 'List price ใน datasheet (Elica)', url: 'https://elicaelectric.com/datasheet/METSEPM5560.pdf' }],
    caution: 'ราคาต่างจากผู้ขายอื่นมาก (บางเว็บต่ำผิดปกติ) — ยืนยันกับตัวแทนในไทย' },
  { cat: 'power', brand: 'Siemens', model: 'SENTRON PAC2200 (7KM2200) — รุ่น Modbus RTU / Modbus TCP', use: 'มิเตอร์ย่อย/Main สำหรับโรงงานที่ใช้ Siemens เป็นมาตรฐาน',
    modbus: 'มีรุ่น Modbus RTU และ Modbus TCP (สถานะ Active ใน Siemens Mall)', level: 'web',
    refs: [], caution: 'หน้า Siemens Mall ไม่แสดงราคาสาธารณะ → ขอใบเสนอราคา · PAC3200 รุ่น 7KM2112/7KM2111 แจ้งว่าไม่มีจำหน่ายแล้ว (รุ่นทดแทนเป็น Modbus TCP) — ตรวจรหัสสั่งซื้อ' },
  // ---------- น้ำ ----------
  { cat: 'water', brand: 'KROHNE', model: 'WATERFLUX 3070', use: 'มิเตอร์หลักประปา/น้ำใช้ (WM-01…WM-06) — น้ำสะอาด/น้ำดิบ',
    modbus: 'RS-485 Modbus RTU เป็นตัวเลือก (ส่ง counter, flow, สถานะ/alarm)', level: 'web', refs: [],
    caution: 'ไม่พบราคาสาธารณะ → ขอ quotation · register map/baud/parity ดูจากคู่มือรุ่นนั้น (ห้ามเดา)' },
  { cat: 'water', brand: 'Siemens', model: 'SITRANS FM MAG 6000 + โมดูล Modbus RTU (FDK:085U0234)', use: 'มิเตอร์น้ำ/ของเหลวนำไฟฟ้า',
    modbus: 'Modbus RTU RS-485 ผ่านโมดูลเสริม (รุ่นมาตรฐาน ไม่ใช่รุ่น Ex)', level: 'web', refs: [],
    caution: 'MAG 6000 I รุ่น Ex ใช้โมดูล Modbus ไม่ได้ตามผลค้นหา — ตรวจรหัสสั่งซื้อ · ไม่พบราคาสาธารณะ' },
  { cat: 'water', brand: 'Endress+Hauser', model: 'Proline Promag W 300 / W 400 (น้ำ) · P 300 (กระบวนการ/เคมี)', use: 'น้ำกระบวนการผลิต (WM-02) หรือของเหลวในกระบวนการ',
    modbus: 'Modbus RS485 (เป็นตัวเลือกสื่อสารของรุ่น 300/400)', level: 'web', spec: 'W 10 / P 10: ผลค้นหายังไม่ยืนยัน Modbus — ตรวจ datasheet',
    refs: [{ amt: 6104.07, cur: 'USD', where: 'สหรัฐฯ (Instrumart) W 300 เริ่มต้น', url: 'https://www.instrumart.com/products/46825/eh-proline-promag-w-300-electromagnetic-flow-meter' }, { amt: 11135.43, cur: 'USD', where: 'สหรัฐฯ (Instrumart) P 300 ช่วงบนของที่พบ', url: 'https://www.instrumart.com/configuration/45570' }],
    caution: 'ถ้าวัดโซเดียม/โพแทสเซียมซิลิเกต (ด่าง/ข้น/ตกผลึก) ต้องเลือก liner และ electrode ให้เข้ากับของเหลว — ปรึกษาผู้ผลิต' },
  // ---------- ไอน้ำ ----------
  { cat: 'steam', brand: 'Endress+Hauser', model: 'Proline Prowirl F 200', use: 'ไอน้ำ Header (SM-01) — วัดไอน้ำ พร้อมชดเชยความดัน/อุณหภูมิในตัว',
    modbus: 'Modbus TCP (พบในคู่มือ BA02398D) — ผลค้นหาไม่ยืนยัน RS-485', level: 'web', refs: [],
    caution: 'ไม่พบราคาสาธารณะ → ขอ quotation · ต้องการ RS-485 ให้ถามผู้ผลิตโดยระบุ order code' },
  { cat: 'steam', brand: 'ABB', model: 'VortexMaster FSV430', use: 'ไอน้ำ/ก๊าซ/ของเหลว',
    modbus: 'มี Modbus RTU ในรายการโปรโตคอลของรุ่น (ตามหน้าผู้ผลิตที่พบ)', level: 'web', refs: [], caution: 'ไม่พบราคาสาธารณะ · ตรวจ order code ของตัวเลือกสื่อสารก่อนสั่ง' },
  { cat: 'steam', brand: 'Siemens / Endress+Hauser / KROHNE (รุ่น vortex อื่น)', model: 'SITRANS FX330 · Prowirl 73 · OPTISWIRL (4070 เลิกผลิต→4200)', use: 'ไอน้ำย่อย (SM-02…SM-06)',
    modbus: 'ผลค้นหาไม่พบหลักฐาน Modbus RS-485 → ใช้สัญญาณ 4–20 mA / Pulse เข้า Moxa ioLogik E1240 แล้วเป็น Modbus TCP', level: 'ask', refs: [],
    caution: 'ถามผู้ผลิตว่ามีรุ่นที่มี Modbus หรือไม่ · งานท่อไอน้ำต้อง LOTO + ระบายความดัน/ความร้อนก่อนทุกครั้ง' },
  // ---------- ลมอัด ----------
  { cat: 'air', brand: 'CS Instruments', model: 'VA 500 (Part no. 0695 5001)', use: 'ลมอัด Main Header (AM-01) และย่อย (AM-02…AM-06)',
    modbus: 'RS-485 Modbus-RTU เป็นมาตรฐาน + 4–20 mA; มีวัดอุณหภูมิในตัว', level: 'web', spec: 'ใช้กับท่อ 1/2"–12" (DN300); ติดตั้งผ่าน ball valve 1/2" ได้ขณะมีความดันตามผู้ผลิต',
    refs: [{ amt: 2334.78, cur: 'EUR', where: 'เยอรมนี (Filcom) ไม่รวมภาษี/ขนส่ง', url: 'https://www.filcom-technik.de/en/shop/0695-5001-cs-instruments-va-500-verbrauchssensor-mit-rs-485-modbus-rtu-schnittstelle-111412' }, { amt: 2376.43, cur: 'EUR', where: 'เยอรมนี (Filcom) อีกหน้า', url: 'https://www.filcom-technik.de/en/shop/0695-5001-cs-instruments-va-500-consumption-sensor-with-rs-485-modbus-rtu-interface-with-analog-output-4-20ma-111412' }],
    caution: 'ปลดแรงดัน/ทำ LOTO ก่อนถอด-ติดเซนเซอร์ · ตรวจ register map กับคู่มือก่อนเชื่อมต่อ' },
  { cat: 'air', brand: 'Endress+Hauser', model: 'Proline t-mass 65F / 65I (ตรวจสถานะ "Successor" ของ 65I)', use: 'ลมอัด/แก๊ส',
    modbus: 'Modbus RS485 เป็นตัวเลือกสื่อสาร (คู่มือ BA00115D)', level: 'web', refs: [],
    caution: 'ไม่พบราคาสาธารณะ · ลมอัดที่มีน้ำมัน/ความชื้นปนต้องปรึกษาผู้ผลิต · ต้อง sizing ด้วย Applicator' },
  // ---------- Gateway ----------
  { cat: 'gw', brand: 'Moxa', model: 'MGate MB3170 / MB3170I (1 พอร์ต, Modbus RTU/ASCII ↔ TCP)', use: 'แปลง RS-485 ของมิเตอร์เป็น Modbus TCP (1 ตัวต่อ 1 สาย RS-485)',
    modbus: 'Modbus Gateway RTU/ASCII ↔ TCP', level: 'web', spec: 'MB3170I = มี isolation (ตามรหัสรุ่นที่ผู้ขายระบุ)',
    refs: [{ amt: 428.82, cur: 'GBP', where: 'สหราชอาณาจักร (RS) MB3170I ไม่รวม VAT', url: 'https://uk.rs-online.com/web/p/iot-gateways/2552499' }, { amt: 542.5, cur: 'NZD', where: 'นิวซีแลนด์ (PB Tech) MB3170 ไม่รวม GST', url: 'https://www.pbtech.co.nz/product/IPCMXAMB31701/MOXA-Protocol-Gateway-MGate-MB3170-1-port-advanced' }],
    caution: 'ตรวจจำนวน TCP connection สูงสุดและจำนวนสลาฟต่อสายตามคู่มือรุ่น' },
  { cat: 'gw', brand: 'Moxa', model: 'ioLogik E1240 (8 AI: 4–20 mA / 0–10 V, Modbus TCP Server)', use: 'รับ 4–20 mA ของ transmitter/flow meter ไอน้ำ-น้ำ-ลม แล้วส่งเป็น Modbus TCP',
    modbus: 'Modbus TCP Server (Slave), 2-port Ethernet switch', level: 'web', spec: 'รุ่น E1240-T ใช้ในอุณหภูมิ −40…75 °C (ราคาสูงกว่า)',
    refs: [{ amt: 482.99, cur: 'USD', where: 'สหรัฐฯ (Zoro)', url: 'https://zoro.com/moxa-remote-ethernet-io-8ai-2port-switch-iologik-e1240/i/G4576594' }, { amt: 768.72, cur: 'NZD', where: 'นิวซีแลนด์ (PB Tech) ไม่รวม GST', url: 'https://www.pbtech.co.nz/product/IPCMXAIOE1200003/MOXA-Universal-Controller-ioLogik-E1240-Universal' }],
    caution: 'อัตราสุ่มรวม ~12 samples/s หารตามจำนวนช่องที่เปิด — พอสำหรับงานพลังงาน ไม่เหมาะงานความถี่สูง' },
];

/** ช่วงประมาณการเป็นบาท = [min(ref×FX), max(ref×FX)×UPLIFT_HI]  (การประมาณ — ไม่ใช่ราคาเสนอขายในไทย) */
export function estThb(it: Item): [number, number] | null {
  if (!it.refs.length) return null;
  const v = it.refs.map((r) => r.amt * FX[r.cur]);
  return [Math.round(Math.min(...v) / 100) * 100, Math.round((Math.max(...v) * UPLIFT_HI) / 100) * 100];
}
