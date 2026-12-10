'use client';
import ChatPanel from '@/components/ChatPanel';
import { PanelHead } from './ui';
import type { AiIntel } from '@/lib/aiIntel';

const SUGGEST = ['สรุปสถานะโรงงานตอนนี้', 'ตอนนี้มีอะไรผิดปกติหรือต้องระวังบ้าง', 'ค่าใช้จ่ายเดือนนี้เป็นอย่างไร คาดการณ์สิ้นเดือนเท่าไร', 'ประสิทธิภาพ Boiler เป็นอย่างไร ควรปรับปรุงอะไร', 'Peak Demand สัปดาห์หน้าจะสูงไหม', 'ควรเริ่มประหยัดพลังงานจากจุดไหนก่อน'];

/** 9) แชต AI — ใช้ /api/chat เดิม (ต้องใส่รหัสผู้ดูแล) */
export default function ChatSection({ llm }: { llm: AiIntel['llm'] | null }) {
  const prov = llm?.enabled ? { kind: 'llm' as const, method: 'rule' as const, why: 'ตั้งค่า LLM บนเซิร์ฟเวอร์แล้ว — ป้ายต่อคำตอบจะบอกว่ามาจาก LLM จริงหรือกฎ' } : { kind: 'rule' as const, method: 'rule' as const, why: 'ยังไม่ได้ตั้งค่า LLM — แชตจะตอบเป็นสรุปจากกฎของระบบ' };
  return (
    <section className="ds-card ai-panel ai-chat" aria-labelledby="ai-p9">
      <PanelHead n={9} title="ถาม AI เรื่องพลังงาน" prov={prov} hint="ใช้ API เดิมของ /chat · ต้องใส่รหัสผู้ดูแล (ADMIN_TOKEN) · ประโยค/ตัวเลขอ้างอิงจากข้อมูลระบบเท่านั้น" />
      <ChatPanel suggestions={SUGGEST} showMode />
    </section>
  );
}
