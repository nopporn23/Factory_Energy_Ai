// ผู้ใช้ระบบ: เก็บ hash รหัสผ่านด้วย scrypt (ไม่เก็บรหัสผ่านจริง) ใน DATA_DIR/users.json
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { load, save } from '@/lib/persist';
import { RANK, type Role } from '@/lib/session';

export interface User { u: string; salt: string; hash: string; role: Role; created: number; disabled?: boolean }
const FILE = 'users.json';
const all = () => load<User[]>(FILE, () => []);
const hashPw = (pw: string, salt: string) => scryptSync(pw, salt, 64).toString('hex');
const valid = (u: string) => /^[a-zA-Z0-9._-]{3,32}$/.test(u);

export const listUsers = () => all().map(({ u, role, created, disabled }) => ({ u, role, created, disabled: !!disabled }));
export function createUser(u: string, pw: string, role: Role): string | null {
  if (!valid(u)) return 'ชื่อผู้ใช้ต้องเป็น a-z 0-9 . _ - ยาว 3–32 ตัว';
  if (pw.length < 10) return 'รหัสผ่านต้องยาวอย่างน้อย 10 ตัวอักษร';
  if (!(role in RANK)) return 'สิทธิ์ไม่ถูกต้อง';
  const list = all(); if (list.some((x) => x.u.toLowerCase() === u.toLowerCase())) return 'มีชื่อผู้ใช้นี้แล้ว';
  const salt = randomBytes(16).toString('hex');
  list.push({ u, salt, hash: hashPw(pw, salt), role, created: Date.now() }); save(FILE, list); return null;
}
export function verifyLogin(u: string, pw: string): User | null {
  const x = all().find((y) => y.u.toLowerCase() === u.toLowerCase());
  const salt = x?.salt ?? '00'.repeat(16); const h = Buffer.from(hashPw(pw, salt), 'hex'); // คำนวณเสมอ เพื่อไม่ให้เวลาตอบรั่วว่ามีผู้ใช้นี้หรือไม่
  if (!x || x.disabled) return null;
  const e = Buffer.from(x.hash, 'hex'); return e.length === h.length && timingSafeEqual(e, h) ? x : null;
}
export function updateUser(u: string, patch: { role?: Role; disabled?: boolean; password?: string }): string | null {
  const list = all(); const x = list.find((y) => y.u === u); if (!x) return 'ไม่พบผู้ใช้';
  const admins = list.filter((y) => y.role === 'admin' && !y.disabled);
  if ((patch.role && patch.role !== 'admin' || patch.disabled) && x.role === 'admin' && admins.length <= 1) return 'ต้องมีผู้ดูแล (admin) ที่ใช้งานได้อย่างน้อย 1 คน';
  if (patch.role) { if (!(patch.role in RANK)) return 'สิทธิ์ไม่ถูกต้อง'; x.role = patch.role; }
  if (patch.disabled != null) x.disabled = patch.disabled;
  if (patch.password) { if (patch.password.length < 10) return 'รหัสผ่านต้องยาวอย่างน้อย 10 ตัวอักษร'; x.salt = randomBytes(16).toString('hex'); x.hash = hashPw(patch.password, x.salt); }
  save(FILE, list); return null;
}
export function deleteUser(u: string): string | null {
  const list = all(); const x = list.find((y) => y.u === u); if (!x) return 'ไม่พบผู้ใช้';
  if (x.role === 'admin' && list.filter((y) => y.role === 'admin' && !y.disabled).length <= 1) return 'ลบผู้ดูแลคนสุดท้ายไม่ได้';
  save(FILE, list.filter((y) => y.u !== u)); return null;
}
