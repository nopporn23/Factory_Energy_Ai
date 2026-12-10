// เก็บข้อมูลเป็นไฟล์ JSON ใน DATA_DIR (ค่าเริ่มต้น ./data) แบบ best-effort + cache ในหน่วยความจำ
// ⚠ ระบบไฟล์บน Railway เป็นแบบชั่วคราว (หายเมื่อ redeploy) → ผูก Volume ที่ DATA_DIR เพื่อให้ข้อมูลที่อัปโหลดอยู่ถาวร
import fs from 'node:fs';
import path from 'node:path';

export const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), 'data');
const g = globalThis as unknown as { __persist?: Map<string, unknown> };
const cache = (g.__persist ??= new Map<string, unknown>());

export function load<T>(name: string, def: () => T): T {
  if (cache.has(name)) return cache.get(name) as T;
  let v: T;
  try { v = JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), 'utf8')) as T; } catch { v = def(); }
  cache.set(name, v);
  return v;
}
/** บันทึกลงไฟล์; คืน true ถ้าเขียนลงดิสก์สำเร็จ (ถ้าไม่ได้ ข้อมูลยังอยู่ในหน่วยความจำจนกว่าจะรีสตาร์ท) */
export function save<T>(name: string, data: T): boolean {
  cache.set(name, data);
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(path.join(DATA_DIR, name), JSON.stringify(data)); return true; } catch { return false; }
}
export function appendLine(name: string, line: string) {
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.appendFileSync(path.join(DATA_DIR, name), line + '\n'); } catch { /* ignore */ }
}
export function readLines(name: string, max = 500): string[] {
  try { return fs.readFileSync(path.join(DATA_DIR, name), 'utf8').split('\n').filter(Boolean).slice(-max); } catch { return []; }
}
