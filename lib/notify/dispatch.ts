// ส่งแจ้งเตือนเมื่อมี Alert ใหม่ / ครบ cooldown / กลับสู่ปกติ — เรียกจาก poll loop ใน lib/source.ts
import type { Alert } from '@/lib/types';
import { getSettings } from './settings';
import { sendAll } from './send';

interface State { active: Map<string, { at: number; text: string }>; busy: boolean }
const g = globalThis as unknown as { __notifyState?: State };
const st: State = (g.__notifyState ??= { active: new Map(), busy: false });

export async function dispatchAlerts(alerts: Alert[], source: 'mock' | 'modbus'): Promise<void> {
  const s = getSettings();
  const now = Date.now();
  const relevant = alerts.filter((a) => s.minLevel === 'warn' || a.level === 'crit');
  const ids = new Set(relevant.map((a) => a.id));

  const toSend: Alert[] = [];
  for (const a of relevant) {
    const prev = st.active.get(a.id);
    if (!prev || now - prev.at >= s.cooldownMin * 60_000) { toSend.push(a); st.active.set(a.id, { at: now, text: a.text }); }
  }
  const recovered: string[] = [];
  for (const [id, v] of st.active) if (!ids.has(id)) { recovered.push(v.text); st.active.delete(id); }

  const anyChannel = s.enabled.line || s.enabled.telegram || s.enabled.email;
  if (!anyChannel || st.busy || (!toSend.length && !(s.notifyRecovery && recovered.length))) return;

  st.busy = true;
  try {
    const tag = source === 'mock' ? '[ข้อมูลจำลอง] ' : '';
    const lines: string[] = [];
    if (toSend.length) { lines.push(`${tag}⚠ แจ้งเตือนพลังงานโรงงาน (${toSend.length})`); for (const a of toSend) lines.push(`${a.level === 'crit' ? '🔴' : '🟡'} ${a.text}`); }
    if (s.notifyRecovery && recovered.length) { lines.push(`${tag}✅ กลับสู่ปกติ (${recovered.length})`); for (const t of recovered) lines.push(`• ${t}`); }
    lines.push('', 'ข้อมูลเพื่อการเฝ้าระวัง ไม่แทนระบบ Alarm/Interlock ความปลอดภัย');
    await sendAll(`${tag}แจ้งเตือนพลังงานโรงงาน`, lines.join('\n'));
  } finally { st.busy = false; }
}
