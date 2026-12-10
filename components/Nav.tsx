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
        <Link href="/carbon" className={path === '/carbon' ? 'on' : ''}><i style={{ background: '#f97316' }} />คาร์บอน</Link>
        <Link href="/cost" className={path === '/cost' ? 'on' : ''}><i style={{ background: '#34d399' }} />ค่าใช้จ่าย ฿</Link>
        <Link href="/chat" className={path === '/chat' ? 'on' : ''}><i style={{ background: '#c084fc' }} />ถาม AI</Link>
        <Link href="/report" className={path === '/report' ? 'on' : ''}><i style={{ background: '#0ea5e9' }} />รายงาน</Link>
        <Link href="/devices" className={path === '/devices' ? 'on' : ''}><i style={{ background: '#94a3b8' }} />อุปกรณ์</Link>
        <Link href="/system" className={path === '/system' ? 'on' : ''}><i style={{ background: '#22d3ee' }} />สรุประบบ</Link>
        <Link href="/settings/notify" className={path.startsWith('/settings') ? 'on' : ''}><i style={{ background: '#fb7185' }} />แจ้งเตือน</Link>
      </nav>
      <Link href="/tv" className="tvlink" onClick={() => { void document.documentElement.requestFullscreen?.().catch(() => undefined); }}>▶ TV</Link>
      <div className={`pill ${live ? 'ok' : 'bad'}`}>
        <b />{live ? (snap.source === 'mock' ? 'LIVE · ข้อมูลจำลอง' : 'LIVE · Modbus') : 'ขาดการเชื่อมต่อ'}
      </div>
    </header>
  );
}
