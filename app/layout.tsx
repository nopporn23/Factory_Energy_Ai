import type { Metadata, Viewport } from 'next';
import './globals.css';
import DataProvider from '@/components/DataProvider';
import Nav from '@/components/Nav';

export const metadata: Metadata = {
  title: 'Factory Energy — ระบบบริหารจัดการพลังงาน',
  description: 'Energy management dashboard: ไฟฟ้า, Solar, น้ำ, ไอน้ำ, ลม ผ่าน Modbus',
};
export const viewport: Viewport = { themeColor: '#060b14', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body>
        <DataProvider>
          <Nav />
          <main>{children}</main>
        </DataProvider>
      </body>
    </html>
  );
}
