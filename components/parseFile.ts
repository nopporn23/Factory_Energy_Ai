// อ่านไฟล์ CSV / Excel (.xlsx) ในเบราว์เซอร์ → แถวแบบ object (ส่งต่อให้เซิร์ฟเวอร์ตรวจซ้ำ)
export type Row = Record<string, string | number>;
export function parseCsv(text: string): Row[] {
  const t = text.replace(/^﻿/, ''); const first = t.split(/\r?\n/, 1)[0] ?? '';
  const delim = [',', ';', '\t'].map((d) => [d, first.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const out: string[][] = []; let row: string[] = [], cur = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((x) => x.trim() !== '')) out.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if (row.some((x) => x.trim() !== '')) out.push(row);
  return toObjects(out);
}
function toObjects(rows: unknown[][]): Row[] {
  if (rows.length < 2) return [];
  const head = rows[0].map((h) => String(h ?? '').trim());
  return rows.slice(1).map((r) => { const o: Row = {}; head.forEach((h, i) => { if (!h) return; const v = r[i]; if (v == null || v === '') return; o[h] = v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === 'number' ? v : String(v).trim(); }); return o; });
}
export async function parseFile(file: File): Promise<Row[]> {
  if (file.size > 8 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 8 MB');
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import('read-excel-file/browser');
    return toObjects((await readSheet(file)) as unknown[][]);
  }
  if (/\.xls$/i.test(file.name)) throw new Error('ไม่รองรับ .xls รุ่นเก่า — โปรดบันทึกเป็น .xlsx หรือ CSV');
  return parseCsv(await file.text());
}
