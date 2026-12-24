import type { Metadata, Viewport } from 'next';
import '@fontsource/ibm-plex-sans-thai/400.css';
import '@fontsource/ibm-plex-sans-thai/500.css';
import '@fontsource/ibm-plex-sans-thai/600.css';
import '@fontsource/ibm-plex-sans-thai/700.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource-variable/inter';
import './globals.css';
import './design.css';
import './shell.css';
import './glam.css';
import DataProvider from '@/components/DataProvider';
import AppShell from '@/components/shell/AppShell';
import PwaInit from '@/components/PwaInit';

export const metadata: Metadata = {
  title: 'Factory Energy AI — ระบบบริหารพลังงานโรงงานด้วย AI',
  description: 'Energy management dashboard: ไฟฟ้า, Solar, น้ำ, ไอน้ำ, ลม ผ่าน Modbus',
  manifest: '/manifest.webmanifest',
  icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }], apple: '/icons/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Factory Energy AI', statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { themeColor: '#060B16', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('theme');document.documentElement.dataset.theme=t||'dark'}catch(e){document.documentElement.dataset.theme='dark'}" }} /></head>
      <body>
        <DataProvider>
          <PwaInit />
          <AppShell>{children}</AppShell>
        </DataProvider>
      </body>
    </html>
  );
}
