// ส่งรายงานผู้บริหารประจำเดือนอัตโนมัติ (LINE/Telegram/Email/Push) — ตั้งวันที่/เวลาได้ ส่งครั้งเดียวต่อเดือน (เวลาไทย)
import { load, save } from '@/lib/persist';
import { monthlyReport, reportText } from '@/lib/report';
import { sendAll } from './send';
import { sendPush, subCount } from '@/lib/push';

export interface ReportSchedule { enabled: boolean; day: number; hour: number; lastSent: string | null }
const FILE = 'report_schedule.json';
export const getSchedule = () => load<ReportSchedule>(FILE, () => ({ enabled: false, day: 1, hour: 8, lastSent: null }));
export function setSchedule(i: Partial<ReportSchedule>): ReportSchedule {
  const c = getSchedule(); const n: ReportSchedule = { enabled: i.enabled ?? c.enabled, day: Math.min(28, Math.max(1, Math.round(Number(i.day ?? c.day)))), hour: Math.min(23, Math.max(0, Math.round(Number(i.hour ?? c.hour)))), lastSent: c.lastSent };
  save(FILE, n); return n;
}
export async function sendReportNow(month?: string) {
  const r = monthlyReport(month); const text = reportText(r);
  const res = await sendAll(`รายงานพลังงานประจำเดือน ${r.period.fullName}`, text);
  const push = subCount() > 0 ? await sendPush(`รายงานพลังงาน ${r.period.fullName}`, r.headline, `/report?month=${r.period.key}`) : null;
  return { month: r.period.key, results: res, push };
}
export async function checkSchedule(now = Date.now()) {
  const s = getSchedule(); if (!s.enabled) return;
  const t = new Date(now + 7 * 3600_000); const key = `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`;
  if (s.lastSent === key || t.getUTCDate() < s.day || (t.getUTCDate() === s.day && t.getUTCHours() < s.hour)) return;
  save(FILE, { ...s, lastSent: key }); // บันทึกก่อนส่ง กันส่งซ้ำ
  await sendReportNow().catch(() => undefined);
}
