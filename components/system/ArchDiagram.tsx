// แผนภาพการเชื่อมต่อ Sensor → Moxa → Switch → Server → การแสดงผล (SVG, ไม่มีข้อมูลสด)
const F = "'IBM Plex Sans Thai','Inter',sans-serif";
const Box = ({ x, y, w, h, c, t, s, s2 }: { x: number; y: number; w: number; h: number; c: string; t: string; s?: string; s2?: string }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={10} fill="rgba(16,29,48,.9)" stroke={c} strokeWidth={1.4} />
    <rect x={x} y={y} width={5} height={h} rx={2} fill={c} />
    <text x={x + 14} y={y + 20} fill="#e8eef8" fontSize={13} fontWeight={700} fontFamily={F}>{t}</text>
    {s && <text x={x + 14} y={y + 37} fill="#94a3b8" fontSize={10.5} fontFamily={F}>{s}</text>}
    {s2 && <text x={x + 14} y={y + 51} fill="#94a3b8" fontSize={10.5} fontFamily={F}>{s2}</text>}
  </g>
);
const Col = ({ x, w, t }: { x: number; w: number; t: string }) => (
  <text x={x + w / 2} y={22} textAnchor="middle" fill="#00d9ff" fontSize={12} fontWeight={700} letterSpacing={1} fontFamily={F}>{t}</text>
);
const Ln = ({ d, c, dash, lbl, lx, ly }: { d: string; c: string; dash?: boolean; lbl?: string; lx?: number; ly?: number }) => (
  <g>
    <path d={d} fill="none" stroke={c} strokeWidth={1.8} strokeDasharray={dash ? '5 4' : undefined} markerEnd="url(#ah)" opacity={0.9} />
    {lbl && <text x={lx} y={ly} fill={c} fontSize={9.5} textAnchor="middle" fontFamily={F}>{lbl}</text>}
  </g>
);

