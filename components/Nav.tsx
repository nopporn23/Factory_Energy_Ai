'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UTILITIES } from '@/lib/utilities';
import { useData } from './DataProvider';

export default function Nav() {
  const path = usePathname();
  const { snap, connected } = useData();
  const live = connected && snap;
  return (
    <header className="nav">
      <Link href="/" className="brand">
        <span className="logo" />
        <span>Factory Energy<small>ระบบบริหารจัดการพลังงานโรงงาน</small></span>
      </Link>
      <nav>
        <Link href="/" className={path === '/' ? 'on' : ''}>ภาพรวม 3D</Link>
        {UTILITIES.map((u) => (
          <Link key={u.id} href={`/u/${u.id}`} className={path === `/u/${u.id}` ? 'on' : ''}>
            <i style={{ background: u.color }} />{u.short}
          </Link>
        ))}
        <Link href="/insights" className={path.startsWith('/insights') ? 'on' : ''}><i style={{ background: '#a78bfa' }} />สรุป AI</Link>
        <Link href="/cost" className={path === '/cost' ? 'on' : ''}><i style={{ background: '#34d399' }} />ค่าใช้จ่าย ฿</Link>
        <Link href="/devices" className={path === '/devices' ? 'on' : ''}><i style={{ background: '#94a3b8' }} />สถานะอุปกรณ์</Link>
      </nav>
      <div className={`pill ${live ? 'ok' : 'bad'}`}>
        <b />{live ? (snap.source === 'mock' ? 'LIVE · ข้อมูลจำลอง' : 'LIVE · Modbus') : 'ขาดการเชื่อมต่อ'}
      </div>
    </header>
  );
}
