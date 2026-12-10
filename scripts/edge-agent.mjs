#!/usr/bin/env node
// Edge agent: รันในโรงงาน (บนเครื่อง Local server) อ่านค่าจากเว็บ Local (ที่ DATA_SOURCE=modbus) แล้วส่งขึ้น Cloud (Railway) ผ่าน HTTPS
// การเชื่อมต่อเป็นแบบ "ออกไปข้างนอก" เท่านั้น — ไม่ต้องเปิดพอร์ตเข้าโรงงาน และห้ามเปิดพอร์ต Modbus 502 ออกอินเทอร์เน็ต
//
// ใช้งาน:  CLOUD_URL=https://<app>.up.railway.app INGEST_KEY=<กุญแจเดียวกับบน Railway> node scripts/edge-agent.mjs
// ตัวเลือก: LOCAL_URL (ค่าเริ่มต้น http://localhost:3000/api/snapshot)  INTERVAL_MS (ค่าเริ่มต้น 5000)
const LOCAL = process.env.LOCAL_URL ?? 'http://localhost:3000/api/snapshot';
const CLOUD = (process.env.CLOUD_URL ?? '').replace(/\/$/, '');
const KEY = process.env.INGEST_KEY ?? '';
const EVERY = Math.max(1000, Number(process.env.INTERVAL_MS ?? 5000));
if (!CLOUD || !KEY) { console.error('ต้องตั้ง CLOUD_URL และ INGEST_KEY'); process.exit(1); }
if (!/^https:\/\//.test(CLOUD) && !/localhost|127\.0\.0\.1/.test(CLOUD)) { console.error('CLOUD_URL ต้องเป็น https:// (เพื่อไม่ให้กุญแจและข้อมูลวิ่งแบบไม่เข้ารหัส)'); process.exit(1); }

let fails = 0, warned = false;
async function once() {
  const t = AbortSignal.timeout(8000);
  const snap = await (await fetch(LOCAL, { signal: t })).json();
  if (snap.source === 'mock' && !warned) { warned = true; console.warn('⚠ เว็บ Local ยังเป็นโหมด mock (DATA_SOURCE=modbus ?)'); }
  const readings = snap.meters.map((m) => ({ id: m.id, online: m.online, v: m.v }));
  const r = await fetch(`${CLOUD}/api/ingest`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-ingest-key': KEY }, body: JSON.stringify({ readings }), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`cloud ตอบ HTTP ${r.status}`);
}
async function loop() {
  try { await once(); if (fails) console.log(new Date().toISOString(), 'กลับมาส่งได้แล้ว'); fails = 0; }
  catch (e) { fails++; if (fails === 1 || fails % 12 === 0) console.error(new Date().toISOString(), 'ส่งไม่สำเร็จ:', e.message); }
  setTimeout(loop, Math.min(EVERY * (fails ? Math.min(6, fails) : 1), 30_000));
}
console.log(`edge-agent: ${LOCAL} → ${CLOUD}/api/ingest ทุก ${EVERY} ms`); loop();