export default function ArchDiagram() {
  const eC = '#facc15', wC = '#00d9ff', sC = '#a78bfa', aC = '#00e5a0', fC = '#ff8a3d';
  return (
    <figure style={{ margin: '0 0 12px' }}>
      <div style={{ overflowX: 'auto', border: '1px solid var(--line)', borderRadius: 12, background: '#0a1322' }}>
        <svg viewBox="0 0 1200 560" role="img" aria-label="แผนภาพการเชื่อมต่อ Sensor ไปยัง Moxa, Switch, Local server และการแสดงผล" style={{ minWidth: 860, width: '100%', height: 'auto', display: 'block' }}>
          <defs>
            <marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#94a3b8" /></marker>
          </defs>
          <Col x={20} w={240} t="① หน้างาน · SENSOR" /><Col x={330} w={190} t="② MOXA GATEWAY" /><Col x={570} w={110} t="③ SWITCH" /><Col x={730} w={260} t="④ LOCAL SERVER" /><Col x={1040} w={150} t="⑤ การแสดงผล" />
          {/* field */}
          <Box x={20} y={40} w={240} h={62} c={eC} t="มิเตอร์ไฟฟ้า + CT" s="kW, kWh, V, A, PF" s2="Modbus RTU (RS-485)" />
          <Box x={20} y={112} w={240} h={62} c={eC} t="Inverter Solar" s="กำลังผลิต, kWh" s2="Modbus RTU / TCP" />
          <Box x={20} y={184} w={240} h={62} c={wC} t="Flow meter น้ำ / Level ถัง" s="m³/h, ระดับ %" s2="RS-485 / Pulse / 4–20 mA" />
          <Box x={20} y={256} w={240} h={62} c={sC} t="Flow meter ไอน้ำ (Vortex)" s="t/h, ความดัน" s2="RS-485 / 4–20 mA" />
          <Box x={20} y={328} w={240} h={62} c={fC} t="น้ำมันเตา + PT100" s="L/h, อุณหภูมิ" s2="Pulse / RTD" />
          <Box x={20} y={400} w={240} h={62} c={aC} t="ลมอัด + Pressure" s="Nm³/min, bar" s2="RS-485 / 4–20 mA" />
          <Box x={20} y={472} w={240} h={62} c="#ff4757" t="CEMS ปล่อง" s="O₂, CO, NOx, SO₂, Dust" s2="Modbus / 4–20 mA (อ่านอย่างเดียว)" />
          {/* moxa */}
          <Box x={330} y={70} w={190} h={96} c="#00d9ff" t="MGate (RTU → TCP)" s="แปลง RS-485 เป็น Modbus TCP" s2="1 ตัว/สาย RS-485 · พอร์ต 502" />
          <Box x={330} y={300} w={190} h={96} c="#00e5a0" t="ioLogik E1200" s="รับ 4–20 mA, RTD, Pulse" s2="ให้บริการ Modbus TCP" />
          {/* switch */}
          <Box x={570} y={190} w={110} h={150} c="#8b5cf6" t="Switch" s="Industrial" s2="VLAN ควบคุม" />
          {/* server */}
          <rect x={730} y={60} width={260} height={440} rx={14} fill="rgba(0,217,255,.05)" stroke="#00d9ff" strokeWidth={1.4} strokeDasharray="6 4" />
          <text x={745} y={82} fill="#00d9ff" fontSize={11} fontFamily={F}>Local server (ใน LAN โรงงาน, มี UPS)</text>
          <Box x={745} y={96} w={230} h={64} c="#00d9ff" t="Modbus poller" s="อ่านค่าทุก ~2 วินาที" s2="DATA_SOURCE=modbus" />
          <Box x={745} y={176} w={230} h={64} c="#facc15" t="เว็บ Next.js + API" s="SSE /api/stream, Alarm, รายงาน" s2="ADMIN_TOKEN / ล็อกอิน" />
          <Box x={745} y={256} w={230} h={64} c="#00e5a0" t="ฐานข้อมูล / DATA_DIR" s="ค่าย้อนหลัง, alarms, hourly" s2="ต้องสำรองข้อมูล" />
          <Box x={745} y={336} w={230} h={64} c="#8b5cf6" t="Local AI (Ollama)" s="สรุป/ถามตอบภาษาไทย" s2="ไม่ส่งข้อมูลออกนอกโรงงาน" />
          <Box x={745} y={416} w={230} h={64} c="#ffb020" t="แจ้งเตือน" s="Web Push, LINE, Email" s2="ส่งออก (outbound) เท่านั้น" />
          {/* display */}
          <Box x={1040} y={70} w={150} h={70} c="#00d9ff" t="PC / Laptop" s="Dashboard, /analytics" />
          <Box x={1040} y={160} w={150} h={70} c="#00e5a0" t="มือถือ / แท็บเล็ต" s="Wi-Fi โรงงาน, PWA" />
          <Box x={1040} y={250} w={150} h={70} c="#facc15" t="จอ TV 24/7" s="/tv โหมด kiosk" />
          <Box x={1040} y={340} w={150} h={70} c="#ff4757" t="Alarm Center" s="/alarms + แจ้งเตือน" />
          <Box x={1040} y={430} w={150} h={70} c="#8b5cf6" t="ผู้บริหาร" s="/report, /payback" />
          {/* links */}
          <Ln d="M260 71 H300 V118 H330" c={eC} />
          <Ln d="M260 143 H300 V118" c={eC} />
          <Ln d="M260 215 H300 V140 H330" c={wC} />
          <Ln d="M260 287 H300 V150 H330" c={sC} />
          <Ln d="M260 359 H300 V348 H330" c={fC} />
          <Ln d="M260 431 H300 V360 H330" c={aC} />
          <Ln d="M260 503 H310 V372 H330" c="#ff4757" />
          <Ln d="M520 118 H545 V250 H570" c="#00d9ff" lbl="Modbus TCP" lx={545} ly={108} />
          <Ln d="M520 348 H545 V290 H570" c="#00e5a0" />
          <Ln d="M680 265 H712 V128 H745" c="#8b5cf6" lbl="Ethernet" lx={696} ly={255} />
          <Ln d="M860 160 V176" c="#94a3b8" />
          <Ln d="M860 240 V256" c="#94a3b8" />
          <Ln d="M975 208 H1010" c="#94a3b8" dash />
          <path d="M1010 105 V465" stroke="#94a3b8" strokeWidth={1.8} strokeDasharray="5 4" fill="none" />
          <text x={1010} y={52} fill="#94a3b8" fontSize={9.5} textAnchor="middle" fontFamily={F}>HTTP(S) ใน LAN</text>
          <Ln d="M1010 105 H1040" c="#94a3b8" dash />
          <Ln d="M1010 195 H1040" c="#94a3b8" dash />
          <Ln d="M1010 285 H1040" c="#94a3b8" dash />
          <Ln d="M1010 375 H1040" c="#94a3b8" dash />
          <Ln d="M1010 465 H1040" c="#94a3b8" dash />
        </svg>
      </div>
      <figcaption style={{ fontSize: 12, color: 'var(--mut)', marginTop: 6 }}>
        เส้นทึบ = สายสัญญาณ/เครือข่ายควบคุม · เส้นประ = การแสดงผลผ่านเบราว์เซอร์ใน LAN · แผนภาพเป็น<b>ตัวอย่างสถาปัตยกรรม (ข้อเสนอแนะ)</b> จำนวนอุปกรณ์จริงขึ้นกับการสำรวจหน้างาน · ระบบอ่านค่าอย่างเดียว ไม่สั่งควบคุมอุปกรณ์
      </figcaption>
    </figure>
  );
}
