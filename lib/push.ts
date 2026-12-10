// Web Push (แจ้งเตือนเด้งบนมือถือ/เบราว์เซอร์ แม้ปิดหน้าเว็บ) — ใช้ VAPID: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:… หรือ https://…)
// สร้างกุญแจ: npx web-push generate-vapid-keys   (กุญแจส่วนตัวเก็บใน env เท่านั้น)
import * as webpush from 'web-push';
import { load, save } from '@/lib/persist';

export interface Sub { endpoint: string; keys: { p256dh: string; auth: string }; created: number }
const FILE = 'push.json'; const MAX = 200;
const subject = () => process.env.VAPID_SUBJECT || process.env.PUBLIC_URL || '';
export const pushConfigured = () => !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && subject());
export const publicKey = () => (pushConfigured() ? process.env.VAPID_PUBLIC_KEY! : null);
const subs = () => load<Sub[]>(FILE, () => []);
export const subCount = () => subs().length;

export function addSub(s: unknown): string | null {
  const x = s as Partial<Sub>;
  if (!x?.endpoint || typeof x.endpoint !== 'string' || !/^https:\/\//.test(x.endpoint) || x.endpoint.length > 600) return 'subscription ไม่ถูกต้อง';
  if (!x.keys?.p256dh || !x.keys?.auth) return 'subscription ไม่ครบ';
  const list = subs(); if (list.some((y) => y.endpoint === x.endpoint)) return null;
  if (list.length >= MAX) return 'จำนวนอุปกรณ์ที่ลงทะเบียนเต็มแล้ว';
  list.push({ endpoint: x.endpoint, keys: { p256dh: String(x.keys.p256dh), auth: String(x.keys.auth) }, created: Date.now() }); save(FILE, list); return null;
}
export function removeSub(endpoint: string) { save(FILE, subs().filter((s) => s.endpoint !== endpoint)); }

/** ส่งไปทุกอุปกรณ์ที่ลงทะเบียน; ลบ subscription ที่หมดอายุ (404/410) ออกอัตโนมัติ */
export async function sendPush(title: string, body: string, url = '/'): Promise<{ sent: number; failed: number }> {
  if (!pushConfigured()) return { sent: 0, failed: 0 };
  webpush.setVapidDetails(subject(), process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  const list = subs(); let sent = 0, failed = 0; const dead = new Set<string>();
  await Promise.all(list.map(async (s) => {
    try { await webpush.sendNotification(s, JSON.stringify({ title, body: body.slice(0, 300), url }), { TTL: 3600 }); sent++; }
    catch (e) { failed++; const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) dead.add(s.endpoint); }
  }));
  if (dead.size) save(FILE, subs().filter((s) => !dead.has(s.endpoint)));
  return { sent, failed };
}
