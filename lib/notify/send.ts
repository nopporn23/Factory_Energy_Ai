// ส่งข้อความออกไปยัง LINE (Messaging API) / Telegram (Bot API) / Email (SMTP)
import nodemailer from 'nodemailer';
import { configured, getSettings, type Channel } from './settings';

export interface SendResult { channel: Channel; ok: boolean; detail: string }
const TIMEOUT = 10_000;

async function post(url: string, init: RequestInit): Promise<Response> {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), TIMEOUT);
  try { return await fetch(url, { ...init, signal: ctl.signal }); } finally { clearTimeout(t); }
}
const errMsg = (e: unknown) => (e instanceof Error && e.name === 'AbortError' ? 'Timeout' : 'เชื่อมต่อไม่ได้');

export async function sendLine(to: string, text: string): Promise<SendResult> {
  const token = process.env.LINE_CHANNEL_TOKEN;
  if (!token) return { channel: 'line', ok: false, detail: 'ยังไม่ได้ตั้ง LINE_CHANNEL_TOKEN' };
  if (!to) return { channel: 'line', ok: false, detail: 'ยังไม่ได้ระบุ LINE User/Group ID' };
  try {
    const r = await post('https://api.line.me/v2/bot/message/push', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ to, messages: [{ type: 'text', text: text.slice(0, 4900) }] }) });
    return { channel: 'line', ok: r.ok, detail: r.ok ? 'ส่งแล้ว' : `LINE ตอบ HTTP ${r.status}` };
  } catch (e) { return { channel: 'line', ok: false, detail: errMsg(e) }; }
}

export async function sendTelegram(chatId: string, text: string): Promise<SendResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return { channel: 'telegram', ok: false, detail: 'ยังไม่ได้ตั้ง TELEGRAM_BOT_TOKEN' };
  if (!chatId) return { channel: 'telegram', ok: false, detail: 'ยังไม่ได้ระบุ Chat ID' };
  try {
    const r = await post(`https://api.telegram.org/bot${token}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 4000), disable_web_page_preview: true }) });
    return { channel: 'telegram', ok: r.ok, detail: r.ok ? 'ส่งแล้ว' : `Telegram ตอบ HTTP ${r.status}` };
  } catch (e) { return { channel: 'telegram', ok: false, detail: errMsg(e) }; }
}

export async function sendEmail(to: string, subject: string, text: string): Promise<SendResult> {
  const host = process.env.SMTP_HOST, from = process.env.SMTP_FROM;
  if (!host || !from) return { channel: 'email', ok: false, detail: 'ยังไม่ได้ตั้ง SMTP_HOST / SMTP_FROM' };
  const list = to.split(/[,;\s]+/).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
  if (!list.length) return { channel: 'email', ok: false, detail: 'ยังไม่ได้ระบุอีเมลผู้รับที่ถูกต้อง' };
  try {
    const port = Number(process.env.SMTP_PORT ?? 587);
    const tx = nodemailer.createTransport({
      host, port, secure: port === 465, connectionTimeout: TIMEOUT, greetingTimeout: TIMEOUT, socketTimeout: TIMEOUT,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? '' } : undefined,
    });
    await tx.sendMail({ from, to: list.join(','), subject, text });
    return { channel: 'email', ok: true, detail: `ส่งแล้ว (${list.length} ผู้รับ)` };
  } catch { return { channel: 'email', ok: false, detail: 'ส่งอีเมลไม่สำเร็จ (ตรวจ SMTP host/port/user/pass)' }; }
}

export async function sendOne(ch: Channel, subject: string, text: string): Promise<SendResult> {
  const s = getSettings();
  if (ch === 'line') return sendLine(s.recipients.line, text);
  if (ch === 'telegram') return sendTelegram(s.recipients.telegram, text);
  return sendEmail(s.recipients.email, subject, text);
}

/** ส่งไปทุกช่องทางที่เปิดใช้งานและตั้งค่าครบ */
export async function sendAll(subject: string, text: string): Promise<SendResult[]> {
  const s = getSettings(), c = configured();
  const chans = (['line', 'telegram', 'email'] as Channel[]).filter((ch) => s.enabled[ch] && c[ch]);
  return Promise.all(chans.map((ch) => sendOne(ch, subject, text)));
}
