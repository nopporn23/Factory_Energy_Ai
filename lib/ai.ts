// (ทางเลือก) ให้ Claude เรียบเรียงสรุปเป็นภาษาไทยจากตัวเลขที่คำนวณไว้แล้ว
// เปิดใช้เมื่อกำหนด ANTHROPIC_API_KEY — ถ้าไม่ตั้งหรือเรียกไม่สำเร็จ ระบบจะใช้ข้อความจากกฎ (rule-based) ตามเดิม
// ข้อมูลที่ส่งออกไปมีเฉพาะตัวเลขสรุปของหมวดพลังงาน (ไม่มีข้อมูลบุคคล)
import type { Insight } from '@/lib/insights';

const KEY = process.env.ANTHROPIC_API_KEY;
const MODEL = process.env.AI_MODEL ?? 'claude-haiku-5-5';
export const llmEnabled = !!KEY;

const cache = new Map<string, { at: number; text: string }>();
const TTL = 30 * 60_000;

export async function narrate(i: Insight): Promise<string | undefined> {
  if (!KEY) return undefined;
  const hit = cache.get(i.utility);
  if (hit && Date.now() - hit.at < TTL) return hit.text;
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 12_000);
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: MODEL, max_tokens: 400,
        system: 'คุณเป็นผู้ช่วยวิเคราะห์พลังงานในโรงงานผลิต Sodium Silicate เขียนสรุปภาษาไทย 2-3 ประโยค กระชับ ใช้เฉพาะตัวเลขที่ให้มาเท่านั้น ห้ามสร้างตัวเลขหรืออ้างมาตรฐานใหม่ ระบุว่าเป็น "ข้อสังเกต" หรือ "ข้อเสนอแนะ" เมื่อไม่แน่ใจสาเหตุ และเตือนเรื่องความปลอดภัยถ้าเกี่ยวข้อง',
        messages: [{ role: 'user', content: JSON.stringify({ หมวด: i.name, สถานะ: i.status, ข้อมูล: i.bullets.map((b) => b.text), ข้อเสนอแนะ: i.suggestions }) }],
      }),
    });
    clearTimeout(t);
    if (!res.ok) return undefined;
    const j = (await res.json()) as { content?: { type: string; text?: string }[] };
    const text = j.content?.find((c) => c.type === 'text')?.text?.trim();
    if (text) cache.set(i.utility, { at: Date.now(), text });
    return text;
  } catch { return undefined; }
}
