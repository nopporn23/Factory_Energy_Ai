'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { UTILITIES } from '@/lib/utilities';
import { useData } from './DataProvider';
import ThemeToggle from './ThemeToggle';

const GROUPS: { label: string; color: string; items: [string, string, string?][] }[] = [
  { label: 'วิเคราะห์', color: '#a78bfa', items: [['/insights', 'สรุป AI'], ['/ml', 'AI พยากรณ์ & ตรวจผิดปกติ'], ['/sec', 'SEC พลังงานต่อตัน'], ['/results', 'ผลลัพธ์เทียบ Baseline'], ['/chat', 'ถาม AI']] },
  { label: 'การเงิน', color: '#34d399', items: [['/cost', 'ค่าใช้จ่าย ฿'], ['/carbon', 'คาร์บอน'], ['/payback', 'จุดคุ้มทุนโครงการ'], ['/report', 'รายงานผู้บริหาร']] },
  { label: 'จัดการ', color: '#22d3ee', items: [['/maintenance', 'บำรุงรักษา'], ['/data', 'ข้อมูล · อัปโหลด'], ['/devices', 'อุปกรณ์ Modbus'], ['/settings/notify', 'แจ้งเตือน'], ['/admin', 'ผู้ใช้ & Audit']] },
];

export default function Nav() {
  const path = usePathname(); const router = useRouter();
  const { snap, connected } = useData();
  const live = connected && snap;
  const [open, setOpen] = useState<string | null>(null); const ref = useRef<HTMLElement>(null);
  const [me, setMe] = useState<{ user: string | null; role: string | null; authRequired: boolean } | null>(null);
  useEffect(() => { setOpen(null); void fetch('/api/auth/me', { cache: 'no-store' }).then((r) => r.json()).then(setMe).catch(() => undefined); }, [path]);
  useEffect(() => { const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(null); }; document.addEventListener('click', h); return () => document.removeEventListener('click', h); }, []);
  if (path === '/tv') return null; // โหมด TV เต็มจอไม่แสดงเมนู
  const logout = async () => { await fetch('/api/auth/logout', { method: 'POST' }); setMe(null); router.push('/login'); router.refresh(); };
  return (
    <header className="nav" ref={ref}>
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
        {GROUPS.map((g) => (
          <div key={g.label} className={`dd ${open === g.label ? 'open' : ''}`}>
            <button className={g.items.some(([h]) => path === h || (h !== '/' && path.startsWith(h))) ? 'on' : ''} onClick={() => setOpen(open === g.label ? null : g.label)} aria-expanded={open === g.label}>
              <i style={{ background: g.color }} />{g.label} ▾
            </button>
            {open === g.label && <div className="ddm">{g.items.map(([h, t]) => <Link key={h} href={h} className={path === h ? 'on' : ''}>{t}</Link>)}</div>}
          </div>
        ))}
        <Link href="/system" className={path === '/system' ? 'on' : ''}><i style={{ background: '#f472b6' }} />สรุประบบ</Link>
      </nav>
      <Link href="/tv" className="tvlink" onClick={() => { void document.documentElement.requestFullscreen?.().catch(() => undefined); }}>▶ TV</Link>
      <ThemeToggle />
      {me?.user ? <button className="userchip" onClick={() => void logout()} title="ออกจากระบบ">👤 {me.user} · ออก</button> : <Link href="/login" className="userchip">เข้าสู่ระบบ</Link>}
      <div className={`pill ${live ? 'ok' : 'bad'}`}>
        <b />{live ? (snap.source === 'mock' ? 'LIVE · ข้อมูลจำลอง' : snap.source === 'push' ? 'LIVE · Edge' : 'LIVE · Modbus') : 'ขาดการเชื่อมต่อ'}
      </div>
    </header>
  );
}
