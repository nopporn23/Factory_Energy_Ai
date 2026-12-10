// ตัวกลางเรียก LLM — เลือกได้ 2 แบบ (ตั้งผ่าน env บนเซิร์ฟเวอร์เท่านั้น):
//  1) Local LLM (ข้อมูลไม่ออกนอกโรงงาน): LLM_BASE_URL=http://<server>:11434/v1  (Ollama / llama.cpp server / vLLM / LM Studio — รูปแบบ OpenAI-compatible)
//     + LLM_MODEL=<ชื่อโมเดลที่ pull ไว้>  (+ LLM_API_KEY ถ้าเซิร์ฟเวอร์ต้องการ)
//  2) Claude API: ANTHROPIC_API_KEY (+ AI_MODEL)
// ถ้าตั้งทั้งสองแบบ จะใช้ Local ก่อน ถ้าล้มเหลวจึงสำรองไป Claude · ไม่ตั้งเลย = ไม่ใช้ LLM (ระบบใช้สรุปจากกฎ)
export type Provider = 'local' | 'anthropic';
export interface LlmMsg { role: 'user' | 'assistant'; content: string }

const LOCAL_URL = (process.env.LLM_BASE_URL ?? '').replace(/\/+$/, '');
const LOCAL_MODEL = process.env.LLM_MODEL ?? '';
const LOCAL_KEY = process.env.LLM_API_KEY;
const A_KEY = process.env.ANTHROPIC_API_KEY;
const A_MODEL = process.env.AI_MODEL ?? 'claude-haiku-5-5';

export const localEnabled = !!(LOCAL_URL && LOCAL_MODEL);
export const llmEnabled = localEnabled || !!A_KEY;
export const llmInfo = () => ({ enabled: llmEnabled, local: localEnabled, anthropic: !!A_KEY, localModel: localEnabled ? LOCAL_MODEL : null });

async function call(url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...init, signal: ctl.signal }); } finally { clearTimeout(t); }
}

async function viaLocal(system: string, messages: LlmMsg[], maxTokens: number, ms: number): Promise<string | null> {
  const res = await call(`${LOCAL_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(LOCAL_KEY ? { authorization: `Bearer ${LOCAL_KEY}` } : {}) },
    body: JSON.stringify({ model: LOCAL_MODEL, max_tokens: maxTokens, temperature: 0.2, stream: false, messages: [{ role: 'system', content: system }, ...messages] }),
  }, Math.max(ms, 120_000));
  if (!res.ok) return null;
  const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return j.choices?.[0]?.message?.content?.trim() || null;
}

async function viaAnthropic(system: string, messages: LlmMsg[], maxTokens: number, ms: number): Promise<string | null> {
  const res = await call('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': A_KEY!, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: A_MODEL, max_tokens: maxTokens, system, messages }),
  }, ms);
  if (!res.ok) return null;
  const j = (await res.json()) as { content?: { type: string; text?: string }[] };
  return j.content?.filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim() || null;
}

/** คืน null ถ้าไม่มี LLM หรือเรียกไม่สำเร็จ (ผู้เรียกใช้สรุปจากกฎแทน) */
export async function complete(system: string, messages: LlmMsg[], maxTokens = 800, ms = 40_000): Promise<{ text: string; provider: Provider } | null> {
  if (localEnabled) {
    try { const t = await viaLocal(system, messages, maxTokens, ms); if (t) return { text: t, provider: 'local' }; } catch { /* ลอง Claude ต่อ */ }
  }
  if (A_KEY) {
    try { const t = await viaAnthropic(system, messages, maxTokens, ms); if (t) return { text: t, provider: 'anthropic' }; } catch { /* ใช้กฎ */ }
  }
  return null;
}
