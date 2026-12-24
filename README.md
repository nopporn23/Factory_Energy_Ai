# Factory Energy — ระบบบริหารจัดการพลังงานโรงงาน

Next.js 15 (App Router) + React Three Fiber · ไฟฟ้า / Solar / น้ำ / ไอน้ำ+Boiler / ลมอัด · อ่านมิเตอร์ผ่าน Modbus TCP

## รันในเครื่อง
```bash
npm install
npm run dev        # http://localhost:3000  (DATA_SOURCE=mock เป็นค่าเริ่มต้น)
```

## โครงสร้าง
| ส่วน | ไฟล์ |
|---|---|
| รายการมิเตอร์ + Modbus register map | `config/devices.ts` |
| Modbus TCP client (FC03/FC04, f32/u16/i16/u32) | `lib/modbus/client.ts` |
| ตัวจำลองข้อมูล (mockup) | `lib/mock.ts` |
| Poller + SSE hub, สลับ mock/modbus | `lib/source.ts`, `app/api/stream` |
| KPI + Alert rules | `lib/kpi.ts` |
| Dashboard 3D | `components/Scene.tsx`, `components/Dashboard.tsx` |
| หน้ารายละเอียดแต่ละระบบ | `app/u/[id]`, `components/UtilityDetail.tsx` |

API: `GET /api/snapshot` (JSON), `GET /api/stream` (SSE ทุก 1–2 วินาที), `GET /api/health`

## ขึ้น Railway
1. Push repo → Railway → New Project → Deploy from GitHub (ใช้ `railway.json` ที่มีให้)
2. ตั้ง Variable `DATA_SOURCE=mock` (ตอนนี้ใช้ข้อมูลจำลอง)
3. Generate Domain ที่ Settings → Networking

### ⚠ ข้อควรระวังเมื่อต่อ Modbus จริง
- Railway อยู่บน Cloud — **เข้าถึง IP วงใน (192.168.x.x) ของโรงงานไม่ได้โดยตรง**
- ห้ามเปิด Port 502 ของมิเตอร์/PLC สู่ Internet (Modbus ไม่มี authentication/encryption — เสี่ยงต่อการควบคุมอุปกรณ์/ระบบความปลอดภัย)
- ทางเลือกที่แนะนำ: (ก) ติดตั้ง Edge gateway ในโรงงาน poll Modbus แล้ว push ข้อมูลออกไป Cloud (outbound เท่านั้น) หรือ (ข) VPN/Tailscale ระหว่าง Railway กับเครือข่ายโรงงาน
- ควรแยกเครือข่าย OT/IT และขอความเห็นจากฝ่าย IT Security ก่อนเชื่อมต่อ

## เปลี่ยนเป็นมิเตอร์จริง
1. แก้ `config/devices.ts`: host, unit ID, register address, type (`f32` ฯลฯ), `wordSwap`, `scale` ให้ตรง datasheet แต่ละรุ่น (ค่าที่ใส่ไว้เป็น placeholder)
2. ตั้ง `DATA_SOURCE=modbus`
3. ทดสอบ driver ได้ด้วย `npm run mock:modbus` (เซิร์ฟเวอร์ Modbus จำลองที่ port 5020) — driver ผ่านการทดสอบกับตัวจำลองนี้เท่านั้น ยังไม่เคยทดสอบกับมิเตอร์จริง

## สมมติฐาน (ประมาณการ — ควรตรวจสอบ)
- Solar ต่อฝั่งโหลด (behind-the-meter): โหลดรวม = Main incomer + Solar
- Boiler efficiency = (ไอน้ำ kg/h × Δh) ÷ (น้ำมัน L/h × ค่าความร้อน). ค่าเริ่มต้น Δh = 2,443 kJ/kg (ไอน้ำอิ่มตัว ~10 bar abs, น้ำป้อน ~80°C), ค่าความร้อนน้ำมัน 38,000 kJ/L — ปรับด้วย env ให้ตรงชนิดน้ำมันและสภาพจริง
- เกณฑ์ Alert (ความดันไอน้ำ/ลม, ระดับถัง, PF) ใน `lib/kpi.ts` เป็นค่าตัวอย่าง

