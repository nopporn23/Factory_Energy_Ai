'use client';
import ChatPanel from '@/components/ChatPanel';

export default function Page() {
  return (
    <div className="page chatpage">
      <h1>ถาม AI เรื่องพลังงาน</h1>
      <div className="lbl" style={{ marginBottom: 12 }}>ถามสถานะและขอคำแนะนำจากข้อมูลของระบบ (ไฟฟ้า, Solar, น้ำ, ไอน้ำ, ลมอัด, ค่าใช้จ่าย, คาร์บอน, อุปกรณ์)</div>
      <ChatPanel />
    </div>
  );
}
