import type { Metadata, Viewport } from 'next';
import './globals.css';
import DataProvider from '@/components/DataProvider';
import Nav from '@/components/Nav';
import PwaInit from '@/components/PwaInit';

export const metadata: Metadata = {
  title: 'Factory Energy — ระบบบริหารจัดการพลังงาน',
  description: 'Energy management dashboard: ไฟฟ้า, Solar, น้ำ, ไอน้ำ, ลม ผ่าน Modbus',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Factory Energy', statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { themeColor: '#060b14', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('theme');document.documentElement.dataset.theme=t||'light'}catch(e){document.documentElement.dataset.theme='light'}" }} /></head>
      <body>
        <DataProvider>
          <Nav />
          <PwaInit />
          <main>{children}</main>
        </DataProvider>
      </body>
    </html>
  );
}
