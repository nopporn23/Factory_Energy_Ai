'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useData } from '@/components/DataProvider';
import ThemeToggle from '@/components/ThemeToggle';
import Logo from '@/components/Logo';
import Icon from './Icon';

type Item = { href: string; label: string; icon: string; color?: string; badge?: 'alarm' };
const GROUPS: { title: string; items: Item[] }[] = [
  { title: 'MONITOR · เฝ้าระวัง', items: [
    { href: '/', label: 'Command Center 3D', icon: 'dash' },
    { href: '/u/electric', label: 'ไฟฟ้า', icon: 'zap', color: 'var(--u-elec)' },
    { href: '/u/solar', label: 'Solar Cell', icon: 'sun', color: 'var(--u-solar)' },
    { href: '/u/water', label: 'น้ำ', icon: 'drop', color: 'var(--u-water)' },
    { href: '/u/steam', label: 'ไอน้ำ / Boiler', icon: 'flame', color: 'var(--u-steam)' },
    { href: '/u/air', label: 'ลมอัด', icon: 'wind', color: 'var(--u-air)' },
    { href: '/alarms', label: 'ศูนย์แจ้งเตือน', icon: 'bell', badge: 'alarm' },
    { href: '/tv', label: 'โหมด TV 24/7', icon: 'tv' },
  ] },
  { title: 'INTELLIGENCE · วิเคราะห์', items: [
    { href: '/ai', label: 'AI Intelligence', icon: 'cpu' },
    { href: '/analytics', label: 'Analytics', icon: 'chart' },
    { href: '/ml', label: 'พยากรณ์ & ผิดปกติ', icon: 'trend' },
    { href: '/sec', label: 'SEC พลังงานต่อตัน', icon: 'gauge' },
    { href: '/insights', label: 'สรุป AI รายหมวด', icon: 'info' },
    { href: '/chat', label: 'ถาม AI', icon: 'chat' },
  ] },
  { title: 'FINANCE · การเงิน', items: [
    { href: '/cost', label: 'ค่าใช้จ่าย ฿', icon: 'coin' },
    { href: '/carbon', label: 'คาร์บอน', icon: 'leaf' },
    { href: '/results', label: 'ผลเทียบ Baseline', icon: 'trend' },
    { href: '/report', label: 'รายงานผู้บริหาร', icon: 'file' },
  ] },
  { title: 'OPERATIONS · ปฏิบัติการ', items: [
    { href: '/maintenance', label: 'บำรุงรักษา', icon: 'wrench' },
    { href: '/devices', label: 'อุปกรณ์ Modbus', icon: 'wifi' },
    { href: '/data', label: 'ข้อมูล · อัปโหลด', icon: 'upload' },
  ] },
  { title: 'SYSTEM · ระบบ', items: [
    { href: '/settings/notify', label: 'ตั้งค่าแจ้งเตือน', icon: 'sliders' },
    { href: '/settings/database', label: 'เชื่อมฐานข้อมูล', icon: 'db' },
    { href: '/admin', label: 'ผู้ใช้ & Audit', icon: 'users' },
    { href: '/payback', label: 'จุดคุ้มทุนโครงการ', icon: 'target' },
    { href: '/system', label: 'สรุประบบ', icon: 'info' },
  ] },
];
const BARE = ['/tv', '/login'];
const fmtT = (d: Date) => d.toLocaleTimeString('th-TH', { hour12: false });
const fmtD = (d: Date) => d.toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', year: '2-digit' });

