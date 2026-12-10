// รันตอนเซิร์ฟเวอร์เริ่มทำงาน: เริ่มรวบรวมข้อมูล (เพื่อให้แจ้งเตือนทำงานแม้ไม่มีคนเปิดหน้าเว็บ) และตัวตั้งเวลารายงาน
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') { const m = await import('./instrumentation-node'); m.startBackground(); }
}