## CEMS ปล่อง Boiler + อุณหภูมิ
- มิเตอร์ `CE-01` (O₂, CO, NOx, SO₂, Dust, อุณหภูมิก๊าซปล่อง), `BW-01.temp` (น้ำเข้า Boiler), `FO-01.temp` (น้ำมันเตา) — ดู `config/devices.ts`
- เกณฑ์แจ้งเตือน NOx/SO₂/Dust อยู่ใน `lib/limits.ts` เป็น **ค่าตัวอย่างเท่านั้น** ต้องแทนด้วยเกณฑ์ตามใบอนุญาต/กฎหมายของโรงงาน (รวมถึงการปรับแก้ที่ O₂ อ้างอิง — ตอนนี้แสดงค่าที่วัดได้ ยังไม่ได้ correct O₂)
- ลิงก์มุมกล้อง 3D: `/?cam=x,y,z,tx,ty,tz` เช่น `/?cam=27,9,4,10,4.5,-5` (ซูมที่ Boiler)

## หน้าไฟฟ้า: ตู้ MDB 3D + มิเตอร์ย่อย
- `/u/electric` แสดงตู้ MDB 3D (Main Incomer + มิเตอร์ย่อย 7 จุด) จอ LCD แสดง kW ปัจจุบัน และ kWh สะสม แตะตู้เพื่อเลือก
- การ์ดมิเตอร์แต่ละจุดมีเลขมิเตอร์สะสมแบบหน้าปัด (7 หลัก + ทศนิยม) พร้อม V / A / PF / Hz และสัดส่วนการใช้
- มีการเทียบ "โหลดรวม (Main + Solar)" กับ "ผลรวมมิเตอร์ย่อย" เพื่อดูส่วนต่าง (โหลดที่ไม่มีมิเตอร์/การสูญเสีย)
- ชื่อพื้นที่/เครื่องจักร (EM-02…EM-08) เป็นตัวอย่าง แก้ใน `config/devices.ts` ให้ตรงกับมิเตอร์ย่อยจริง

## หน้าน้ำ / ไอน้ำ / ลมอัด: มิเตอร์หลัก → มิเตอร์ย่อย
- `/u/water`, `/u/steam`, `/u/air` ใช้โมเดล 3D เดียวกัน (`components/ManifoldScene.tsx`) ตั้งค่าที่ `lib/manifold.ts` (มิเตอร์หลัก, มิเตอร์ย่อย, สี, หน่วย, เกณฑ์เตือน)
- แต่ละจุดมีจอ LCD แสดงอัตราไหลและเลขสะสม, การ์ดเลขมิเตอร์แบบหน้าปัด และการเทียบ "มิเตอร์หลัก vs ผลรวมมิเตอร์ย่อย" (ส่วนต่าง = รั่ว/สูญเสีย/จุดที่ไม่มีมิเตอร์)
- เกณฑ์เตือนส่วนต่าง: น้ำ 10%, ไอน้ำ 10%, ลม 15% — **ค่าตัวอย่าง** ปรับใน `lib/manifold.ts`
- ชื่อแผนก/พื้นที่ของมิเตอร์ย่อยเป็นตัวอย่าง แก้ใน `config/devices.ts`

## สรุปจาก AI (`/insights`)
- การ์ด "สรุปจาก AI" บน Dashboard → คลิกเข้า `/insights/[หมวด]` ดูรายวัน (30 วัน) / รายเดือน (12 เดือน) / รายปี (3 ปี) พร้อมคำอธิบายและตาราง
- การวิเคราะห์เป็น **rule-based/สถิติ** (เทียบค่าเฉลี่ย 7 วัน, z-score, MTD/YTD) — ผลเป็น "ข้อสังเกต/ข้อเสนอแนะ" ไม่ใช่การยืนยันสาเหตุ
- ข้อมูลย้อนหลังตอนนี้เป็น **mock** (`lib/history.ts`) — ใช้งานจริงต้องเก็บค่ามิเตอร์ลงฐานข้อมูล (เช่น Railway Postgres)
- ตัวเลือก: ตั้ง `ANTHROPIC_API_KEY` (และ `AI_MODEL`) เพื่อให้ Claude เรียบเรียงสรุป (ยังไม่ได้ทดสอบ; ส่งเฉพาะตัวเลขสรุป) — ไม่ตั้งก็ใช้ rule-based
- เกณฑ์ต่าง ๆ เป็นค่าตัวอย่าง ต้องปรับให้ตรงโรงงาน

## สถานะอุปกรณ์ Modbus (`/devices`)
- ตารางสถานะ Online/Offline, latency, % อ่านสำเร็จ, เวลาที่ตอบล่าสุด, สาเหตุที่ติดต่อไม่ได้ (Timeout / ปฏิเสธการเชื่อมต่อ / เครือข่าย / Modbus exception) · API: `/api/devices`
- โหมด mock แสดงค่าจำลอง (มีป้ายเตือน) · โหมด `DATA_SOURCE=modbus` แสดงค่าจริงจากการ poll
- IP ของอุปกรณ์ถูกซ่อนโดยปริยาย (หน้านี้เปิดสาธารณะ) — ตั้ง `SHOW_DEVICE_IP=true` เฉพาะเมื่อมีระบบล็อกอินแล้ว

