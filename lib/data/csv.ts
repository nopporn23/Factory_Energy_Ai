// ตัวช่วยอ่านค่าจากแถวที่อัปโหลด (ใช้ฝั่งเซิร์ฟเวอร์ตรวจซ้ำทุกค่า — ไม่เชื่อข้อมูลจาก client)
export const norm = (k: string) => k.trim().toLowerCase().replace(/[\s\-]+/g, '_').replace(/^﻿/, '');
export function parseDate(v: unknown): string | null {
  if (v == null || v === '') return null;
  if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10); // วันที่แบบ Excel serial
  const s = String(v).trim();
  let y: number, m: number, d: number, x: RegExpMatchArray | null;
  if ((x = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) { y = +x[1]; m = +x[2]; d = +x[3]; }
  else if ((x = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/))) { d = +x[1]; m = +x[2]; y = +x[3]; }
  else return null;
  if (y > 2400) y -= 543; // ปี พ.ศ.
  const t = Date.UTC(y, m - 1, d);
  const dt = new Date(t);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}
export function num(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/,/g, '').trim());
  return Number.isFinite(n) && n >= 0 && n < 1e12 ? n : null;
}
export const normRow = (r: Record<string, unknown>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [norm(k), v]));
export const monthKey = (v: unknown): string | null => {
  const s = String(v ?? '').trim(); const x = s.match(/^(\d{4})[-/](\d{1,2})/) ?? null;
  if (x) { let y = +x[1]; if (y > 2400) y -= 543; const m = +x[2]; return m >= 1 && m <= 12 ? `${y}-${String(m).padStart(2, '0')}` : null; }
  const d = parseDate(v); return d ? d.slice(0, 7) : null;
};
