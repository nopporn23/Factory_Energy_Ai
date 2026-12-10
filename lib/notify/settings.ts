// การตั้งค่าแจ้งเตือน — เก็บในไฟล์ (DATA_DIR, ค่าเริ่มต้น ./data) แบบ best-effort
// ⚠ ระบบไฟล์บน Railway เป็นแบบชั่วคราว (หายเมื่อ redeploy) → ควรผูก Volume ที่ DATA_DIR หรือกำหนดค่าเริ่มต้นผ่าน env
// Token/รหัสผ่านเก็บใน env เท่านั้น ไม่เก็บในไฟล์นี้
import fs from 'node:fs';
import path from 'node:path';

export type Channel = 'line' | 'telegram' | 'email';
export interface NotifySettings {
  enabled: Record<Channel, boolean>;
  recipients: { line: string; telegram: string; email: string };
  minLevel: 'warn' | 'crit';
  cooldownMin: number;
  notifyRecovery: boolean;
}

const FILE = path.join(process.env.DATA_DIR ?? path.join(process.cwd(), 'data'), 'notify.json');
const defaults = (): NotifySettings => ({
  enabled: { line: false, telegram: false, email: false },
  recipients: { line: process.env.LINE_TO ?? '', telegram: process.env.TELEGRAM_CHAT_ID ?? '', email: process.env.EMAIL_TO ?? '' },
  minLevel: process.env.NOTIFY_MIN_LEVEL === 'crit' ? 'crit' : 'warn',
  cooldownMin: Number(process.env.NOTIFY_COOLDOWN_MIN) > 0 ? Number(process.env.NOTIFY_COOLDOWN_MIN) : 30,
  notifyRecovery: true,
});

const g = globalThis as unknown as { __notifySettings?: NotifySettings };

export function getSettings(): NotifySettings {
  if (g.__notifySettings) return g.__notifySettings;
  let s = defaults();
  try {
    const j = JSON.parse(fs.readFileSync(FILE, 'utf8')) as Partial<NotifySettings>;
    s = { ...s, ...j, enabled: { ...s.enabled, ...j.enabled }, recipients: { ...s.recipients, ...j.recipients } };
  } catch { /* ไม่มีไฟล์ = ใช้ค่าเริ่มต้น */ }
  return (g.__notifySettings = s);
}

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export function saveSettings(input: unknown): { settings: NotifySettings; persisted: boolean } {
  const i = (input ?? {}) as Partial<NotifySettings>;
  const cur = getSettings();
  const next: NotifySettings = {
    enabled: { line: !!i.enabled?.line, telegram: !!i.enabled?.telegram, email: !!i.enabled?.email },
    recipients: { line: str(i.recipients?.line ?? cur.recipients.line), telegram: str(i.recipients?.telegram ?? cur.recipients.telegram), email: str(i.recipients?.email ?? cur.recipients.email, 500) },
    minLevel: i.minLevel === 'crit' ? 'crit' : 'warn',
    cooldownMin: Math.min(1440, Math.max(1, Math.round(Number(i.cooldownMin) || cur.cooldownMin))),
    notifyRecovery: i.notifyRecovery !== false,
  };
  g.__notifySettings = next;
  let persisted = false;
  try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(next, null, 2)); persisted = true; } catch { /* ไม่มีสิทธิ์เขียน */ }
  return { settings: next, persisted };
}

/** สถานะว่าตั้ง token/SMTP ใน env แล้วหรือยัง (ไม่คืนค่าลับ) */
export function configured(): Record<Channel, boolean> {
  return {
    line: !!process.env.LINE_CHANNEL_TOKEN,
    telegram: !!process.env.TELEGRAM_BOT_TOKEN,
    email: !!(process.env.SMTP_HOST && process.env.SMTP_FROM),
  };
}