## ค่าใช้จ่ายพลังงาน (฿) (`/cost`)
- ค่าไฟ (พลังงาน + Demand), ค่าน้ำประปา, ค่าน้ำมันเตา (ไอน้ำคิดผ่านน้ำมันเตา; ลมอัดรวมอยู่ในค่าไฟ) — รายเดือน 12 เดือน, เทียบเดือนก่อน/ปีก่อน, YTD, คาดการณ์สิ้นเดือน, แนวโน้ม (ถดถอยเชิงเส้น), ประหยัดจาก Solar
- อัตราใน `config/tariffs.ts` เป็น **ค่าตัวอย่าง** → ตั้งค่าจริงด้วย env: `RATE_ELEC` (฿/kWh), `RATE_DEMAND` (฿/kW-เดือน), `RATE_WATER` (฿/m³), `RATE_FUEL` (฿/L)
- ยังไม่แยก TOU/Ft/VAT/ค่าปรับ PF · ปริมาณย้อนหลังยังเป็นข้อมูลจำลอง · API: `/api/cost`

## โหมดจอ TV (`/tv`)
เต็มจอ หมุนอัตโนมัติ 6 หน้า (3D, ไฟฟ้า/Solar, ไอน้ำ/Boiler/CEMS, น้ำ/ลม, ค่าใช้จ่าย/คาร์บอน, แจ้งเตือน/อุปกรณ์) · `?interval=20` ปรับเวลาต่อหน้า (5–120 วินาที) · ปุ่ม ←/→ เปลี่ยนหน้า, Space หยุด, F เต็มจอ

## Carbon Footprint (`/carbon`)
Scope 1 (น้ำมันเตา Boiler) + Scope 2 (ไฟฟ้า Grid) = กิจกรรม × Emission Factor ÷ 1,000 (tCO₂e) · ค่า EF ใน `config/emission.ts` เป็น **ตัวอย่าง** ต้องแทนด้วยค่าจากแหล่งทางการ (`EF_GRID`, `EF_FUEL`) · ยังไม่รวมเตาหลอม/ยานพาหนะ/สารทำความเย็น

## แจ้งเตือน LINE / Telegram / Email (`/settings/notify`)
- ส่งเมื่อมี Alert ใหม่, ครบ cooldown (ไม่แจ้งซ้ำ), และเมื่อกลับสู่ปกติ — ตั้งระดับขั้นต่ำ/ช่องทาง/ผู้รับในหน้าเว็บ
- **Token เก็บใน env เท่านั้น**: LINE (Messaging API), Telegram (Bot API), SMTP — ดู `.env.example`
- ตั้ง `ADMIN_TOKEN` ก่อนใช้ (ไม่ตั้ง = หน้า/ API ตั้งค่าและ Chat ถูกปิด) · ค่าที่ตั้งในหน้าเว็บเก็บที่ `DATA_DIR` — บน Railway ต้องผูก Volume ไม่งั้นหายเมื่อ redeploy

## Chat AI (`/chat`)
ถามสถานะ/ขอคำแนะนำจากข้อมูลในระบบ (Real-time, สรุปรายหมวด, ค่าใช้จ่าย, คาร์บอน, อุปกรณ์) · ต้องมี `ADMIN_TOKEN` · ใช้ Claude เมื่อตั้ง `ANTHROPIC_API_KEY` (ส่งเฉพาะตัวเลขสรุป) ไม่ตั้งจะตอบเป็นสรุปจากกฎ · จำกัด 10 คำถาม/นาที/IP

## สรุประบบ (`/system`)
หน้าสรุปสำหรับทีมวิศวกรรม/IT: สถาปัตยกรรม, อุปกรณ์และ Sensor ต่อหมวด, การต่อสาย RS-485/4–20 mA/Pulse, การตั้งค่า Moxa (MGate/ioLogik) และการอ่าน Modbus, การติดตั้งบน Local server, Local AI, ประเมินงบ (เลือกเฟส/ปรับ % ได้) — รุ่นอุปกรณ์เป็นตัวอย่างต้องตรวจ datasheet, **ราคาเป็นการประมาณ** ไม่ใช่ใบเสนอราคา

