// บันทึกเหตุการณ์สำคัญ (เข้าสู่ระบบ, อัปโหลด, เปลี่ยนค่า, จัดการผู้ใช้) — ต่อท้ายไฟล์ DATA_DIR/audit.jsonl (ไม่เก็บรหัสผ่าน/โทเค็น)
import { appendLine, readLines } from '@/lib/persist';
import { clientKey } from '@/lib/auth';

export interface AuditEntry { at: number; by: string; action: string; detail?: string; ip: string }
export function audit(req: Request | null, by: string, action: string, detail?: string) {
  const e: AuditEntry = { at: Date.now(), by, action, detail: detail?.slice(0, 300), ip: req ? clientKey(req) : '-' };
  appendLine('audit.jsonl', JSON.stringify(e));
}
export const recentAudit = (n = 300): AuditEntry[] => readLines('audit.jsonl', n).map((l) => { try { return JSON.parse(l) as AuditEntry; } catch { return null; } }).filter(Boolean).reverse() as AuditEntry[];
