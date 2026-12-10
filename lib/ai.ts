// (ทางเลือก) ให้ Claude เรียบเรียงสรุปเป็นภาษาไทยจากตัวเลขที่คำนวณไว้แล้ว
// เปิดใช้เมื่อตั้ง LLM_BASE_URL+LLM_MODEL (Local) หรือ ANTHROPIC_API_KEY (ดู lib/llm.ts) — ถ้าไม่ตั้งหรือเรียกไม่สำเร็จ ระบบจะใช้ข้อความจากกฎ (rule-based) ตามเดิม
// ข้อมูลที่ส่งออกไปมีเฉพาะตัวเลขสรุปของหมวดพลังงาน (ไม่มีข้อมูลบุคคล)
import type { Insight } from '@/lib/insights';

import { complete, llmEnabled as enabled } from '@/lib/llm';
export const llmEnabled = enabled;

const cache = new Map<string, { at: number; text: string }>();
const TTL = 30 * 60_000;

export async function narrate(i: Insight): Promise<string | undefined> {
  if (!enabled) return undefined;
  const hit = cache.get(i.utility);
  if (hit && Date.now() - hit.at < TTL) return hit.text;
  const r = await complete(
    'คุณเป็นผู้ช่วยวิเคราะห์พลังงานในโรงงานผลิต Sodium Silicate เขียนสรุปภาษาไทย 2-3 ประโยค กระชับ ใช้เฉพาะตัวเลขที่ให้มาเท่านั้น ห้ามสร้างตัวเลขหรืออ้างมาตรฐานใหม่ ระบุว่าเป็น "ข้อสังเกต" หรือ "ข้อเสนอแนะ" เมื่อไม่แน่ใจสาเหตุ และเตือนเรื่องความปลอดภัยถ้าเกี่ยวข้อง',
    [{ role: 'user', content: JSON.stringify({ หมวด: i.name, สถานะ: i.status, ข้อมูล: i.bullets.map((b) => b.text), ข้อเสนอแนะ: i.suggestions }) }],
    400, 12_000,
  );
  if (r) cache.set(i.utility, { at: Date.now(), text: r.text });
  return r?.text;
}