## Local LLM
ตั้ง `LLM_BASE_URL` + `LLM_MODEL` (OpenAI-compatible: Ollama / llama.cpp server / vLLM / LM Studio) เพื่อให้สรุป AI และ "ถาม AI" ใช้โมเดลในโรงงาน (ข้อมูลไม่ออกนอก) · ถ้าตั้งทั้ง Local และ `ANTHROPIC_API_KEY` จะใช้ Local ก่อน ล้มเหลวจึงสำรองไป Claude · ทดสอบกับ fake server แล้ว แต่ยังไม่ได้ทดสอบกับ Ollama จริง

### หน้า /system — หัวข้อ 9 เช็กลิสต์เตรียมโครงการ
เช็กลิสต์ A–H (ติดตั้งระบบ + ขอทุน บพค. AI for Manufacturing 2569) ติ๊กได้ เก็บใน localStorage ของเบราว์เซอร์ พร้อมนับถอยหลังวันยื่น 30 ธ.ค. 2569 16.30 น. เป็นแนวทางเท่านั้น ให้ตรวจกับประกาศฉบับจริงและ NRIIS

## ฟีเจอร์เพิ่มเติม (รอบล่าสุด)

| หน้า | ทำอะไร |
|---|---|
| `/data` | อัปโหลด **CSV/Excel (.xlsx)**: ค่ารายวันจากมิเตอร์, ยอดผลิต, บิลรายเดือน, รายการอุปกรณ์ · มีเทมเพลตให้โหลด · เทียบบิลกับมิเตอร์ (Reconciliation) · ตั้ง Baseline/วัน Go-live/เงินลงทุน |
| `/sec` | SEC = kWh/ตัน, L/ตัน, ไอน้ำ/ตัน, ฿/ตัน รายเดือน |
| `/results` | ผลลัพธ์เทียบ Baseline: ประหยัด ฿ สะสม, คาดการณ์ต่อปี, ระยะคืนทุน |
| `/ml` | พยากรณ์ 7 วัน (OLS แนวโน้ม + วันในสัปดาห์) พร้อม Backtest MAPE เทียบวิธีง่าย · ตรวจความผิดปกติ (Modified z-score/MAD) |
| `/maintenance` | รอบ PM ตามชั่วโมงเดินเครื่อง, ปุ่ม "ทำ PM แล้ว", ข้อเสนอแนะจาก ML (Boiler/ลมอัด) |
| `/report` | รายงานผู้บริหารประจำเดือน (พิมพ์/PDF) + ส่งอัตโนมัติรายเดือนทาง LINE/Telegram/Email/Push |
| `/login`, `/admin` | ผู้ใช้ 3 ระดับ (viewer/operator/admin), Audit log; เปิดบังคับล็อกอินด้วย `AUTH_REQUIRED=true` |
| ธีมสว่าง/มืด | ปุ่ม 🌙/☀️ ที่แถบเมนู (หน้า 3D และ `/tv` คงโทนมืด) |
| PWA + Push | ติดตั้งเป็นแอป, แจ้งเตือนเด้งบนมือถือ (ตั้ง VAPID ใน env แล้วเปิดที่ `/settings/notify`) |
| Edge → Cloud | `scripts/edge-agent.mjs` ในโรงงาน ส่งค่าขึ้น Railway ผ่าน `/api/ingest` (ตั้ง `DATA_SOURCE=push` + `INGEST_KEY`) |

**ข้อมูลที่อัปโหลด/ผู้ใช้/Audit/สมาชิก Push เก็บใน `DATA_DIR`** — บน Railway ต้องผูก Volume ที่ `DATA_DIR` มิฉะนั้นจะหายเมื่อ redeploy

### ลำดับตั้งค่าเมื่อใช้งานจริง
1. ตั้ง `ADMIN_TOKEN` (+ `AUTH_REQUIRED=true`) → เข้า `/login` สร้างผู้ดูแลคนแรก → เพิ่มผู้ใช้ที่ `/admin`
2. ผูก Volume ที่ `DATA_DIR`
3. อัปโหลดข้อมูลจริงที่ `/data` (ค่าไฟ/น้ำ/น้ำมันย้อนหลัง + ยอดผลิต) แล้วแก้ `RATE_*` / `EF_*` ให้เป็นค่าจริง
4. Edge→Cloud: บน Railway ตั้ง `DATA_SOURCE=push`, `INGEST_KEY`; ใน Local server รัน `CLOUD_URL=https://… INGEST_KEY=… node scripts/edge-agent.mjs`

> ⚠ โมดูล ML เป็นแบบจำลองสถิติขนาดเล็ก ไม่ใช่ deep learning; ผลลัพธ์/SEC/Baseline เป็นการประมาณ และต้องให้วิศวกรทบทวนก่อนใช้ตัดสินใจหรืออ้างอิงในข้อเสนอขอทุน

