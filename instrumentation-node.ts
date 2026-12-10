// ส่วนของ instrumentation ที่ใช้ได้เฉพาะ Node.js runtime
import { getSnapshot } from '@/lib/source';
import { startSchedule } from '@/lib/schedule';
export function startBackground() { void getSnapshot().catch(() => undefined); startSchedule(); }
