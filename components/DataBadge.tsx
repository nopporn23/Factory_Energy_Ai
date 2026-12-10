'use client';
import Link from 'next/link';
/** แถบเตือนว่าข้อมูลที่แสดงเป็นข้อมูลจำลอง/ค่าตัวอย่าง พร้อมลิงก์ไปหน้าอัปโหลด */
export default function DataBadge({ mockData, mockProduction, sampleTariff }: { mockData?: boolean; mockProduction?: boolean; sampleTariff?: boolean }) {
  const items = [mockData && 'ปริมาณพลังงานเป็นข้อมูลจำลอง', mockProduction && 'ยอดผลิตเป็นข้อมูลจำลอง', sampleTariff && 'อัตราค่าพลังงานเป็นค่าตัวอย่าง'].filter(Boolean);
  if (!items.length) return <div className="note" style={{ borderLeftColor: 'var(--ok)' }}>✔ ใช้ข้อมูลที่อัปโหลดแล้ว</div>;
  return <div className="note">⚠ {items.join(' · ')} — ผลลัพธ์เป็น<b>การประมาณ</b> · <Link href="/data" style={{ textDecoration: 'underline' }}>อัปโหลดข้อมูลจริง →</Link></div>;
}