## Design v2 — Industrial Energy Command Center

- **ดีไซน์ซิสเต็ม:** `app/design.css` (โทเคนสี/ฟอนต์/คอมโพเนนต์ `.ds-*`), `app/shell.css` (sidebar + top bar) · พาเลต: BG `#060B16`, Surface `#101D30`, Cyan `#00D9FF`, Emerald `#00E5A0`, Amber `#FFB020`, Purple `#8B5CF6`, Critical `#FF4757` · สีระบบ: ไฟฟ้า=เหลือง, ไอน้ำ=ม่วง, น้ำ=ฟ้า, ลมอัด=เขียว, เชื้อเพลิง=ส้ม
- **ฟอนต์:** IBM Plex Sans Thai + Inter + Space Grotesk ผ่าน `@fontsource/*` (self-host — ใช้ได้ในเครือข่ายโรงงานที่ไม่มีอินเทอร์เน็ต)
- **โครงหน้า:** Sidebar ย่อ/ขยายได้ (เดสก์ท็อป) + Drawer (มือถือ) · Top bar: สถานะ LIVE/DEMO/STALE/OFFLINE, เวลา, เวลาอัปเดตล่าสุด, กระดิ่งแจ้งเตือน, เต็มจอ, โหมด TV, ธีม
- **ธีม:** ค่าเริ่มต้นโหมดมืด (สลับสว่างได้)
- **Command Center (/):** KPI 9 ตัว (+ฐานเทียบค่าเฉลี่ย 7 วัน, sparkline) · 3D Digital Twin: เปิด/ปิดชั้นสาธารณูปโภค, กลางวัน/กลางคืน, มุมกล้องพร้อมเลื่อนนุ่มนวล, จุดสถานะอุปกรณ์ (ทำงาน/หยุด/เตือน/Alarm) คลิกดูรายละเอียด, คุณภาพภาพปรับอัตโนมัติ (มือถือ/FPS ต่ำ), Fallback เมื่อไม่มี WebGL · โหมด TV วนมุมกล้องอัตโนมัติ
- **หน้าใหม่:** `/alarms` ศูนย์แจ้งเตือน (debounce, รับทราบ, ประวัติ, เก็บใน `DATA_DIR/alarms.json`) · `/ai` AI Intelligence (แยก "คำนวณจริง/กฎ/LLM/จำลอง" ชัดเจน) · `/analytics` กราฟวิเคราะห์ (Sankey, Heatmap, เทียบช่วงเวลา, Peak, SEC, คาร์บอน, เป้าหมาย)
- **โลโก้:** `public/brand/` (`logo.svg`, `logo-mark.svg`, `app-icon.svg`), ไอคอนแอป/แอปเปิลทัช/maskable ใน `public/icons/`, favicon `app/icon.svg`
- ฟังก์ชันหลังบ้าน/API/ฐานข้อมูล/Modbus/Auth/Railway **ไม่ถูกเปลี่ยน** (เพิ่ม API ใหม่เท่านั้น: `/api/overview`, `/api/alarms`, `/api/analytics`, `/api/ai/intel`)

## Devices & Database (จัดการเอง ไม่ต้องแก้โค้ด)
- **/devices → "เพิ่มการเชื่อมต่ออุปกรณ์"** (ผู้ดูแล): เพิ่ม/แก้ชื่อ, IP/Hostname, พอร์ต, Unit ID และรายการ register; ปุ่ม "ทดสอบ" อ่านค่า Modbus 1 register (อ่านอย่างเดียว) · เก็บใน `DATA_DIR/devices.custom.json` · อุปกรณ์ที่เพิ่มเองถูกอ่านเมื่อ `DATA_SOURCE=modbus` (หรือรับผ่าน `/api/ingest` เมื่อ `push`)
- **/settings/database**: เลือกไฟล์ในเครื่อง / PostgreSQL / TimescaleDB (เขียนข้อมูลรายชั่วโมงลง `<schema>.energy_hourly`) / MySQL, SQL Server (บันทึกค่า + ทดสอบพอร์ตเท่านั้น) · รหัสผ่านเข้ารหัส AES-256-GCM ด้วยกุญแจจาก `SESSION_SECRET`/`ADMIN_TOKEN` และไม่ส่งกลับเบราว์เซอร์ · หรือกำหนด `DATABASE_URL` ใน env (มาก่อนเสมอ)
- ⚠ ปุ่มทดสอบยิงจากเซิร์ฟเวอร์ — บน Railway เข้า IP ภายในโรงงานไม่ได้ · ห้ามเปิดพอร์ต Modbus/DB ออกอินเทอร์เน็ต
