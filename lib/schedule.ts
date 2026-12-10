// ตัวตั้งเวลาฝั่งเซิร์ฟเวอร์ (เริ่มตอนบูต ผ่าน instrumentation.ts): ตรวจรายงานรายเดือนทุก 10 นาที
import { checkSchedule } from '@/lib/notify/reportSchedule';
const g = globalThis as unknown as { __sched?: NodeJS.Timeout };
export function startSchedule() {
  if (g.__sched) return;
  g.__sched = setInterval(() => { void checkSchedule().catch(() => undefined); }, 10 * 60_000); g.__sched.unref?.();
}