export default function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname(); const router = useRouter();
  const { snap, connected, lastUpdate, stale } = useData();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [bell, setBell] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [alm, setAlm] = useState<{ critical: number; warning: number } | null>(null);
  const [me, setMe] = useState<{ user: string | null; role: string | null } | null>(null);
  const [full, setFull] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => { try { setCollapsed(localStorage.getItem('side.collapsed') === '1'); } catch { /* ignore */ } }, []);
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { setDrawer(false); setBell(false); void fetch('/api/auth/me', { cache: 'no-store' }).then((r) => r.json()).then(setMe).catch(() => undefined); }, [path]);
  useEffect(() => {
    let alive = true;
    const load = () => { if (document.hidden) return; void fetch('/api/alarms?summary=1', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (alive && j?.counts) setAlm(j.counts); }).catch(() => undefined); };
    load(); const t = setInterval(load, 5000); return () => { alive = false; clearInterval(t); };
  }, []);
  useEffect(() => { const h = (e: MouseEvent) => { if (!bellRef.current?.contains(e.target as Node)) setBell(false); }; document.addEventListener('click', h); return () => document.removeEventListener('click', h); }, []);
  useEffect(() => { const h = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', h); return () => document.removeEventListener('fullscreenchange', h); }, []);
  useEffect(() => { document.body.style.overflow = drawer ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [drawer]);

  const toggleCollapse = useCallback(() => setCollapsed((c) => { try { localStorage.setItem('side.collapsed', c ? '0' : '1'); } catch { /* ignore */ } return !c; }), []);
  const toggleFull = () => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); else void document.documentElement.requestFullscreen?.().catch(() => undefined); };
  const logout = async () => { await fetch('/api/auth/logout', { method: 'POST' }); setMe(null); router.push('/login'); router.refresh(); };

  if (BARE.includes(path)) return <main>{children}</main>;

  const fallback = snap ? { critical: snap.alerts.filter((a) => a.level === 'crit').length, warning: snap.alerts.filter((a) => a.level === 'warn').length } : { critical: 0, warning: 0 };
  const cnt = alm ?? fallback; const nAlarm = cnt.critical + cnt.warning;
  const st = !connected ? { k: 'crit', t: 'OFFLINE', d: 'ขาดการเชื่อมต่อ' } : stale ? { k: 'warn', t: 'STALE', d: 'ข้อมูลไม่อัปเดต' } : snap?.source === 'mock' ? { k: 'demo', t: 'DEMO DATA', d: 'ข้อมูลจำลอง' } : snap ? { k: 'ok', t: 'LIVE DATA', d: snap.source === 'push' ? 'Edge' : 'Modbus' } : { k: 'warn', t: 'CONNECTING', d: 'กำลังเชื่อมต่อ' };
  const isOn = (h: string) => (h === '/' ? path === '/' : path === h || path.startsWith(h + '/'));

  return (
    <div className={`app ${collapsed ? 'collapsed' : ''}`}>
      {drawer && <div className="scrim" onClick={() => setDrawer(false)} />}
      <aside className={`side ${drawer ? 'open' : ''}`} aria-label="เมนูหลัก">
        <div className="side-head">
          <Link href="/" className="side-brand" title="Factory Energy AI"><Logo size={34} /><span className="side-name"><b>Factory Energy</b><i>AI</i><small>Industrial Energy Command Center</small></span></Link>
          <button className="side-x" onClick={() => setDrawer(false)} aria-label="ปิดเมนู"><Icon n="x" /></button>
        </div>
        <nav className="side-nav">
          {GROUPS.map((g) => (
            <div key={g.title} className="side-grp">
              <div className="side-title">{g.title}</div>
              {g.items.map((it) => (
                <Link key={it.href} href={it.href} className={isOn(it.href) ? 'on' : ''} title={it.label} onClick={it.href === '/tv' ? () => { void document.documentElement.requestFullscreen?.().catch(() => undefined); } : undefined} aria-current={isOn(it.href) ? 'page' : undefined}>
                  <span className="ic" style={it.color ? { color: it.color } : undefined}><Icon n={it.icon} /></span>
                  <span className="lb">{it.label}</span>
                  {it.badge === 'alarm' && nAlarm > 0 && <span className={`bd ${cnt.critical > 0 ? 'crit' : 'warn'}`}>{nAlarm}</span>}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="side-user">{me?.user ? <button onClick={() => void logout()}><Icon n="user" size={18} /><span>{me.user} · ออกจากระบบ</span></button> : <Link href="/login"><Icon n="user" size={18} /><span>เข้าสู่ระบบ</span></Link>}</div>
        <button className="side-collapse" onClick={toggleCollapse} aria-label={collapsed ? 'ขยายเมนู' : 'ย่อเมนู'}><Icon n={collapsed ? 'expand' : 'collapse'} size={18} /><span className="lb">ย่อเมนู</span></button>
      </aside>

      <div className="app-main">
        <header className="top">
          <button className="ic-btn menu" onClick={() => setDrawer(true)} aria-label="เปิดเมนู"><Icon n="menu" /></button>
          <Link href="/" className="top-logo"><Logo size={28} /><b>Factory Energy AI</b></Link>
          <div className="top-title"><b>ระบบบริหารพลังงานและประสิทธิภาพโรงงานด้วย AI</b><small>AI-Powered Factory Energy Management</small></div>
          <div className="top-right">
            <div className={`live ds-chip ${st.k}`} title={lastUpdate ? `ข้อมูลล่าสุด ${fmtT(new Date(lastUpdate))}` : 'ยังไม่ได้รับข้อมูล'}>
              <span className={`ds-dot ${st.k === 'ok' ? 'ok' : st.k === 'crit' ? 'crit' : 'warn'}`} /><b>{st.t}</b><span className="live-d">· {st.d}</span>
            </div>
            <div className="clock" aria-label="วันและเวลา"><b>{now ? fmtT(now) : '--:--:--'}</b><small>{now ? fmtD(now) : ''}{lastUpdate ? ` · อัปเดต ${fmtT(new Date(lastUpdate))}` : ''}</small></div>
            <div className="bell-wrap" ref={bellRef}>
              <button className="ic-btn" onClick={(e) => { e.stopPropagation(); setBell((b) => !b); }} aria-label={`แจ้งเตือน ${nAlarm} รายการ`} aria-expanded={bell}><Icon n="bell" />{nAlarm > 0 && <span className={`bd ${cnt.critical > 0 ? 'crit' : 'warn'}`}>{nAlarm}</span>}</button>
              {bell && (
                <div className="bell-menu" role="menu">
                  <div className="bm-h"><b>การแจ้งเตือน</b><span><i className="ds-dot crit" /> {cnt.critical} วิกฤต <i className="ds-dot warn" /> {cnt.warning} เตือน</span></div>
                  {snap?.alerts.slice(0, 5).map((a) => <div key={a.id} className={`bm-i ${a.level}`}>{a.text}</div>)}
                  {(!snap || snap.alerts.length === 0) && <div className="bm-ok">ทุกระบบปกติ</div>}
                  <Link href="/alarms" className="bm-more">เปิดศูนย์แจ้งเตือน →</Link>
                </div>
              )}
            </div>
            <button className="ic-btn" onClick={toggleFull} aria-label={full ? 'ออกจากเต็มจอ' : 'เต็มจอ'} title="เต็มจอ"><Icon n="full" /></button>
            <Link href="/tv" className="ic-btn tvb" title="โหมด TV 24/7" onClick={() => { void document.documentElement.requestFullscreen?.().catch(() => undefined); }}><Icon n="tv" /><span>TV</span></Link>
            <ThemeToggle />
            {me?.user ? <button className="user" onClick={() => void logout()} title="ออกจากระบบ"><Icon n="user" size={18} /><span>{me.user}</span></button> : <Link href="/login" className="user"><Icon n="user" size={18} /><span>เข้าสู่ระบบ</span></Link>}
          </div>
        </header>
        <main>{children}</main>
      </div>
    </div>
  );
}
